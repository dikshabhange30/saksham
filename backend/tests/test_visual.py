import io
from PIL import Image
from app.schemas.visual import VisionAnalysis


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


def _make_test_image(fmt: str = "PNG", size: tuple[int, int] = (100, 100)) -> bytes:
    """Generates a real image in memory so we never clutter Git with test photos."""
    buf = io.BytesIO()
    img = Image.new("RGB", size, color="navy")
    img.save(buf, format=fmt)
    return buf.getvalue()


def test_visual_describe_requires_auth(client):
    img_bytes = _make_test_image("PNG")
    res = client.post(
        "/api/v1/visual/describe",
        files={"image": ("scene.png", img_bytes, "image/png")},
    )
    assert res.status_code == 401


def test_visual_rejects_empty_file(client):
    headers = _register_and_login(client, "Sneha Rao", "sneha@example.com")
    res = client.post(
        "/api/v1/visual/describe",
        files={"image": ("empty.jpg", b"", "image/jpeg")},
        headers=headers,
    )
    assert res.status_code == 400
    assert "empty" in res.json()["detail"].lower()


def test_visual_rejects_fake_image_renamed_as_jpg(client):
    """Security test: a plain text file renamed to .jpg must be rejected."""
    headers = _register_and_login(client, "Arjun Nair", "arjun@example.com")
    res = client.post(
        "/api/v1/visual/describe",
        files={"image": ("not_a_photo.jpg", b"print('hello world')", "image/jpeg")},
        headers=headers,
    )
    assert res.status_code == 400
    assert "invalid" in res.json()["detail"].lower()


def test_visual_rejects_unsupported_image_format(client):
    """Only JPEG, PNG, and WEBP are allowed — BMP must be rejected."""
    headers = _register_and_login(client, "Diya Shah", "diya@example.com")
    bmp_bytes = _make_test_image("BMP")
    res = client.post(
        "/api/v1/visual/describe",
        files={"image": ("sample.bmp", bmp_bytes, "image/bmp")},
        headers=headers,
    )
    assert res.status_code == 400
    assert "unsupported" in res.json()["detail"].lower()


def test_visual_rejects_oversized_file(client):
    """Files larger than 5 MB must be rejected with HTTP 413."""
    headers = _register_and_login(client, "Karan Verma", "karan@example.com")
    oversized_bytes = b"0" * (5 * 1024 * 1024 + 1)
    res = client.post(
        "/api/v1/visual/describe",
        files={"image": ("huge.jpg", oversized_bytes, "image/jpeg")},
        headers=headers,
    )
    assert res.status_code == 413


def test_visual_describe_respects_user_language_fallback(client, monkeypatch):
    """Valid PNG should succeed offline and match the user's saved Marathi language."""
    monkeypatch.setattr("app.ai.vision_service.settings.GEMINI_API_KEY", "")
    headers = _register_and_login(client, "Pooja Kulkarni", "pooja@example.com")

    # Switch user's saved language to Marathi
    client.patch(
        "/api/v1/users/me/preferences",
        json={"ui_language": "mr"},
        headers=headers,
    )

    png_bytes = _make_test_image("PNG")
    res = client.post(
        "/api/v1/visual/describe",
        files={"image": ("desk.png", png_bytes, "image/png")},
        headers=headers,
    )
    assert res.status_code == 200
    body = res.json()
    assert body["language"] == "mr"
    assert body["engine"] == "fallback"
    assert len(body["description"]) > 0


def test_visual_describe_mocked_gemini_with_question(client, monkeypatch):
    """Verifies PNG is sanitized to JPEG, question is forwarded, and Gemini schema works."""
    captured = {}

    def fake_analyze_scene(image_bytes, mime_type, ui_language="en", question=None):
        captured["mime_type"] = mime_type
        captured["ui_language"] = ui_language
        captured["question"] = question
        captured["size"] = len(image_bytes)
        return (
            VisionAnalysis(
                description="A wooden desk is in the center with a laptop on the left and a water bottle on the right.",
                objects_detected=["desk", "laptop", "water bottle"],
                safety_note="",
            ),
            "gemini",
        )

    monkeypatch.setattr("app.services.visual_service.analyze_scene", fake_analyze_scene)
    headers = _register_and_login(client, "Ritu Patil", "ritu@example.com")

    png_bytes = _make_test_image("PNG", size=(200, 150))
    res = client.post(
        "/api/v1/visual/describe",
        files={"image": ("room.png", png_bytes, "image/png")},
        data={"question": "Where is the water bottle?"},
        headers=headers,
    )
    assert res.status_code == 200
    body = res.json()
    assert body["engine"] == "gemini"
    assert "water bottle" in body["objects_detected"]
    assert captured["mime_type"] == "image/jpeg"  # Confirms Pillow re-encoded & stripped EXIF
    assert captured["question"] == "Where is the water bottle?"
    assert captured["size"] > 0