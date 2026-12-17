def test_health_check(client):
    response = client.get("/api/v1/health")
    assert response.status_code == 200
    assert response.json()["status"] == "ok"
    assert response.json()["database"] == "connected"


def test_register_and_duplicate_email(client):
    user_data = {
        "full_name": "Aarav Sharma",
        "email": "aarav@example.com",
        "password": "securepassword123",
    }

    # First registration should succeed
    res1 = client.post("/api/v1/auth/register", json=user_data)
    assert res1.status_code == 201
    body = res1.json()
    assert body["email"] == "aarav@example.com"
    assert "hashed_password" not in body  # Password must NEVER be exposed

    # Registering the same email again should fail with 400
    res2 = client.post("/api/v1/auth/register", json=user_data)
    assert res2.status_code == 400


def test_login_and_protected_me(client):
    # Register first
    client.post(
        "/api/v1/auth/register",
        json={
            "full_name": "Meera Joshi",
            "email": "meera@example.com",
            "password": "securepassword123",
        },
    )

    # Wrong password should fail with 401
    bad_login = client.post(
        "/api/v1/auth/login",
        json={"email": "meera@example.com", "password": "wrongpassword"},
    )
    assert bad_login.status_code == 401

    # Correct password should return a JWT token
    good_login = client.post(
        "/api/v1/auth/login",
        json={"email": "meera@example.com", "password": "securepassword123"},
    )
    assert good_login.status_code == 200
    token = good_login.json()["access_token"]

    # Calling /me without token should fail
    no_auth = client.get("/api/v1/auth/me")
    assert no_auth.status_code == 401

    # Calling /me with valid token should return Meera's profile
    me_res = client.get(
        "/api/v1/auth/me",
        headers={"Authorization": f"Bearer {token}"},
    )
    assert me_res.status_code == 200
    assert me_res.json()["email"] == "meera@example.com"


def test_user_preferences_get_and_update(client):
    # Register and log in
    client.post(
        "/api/v1/auth/register",
        json={
            "full_name": "Rohan Patil",
            "email": "rohan@example.com",
            "password": "securepassword123",
        },
    )
    login_res = client.post(
        "/api/v1/auth/login",
        json={"email": "rohan@example.com", "password": "securepassword123"},
    )
    headers = {"Authorization": f"Bearer {login_res.json()['access_token']}"}

    # Check default preferences
    get_res = client.get("/api/v1/users/me/preferences", headers=headers)
    assert get_res.status_code == 200
    assert get_res.json()["ui_language"] == "en"
    assert get_res.json()["font_size"] == "large"

    # Update language to Marathi and enable high contrast
    patch_res = client.patch(
        "/api/v1/users/me/preferences",
        json={"ui_language": "mr", "high_contrast": True},
        headers=headers,
    )
    assert patch_res.status_code == 200
    assert patch_res.json()["ui_language"] == "mr"
    assert patch_res.json()["high_contrast"] is True

    # Invalid language should be rejected by Pydantic with 422
    bad_patch = client.patch(
        "/api/v1/users/me/preferences",
        json={"ui_language": "invalid_lang"},
        headers=headers,
    )
    assert bad_patch.status_code == 422