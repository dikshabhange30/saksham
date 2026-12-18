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


def test_communication_endpoints_require_auth(client):
    assert client.post("/api/v1/communication/text-to-isl", json={"text": "Hello"}).status_code == 401
    assert client.get("/api/v1/communication/isl/lexicon").status_code == 401
    assert client.get("/api/v1/communication/quick-phrases").status_code == 401


def test_text_to_isl_rejects_empty_text(client):
    headers = _register_and_login(client, "Aditi Deshpande", "aditi@example.com")
    res = client.post(
        "/api/v1/communication/text-to-isl",
        json={"text": ""},
        headers=headers,
    )
    assert res.status_code == 422


def test_text_to_isl_english_sov_reordering_and_full_coverage(client, monkeypatch):
    """Offline fallback should drop filler words, apply SOV order, and hit 100% lexicon coverage."""
    monkeypatch.setattr("app.ai.isl_service.settings.GEMINI_API_KEY", "")
    headers = _register_and_login(client, "Saurabh Kulkarni", "saurabh@example.com")

    res = client.post(
        "/api/v1/communication/text-to-isl",
        json={"text": "I need water please"},
        headers=headers,
    )
    assert res.status_code == 200
    body = res.json()
    assert body["engine"] == "fallback_lexicon"
    assert body["isl_gloss"] == ["I", "WATER", "PLEASE", "NEED"]
    assert body["lexicon_coverage_percent"] == 100.0
    assert len(body["steps"]) == 4
    assert all(step["sign_type"] == "lexicon" for step in body["steps"])


def test_text_to_isl_marathi_and_hindi_multilingual_mapping(client, monkeypatch):
    """Marathi and Hindi sentences should map cleanly to verified ISL glosses and localized labels."""
    monkeypatch.setattr("app.ai.isl_service.settings.GEMINI_API_KEY", "")
    headers = _register_and_login(client, "Mayuri Patil", "mayuri@example.com")

    # Set user UI language to Marathi
    client.patch(
        "/api/v1/users/me/preferences",
        json={"ui_language": "mr"},
        headers=headers,
    )

    # 1. Marathi sentence
    mr_res = client.post(
        "/api/v1/communication/text-to-isl",
        json={"text": "मला पाणी हवे"},
        headers=headers,
    )
    assert mr_res.status_code == 200
    mr_body = mr_res.json()
    assert mr_body["language"] == "mr"
    assert mr_body["isl_gloss"] == ["I", "WATER", "NEED"]
    assert mr_body["lexicon_coverage_percent"] == 100.0
    assert [step["display_label"] for step in mr_body["steps"]] == ["मी", "पाणी", "हवे आहे"]

    # 2. Hindi sentence (still returns Marathi display labels per user's UI preference)
    hi_res = client.post(
        "/api/v1/communication/text-to-isl",
        json={"text": "मुझे मदद चाहिए"},
        headers=headers,
    )
    assert hi_res.status_code == 200
    hi_body = hi_res.json()
    assert hi_body["isl_gloss"] == ["I", "HELP", "NEED"]
    assert hi_body["lexicon_coverage_percent"] == 100.0


def test_text_to_isl_fingerspelling_fallback_and_coverage_metric(client, monkeypatch):
    """Out-of-vocabulary words like 'Pune' must fall back to fingerspelling and report 50% coverage."""
    monkeypatch.setattr("app.ai.isl_service.settings.GEMINI_API_KEY", "")
    headers = _register_and_login(client, "Pranav Joshi", "pranav@example.com")

    res = client.post(
        "/api/v1/communication/text-to-isl",
        json={"text": "Hello Pune"},
        headers=headers,
    )
    assert res.status_code == 200
    body = res.json()
    assert body["isl_gloss"] == ["HELLO", "PUNE"]
    assert body["lexicon_coverage_percent"] == 50.0
    assert len(body["steps"]) == 5  # HELLO + P, U, N, E
    assert body["steps"][0]["gloss"] == "HELLO"
    assert body["steps"][0]["sign_type"] == "lexicon"

    fingerspelled = body["steps"][1:]
    assert all(step["sign_type"] == "fingerspell" for step in fingerspelled)
    assert [step["gloss"] for step in fingerspelled] == ["P", "U", "N", "E"]


def test_text_to_isl_mocked_gemini_gloss_engine(client, monkeypatch):
    """Verifies the Gemini glossing path works and maps returned tokens onto verified lexicon steps."""
    monkeypatch.setattr("app.ai.isl_service.settings.GEMINI_API_KEY", "test-fake-key")
    monkeypatch.setattr(
        "app.ai.isl_service._run_gemini_isl_gloss",
        lambda text: ["I", "DOCTOR", "NEED"],
    )
    headers = _register_and_login(client, "Shruti Kale", "shruti@example.com")

    res = client.post(
        "/api/v1/communication/text-to-isl",
        json={"text": "Can someone call a physician for me?"},
        headers=headers,
    )
    assert res.status_code == 200
    body = res.json()
    assert body["engine"] == "gemini_gloss"
    assert body["isl_gloss"] == ["I", "DOCTOR", "NEED"]
    assert body["lexicon_coverage_percent"] == 100.0


def test_isl_lexicon_and_quick_phrases_respect_user_language(client):
    """Lexicon and Quick AAC Phrases should return localized Hindi text when user prefers Hindi."""
    headers = _register_and_login(client, "Harshada More", "harshada@example.com")

    client.patch(
        "/api/v1/users/me/preferences",
        json={"ui_language": "hi"},
        headers=headers,
    )

    lex_res = client.get("/api/v1/communication/isl/lexicon", headers=headers)
    assert lex_res.status_code == 200
    lex_entries = {item["gloss"]: item for item in lex_res.json()}
    assert "WATER" in lex_entries
    assert lex_entries["WATER"]["label"] == "पानी"

    phrases_res = client.get("/api/v1/communication/quick-phrases", headers=headers)
    assert phrases_res.status_code == 200
    phrases_body = phrases_res.json()
    assert phrases_body["language"] == "hi"
    phrases_by_id = {item["id"]: item for item in phrases_body["phrases"]}
    assert "need_water" in phrases_by_id
    assert "पानी" in phrases_by_id["need_water"]["text"]