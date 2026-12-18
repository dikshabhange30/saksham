import io
from PIL import Image, ImageDraw
from app.ai.ocr_service import _preprocess_image_for_ocr


def _register_and_login(client, full_name: str, email: str, password: str = "securepassword123") -> dict:
    """Helper to register a user, log in, and return Authorization headers."""
    client.post(
        "/api/v1/auth/register",
        json={"full_name": full_name, "email": email, "password": password},
    )
    login_res = client.post(
        "/api/v1/auth/login",
        json={"email": email, "password": password},
    )
    token = login_res.json()["access_token"]
    return {"Authorization": f"Bearer {token}"}


def _make_flat_image() -> bytes:
    """Solid flat image (zero edges -> simulates blurry/blank capture)."""
    buf = io.BytesIO()
    img = Image.new("RGB", (200, 200), color="gray")
    img.save(buf, format="PNG")
    return buf.getvalue()


def _make_sharp_image() -> bytes:
    """High-contrast black-and-white bars (strong edges -> sharp document)."""
    buf = io.BytesIO()
    img = Image.new("RGB", (200, 200), color="white")
    draw = ImageDraw.Draw(img)
    for y in range(10, 190, 20):
        draw.rectangle([10, y, 190, y + 8], fill="black")
    img.save(buf, format="PNG")
    return buf.getvalue()


def test_ocr_requires_auth(client):
    res = client.post(
        "/api/v1/ocr/extract",
        files={"image": ("doc.png", _make_sharp_image(), "image/png")},
    )
    assert res.status_code == 401


def test_ocr_rejects_fake_image(client):
    """Reused image validator must block non-image files renamed to .jpg."""
    headers = _register_and_login(client, "Neha Kulkarni", "neha@example.com")
    res = client.post(
        "/api/v1/ocr/extract",
        files={"image": ("fake.jpg", b"not an image", "image/jpeg")},
        headers=headers,
    )
    assert res.status_code == 400


def test_ocr_rejects_unsupported_language(client):
    headers = _register_and_login(client, "Siddharth Joshi", "sid@example.com")
    res = client.post(
        "/api/v1/ocr/extract",
        files={"image": ("doc.png", _make_sharp_image(), "image/png")},
        data={"language": "fr"},
        headers=headers,
    )
    assert res.status_code == 400
    assert "unsupported ocr language" in res.json()["detail"].lower()


def test_ocr_blur_detection_separates_blurry_and_sharp_images():
    """Unit test proving OpenCV Laplacian variance flags blurry vs sharp scans."""
    _, blurry_flag = _preprocess_image_for_ocr(_make_flat_image())
    _, sharp_flag = _preprocess_image_for_ocr(_make_sharp_image())

    assert blurry_flag is True
    assert sharp_flag is False


def test_ocr_uses_user_saved_language_by_default(client, monkeypatch):
    """If no language is sent, OCR should automatically use the user's saved Marathi preference."""
    captured = {}

    def fake_extract_text(image_bytes, mime_type, language="en"):
        captured["language"] = language
        captured["mime_type"] = mime_type
        return {
            "extracted_text": "सक्षम दस्तऐवज वाचन यशस्वी झाले.",
            "confidence": 92.5,
            "is_blurry": False,
            "low_confidence": False,
            "warning_message": "",
            "engine": "tesseract",
        }

    monkeypatch.setattr("app.services.ocr_service.extract_text_from_image", fake_extract_text)
    headers = _register_and_login(client, "Aarti Pawar", "aarti@example.com")

    # Save Marathi as user's interface language
    client.patch(
        "/api/v1/users/me/preferences",
        json={"ui_language": "mr"},
        headers=headers,
    )

    res = client.post(
        "/api/v1/ocr/extract",
        files={"image": ("notice.png", _make_sharp_image(), "image/png")},
        headers=headers,
    )
    assert res.status_code == 200
    body = res.json()
    assert captured["language"] == "mr"
    assert captured["mime_type"] == "image/jpeg"
    assert body["language"] == "mr"
    assert body["confidence"] == 92.5
    assert body["low_confidence"] is False
    assert body["engine"] == "tesseract"


def test_ocr_offline_fallback_never_crashes(client, monkeypatch):
    """Even with no Tesseract binary and no Gemini API key, endpoint returns a clean 200 fallback."""
    monkeypatch.setattr("app.ai.ocr_service._resolve_tesseract_path", lambda: None)
    monkeypatch.setattr("app.ai.ocr_service.settings.GEMINI_API_KEY", "")
    headers = _register_and_login(client, "Omkar More", "omkar@example.com")

    res = client.post(
        "/api/v1/ocr/extract",
        files={"image": ("bill.png", _make_sharp_image(), "image/png")},
        data={"language": "hi"},
        headers=headers,
    )
    assert res.status_code == 200
    body = res.json()
    assert body["language"] == "hi"
    assert body["engine"] == "fallback"
    assert body["is_blurry"] is False
    assert body["low_confidence"] is True
    assert len(body["warning_message"]) > 0