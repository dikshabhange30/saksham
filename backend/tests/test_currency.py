import io
from PIL import Image, ImageDraw
from app.schemas.currency import GeminiCurrencyResult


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


def _make_dark_image() -> bytes:
    """Near-black image (mean brightness ~10 -> triggers is_too_dark quality gate)."""
    buf = io.BytesIO()
    img = Image.new("RGB", (200, 200), color=(10, 10, 10))
    img.save(buf, format="PNG")
    return buf.getvalue()


def _make_blurry_bright_image() -> bytes:
    """Bright but completely flat image (zero edges -> triggers is_blurry, not too dark)."""
    buf = io.BytesIO()
    img = Image.new("RGB", (200, 200), color=(160, 160, 160))
    img.save(buf, format="PNG")
    return buf.getvalue()


def _make_sharp_bright_image() -> bytes:
    """Bright high-contrast pattern (passes both darkness and blur checks)."""
    buf = io.BytesIO()
    img = Image.new("RGB", (200, 200), color="white")
    draw = ImageDraw.Draw(img)
    for y in range(10, 190, 20):
        draw.rectangle([10, y, 190, y + 8], fill="black")
    img.save(buf, format="PNG")
    return buf.getvalue()


def test_currency_requires_auth(client):
    res = client.post(
        "/api/v1/currency/recognize",
        files={"image": ("note.png", _make_sharp_bright_image(), "image/png")},
    )
    assert res.status_code == 401


def test_currency_rejects_fake_image(client):
    """Reused in-memory image validator must block non-image files renamed to .jpg."""
    headers = _register_and_login(client, "Rohan Sawant", "rohan@example.com")
    res = client.post(
        "/api/v1/currency/recognize",
        files={"image": ("note.jpg", b"not a real banknote photo", "image/jpeg")},
        headers=headers,
    )
    assert res.status_code == 400


def test_currency_quality_gate_blocks_too_dark_image(client, monkeypatch):
    """Dark photos must be stopped by OpenCV before any AI model is called."""
    monkeypatch.setattr("app.ai.currency_service.settings.GEMINI_API_KEY", "test-fake-key")

    def fail_if_called(image_bytes, mime_type):
        raise AssertionError("AI classifier should NOT run on images rejected by the darkness gate.")

    monkeypatch.setattr("app.ai.currency_service._run_gemini_currency_classifier", fail_if_called)
    headers = _register_and_login(client, "Meera Joshi", "meera@example.com")

    res = client.post(
        "/api/v1/currency/recognize",
        files={"image": ("dark_note.png", _make_dark_image(), "image/png")},
        headers=headers,
    )
    assert res.status_code == 200
    body = res.json()
    assert body["denomination"] is None
    assert body["is_too_dark"] is True
    assert body["is_uncertain"] is True
    assert body["engine"] == "quality_gate"
    assert "dark" in body["spoken_message"].lower()


def test_currency_rejects_prediction_below_80_percent_threshold(client, monkeypatch):
    """Even if AI guesses ₹500 at 72% confidence, Python safety logic must force uncertain."""
    monkeypatch.setattr("app.ai.currency_service.settings.GEMINI_API_KEY", "test-fake-key")
    monkeypatch.setattr(
        "app.ai.currency_service._run_gemini_currency_classifier",
        lambda image_bytes, mime_type: GeminiCurrencyResult(
            denomination="500",
            confidence=72.0,
            visual_cue="partial grey note",
        ),
    )
    headers = _register_and_login(client, "Devika Nair", "devika@example.com")

    res = client.post(
        "/api/v1/currency/recognize",
        files={"image": ("note.png", _make_sharp_bright_image(), "image/png")},
        headers=headers,
    )
    assert res.status_code == 200
    body = res.json()
    assert body["denomination"] is None
    assert body["is_uncertain"] is True
    assert body["confidence"] == 72.0
    assert body["engine"] == "gemini_vision"


def test_currency_rejects_blurry_note_below_90_percent_confidence(client, monkeypatch):
    """Blurry photos require at least 90% confidence; 85% must be treated as uncertain."""
    monkeypatch.setattr("app.ai.currency_service.settings.GEMINI_API_KEY", "test-fake-key")
    monkeypatch.setattr(
        "app.ai.currency_service._run_gemini_currency_classifier",
        lambda image_bytes, mime_type: GeminiCurrencyResult(
            denomination="100",
            confidence=85.0,
            visual_cue="lavender note",
        ),
    )
    headers = _register_and_login(client, "Tanvi Patwardhan", "tanvi@example.com")

    res = client.post(
        "/api/v1/currency/recognize",
        files={"image": ("blurry.png", _make_blurry_bright_image(), "image/png")},
        headers=headers,
    )
    assert res.status_code == 200
    body = res.json()
    assert body["is_blurry"] is True
    assert body["denomination"] is None
    assert body["is_uncertain"] is True


def test_currency_high_confidence_returns_marathi_speech_and_disclaimer(client, monkeypatch):
    """Sharp photo with >=80% confidence returns denomination, Marathi message, and disclaimer."""
    monkeypatch.setattr("app.ai.currency_service.settings.GEMINI_API_KEY", "test-fake-key")
    monkeypatch.setattr(
        "app.ai.currency_service._run_gemini_currency_classifier",
        lambda image_bytes, mime_type: GeminiCurrencyResult(
            denomination="500",
            confidence=95.0,
            visual_cue="stone grey 500 rupee banknote",
        ),
    )
    headers = _register_and_login(client, "Prathamesh Gokhale", "prathamesh@example.com")

    # Save Marathi as user's interface language
    client.patch(
        "/api/v1/users/me/preferences",
        json={"ui_language": "mr"},
        headers=headers,
    )

    res = client.post(
        "/api/v1/currency/recognize",
        files={"image": ("500_note.png", _make_sharp_bright_image(), "image/png")},
        headers=headers,
    )
    assert res.status_code == 200
    body = res.json()
    assert body["denomination"] == 500
    assert body["currency_code"] == "INR"
    assert body["confidence"] == 95.0
    assert body["is_uncertain"] is False
    assert body["language"] == "mr"
    assert "₹500" in body["spoken_message"]
    assert len(body["disclaimer"]) > 0


def test_currency_offline_fallback_returns_safe_uncertain(client, monkeypatch):
    """Without an API key, endpoint returns a clean 200 uncertain fallback with disclaimer."""
    monkeypatch.setattr("app.ai.currency_service.settings.GEMINI_API_KEY", "")
    headers = _register_and_login(client, "Nikhil Shinde", "nikhil@example.com")

    res = client.post(
        "/api/v1/currency/recognize",
        files={"image": ("note.png", _make_sharp_bright_image(), "image/png")},
        headers=headers,
    )
    assert res.status_code == 200
    body = res.json()
    assert body["denomination"] is None
    assert body["is_uncertain"] is True
    assert body["engine"] == "fallback"
    assert len(body["disclaimer"]) > 0