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


def test_reminders_endpoints_require_auth(client):
    assert client.get("/api/v1/reminders").status_code == 401
    assert client.post(
        "/api/v1/reminders",
        json={"title": "Take medicine", "scheduled_time": "08:30"},
    ).status_code == 401
    assert client.patch("/api/v1/reminders/1", json={"is_completed": True}).status_code == 401
    assert client.delete("/api/v1/reminders/1").status_code == 401


def test_reminder_rejects_invalid_time_and_category(client):
    headers = _register_and_login(client, "Ananya Joshi", "ananya@example.com")

    # Invalid 24-hour time
    bad_time = client.post(
        "/api/v1/reminders",
        json={"title": "Morning Walk", "scheduled_time": "25:99"},
        headers=headers,
    )
    assert bad_time.status_code == 422

    # Missing leading zero (must be HH:MM)
    short_time = client.post(
        "/api/v1/reminders",
        json={"title": "Morning Walk", "scheduled_time": "8:30"},
        headers=headers,
    )
    assert short_time.status_code == 422

    # Unsupported category
    bad_cat = client.post(
        "/api/v1/reminders",
        json={"title": "Morning Walk", "category": "gym", "scheduled_time": "07:00"},
        headers=headers,
    )
    assert bad_cat.status_code == 422


def test_reminders_sorted_chronologically_and_filtered(client):
    """Pending reminders sort earliest-first; completed reminders move below and filter cleanly."""
    headers = _register_and_login(client, "Raghav Kulkarni", "raghav@example.com")

    evening = client.post(
        "/api/v1/reminders",
        json={
            "title": "Evening Tablet",
            "category": "medication",
            "scheduled_time": "20:00",
            "recurrence": "daily",
        },
        headers=headers,
    ).json()

    morning = client.post(
        "/api/v1/reminders",
        json={
            "title": "Morning BP Tablet",
            "category": "medication",
            "scheduled_time": "08:00",
            "recurrence": "daily",
            "notes": "After breakfast",
        },
        headers=headers,
    ).json()

    afternoon = client.post(
        "/api/v1/reminders",
        json={
            "title": "Eye Clinic Visit",
            "category": "appointment",
            "scheduled_time": "14:30",
            "recurrence": "once",
        },
        headers=headers,
    ).json()

    # Initial order: 08:00 -> 14:30 -> 20:00
    all_items = client.get("/api/v1/reminders", headers=headers).json()
    assert [item["id"] for item in all_items] == [morning["id"], afternoon["id"], evening["id"]]

    # Mark 08:00 completed -> it should move to the bottom (14:30 -> 20:00 -> 08:00)
    client.patch(
        f"/api/v1/reminders/{morning['id']}",
        json={"is_completed": True},
        headers=headers,
    )
    reordered = client.get("/api/v1/reminders", headers=headers).json()
    assert [item["id"] for item in reordered] == [afternoon["id"], evening["id"], morning["id"]]

    # Filter by category=medication and include_completed=false -> only Evening Tablet
    filtered = client.get(
        "/api/v1/reminders?category=medication&include_completed=false",
        headers=headers,
    ).json()
    assert len(filtered) == 1
    assert filtered[0]["id"] == evening["id"]


def test_reminder_partial_update_preserves_other_fields_and_delete(client):
    """PATCH with only is_completed must not overwrite title, scheduled_time, or notes."""
    headers = _register_and_login(client, "Priya Deshmukh", "priya_rem@example.com")

    created = client.post(
        "/api/v1/reminders",
        json={
            "title": "Drink Water",
            "category": "daily",
            "scheduled_time": "11:00",
            "recurrence": "daily",
            "notes": "Two full glasses",
        },
        headers=headers,
    ).json()

    patched = client.patch(
        f"/api/v1/reminders/{created['id']}",
        json={"is_completed": True},
        headers=headers,
    )
    assert patched.status_code == 200
    body = patched.json()
    assert body["is_completed"] is True
    assert body["title"] == "Drink Water"
    assert body["scheduled_time"] == "11:00"
    assert body["notes"] == "Two full glasses"

    # Clearing notes with empty string stores None cleanly
    cleared_notes = client.patch(
        f"/api/v1/reminders/{created['id']}",
        json={"notes": "   "},
        headers=headers,
    )
    assert cleared_notes.status_code == 200
    assert cleared_notes.json()["notes"] is None

    # Delete succeeds with 204
    deleted = client.delete(f"/api/v1/reminders/{created['id']}", headers=headers)
    assert deleted.status_code == 204
    assert client.get("/api/v1/reminders", headers=headers).json() == []


def test_reminders_enforce_user_isolation(client):
    """Anti-IDOR test: User B cannot view, modify, or delete User A's reminder."""
    headers_a = _register_and_login(client, "User A", "rem_a@example.com")
    headers_b = _register_and_login(client, "User B", "rem_b@example.com")

    rem_a = client.post(
        "/api/v1/reminders",
        json={"title": "Insulin Shot", "category": "medication", "scheduled_time": "09:00"},
        headers=headers_a,
    ).json()

    assert client.get("/api/v1/reminders", headers=headers_b).json() == []
    assert client.patch(
        f"/api/v1/reminders/{rem_a['id']}",
        json={"is_completed": True},
        headers=headers_b,
    ).status_code == 404
    assert client.delete(f"/api/v1/reminders/{rem_a['id']}", headers=headers_b).status_code == 404

    # User A's reminder must remain untouched
    rem_list_a = client.get("/api/v1/reminders", headers=headers_a).json()
    assert len(rem_list_a) == 1
    assert rem_list_a[0]["is_completed"] is False


def test_reminders_enforce_per_user_cap(client, monkeypatch):
    """Exceeding MAX_REMINDERS_PER_USER must return HTTP 400."""
    monkeypatch.setattr("app.services.reminder_service.MAX_REMINDERS_PER_USER", 2)
    headers = _register_and_login(client, "Sanket More", "sanket@example.com")

    for idx in range(2):
        res = client.post(
            "/api/v1/reminders",
            json={"title": f"Routine {idx + 1}", "scheduled_time": f"0{idx + 8}:00"},
            headers=headers,
        )
        assert res.status_code == 201

    third = client.post(
        "/api/v1/reminders",
        json={"title": "One Too Many", "scheduled_time": "12:00"},
        headers=headers,
    )
    assert third.status_code == 400
    assert "at most 2" in third.json()["detail"].lower()