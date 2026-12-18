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


def test_emergency_endpoints_require_auth(client):
    assert client.get("/api/v1/emergency/contacts").status_code == 401
    assert client.post("/api/v1/emergency/contacts", json={"name": "Mom", "phone": "+91 9876543210"}).status_code == 401
    assert client.delete("/api/v1/emergency/contacts/1").status_code == 401
    assert client.post("/api/v1/emergency/sos", json={"confirmed": True}).status_code == 401
    assert client.get("/api/v1/emergency/sos/history").status_code == 401
    assert client.get("/api/v1/emergency/nearby?lat=18.5204&lng=73.8567").status_code == 401


def test_emergency_contact_rejects_invalid_phone(client):
    headers = _register_and_login(client, "Aarav Kulkarni", "aarav@example.com")
    res = client.post(
        "/api/v1/emergency/contacts",
        json={"name": "Dad", "phone": "not-a-phone"},
        headers=headers,
    )
    assert res.status_code == 422


def test_emergency_contacts_crud_primary_switch_and_max_limit(client):
    headers = _register_and_login(client, "Riya Deshmukh", "riya@example.com")

    # 1. First saved contact automatically becomes primary
    first = client.post(
        "/api/v1/emergency/contacts",
        json={"name": "Mother", "phone": "+91 9876543210", "relationship_label": "Parent"},
        headers=headers,
    )
    assert first.status_code == 201
    first_id = first.json()["id"]
    assert first.json()["is_primary"] is True

    # 2. Adding a new primary contact demotes the previous primary
    second = client.post(
        "/api/v1/emergency/contacts",
        json={
            "name": "Brother",
            "phone": "+91 9876543211",
            "relationship_label": "Sibling",
            "is_primary": True,
        },
        headers=headers,
    )
    assert second.status_code == 201
    assert second.json()["is_primary"] is True

    listed = client.get("/api/v1/emergency/contacts", headers=headers).json()
    by_id = {c["id"]: c for c in listed}
    assert by_id[first_id]["is_primary"] is False
    assert by_id[second.json()["id"]]["is_primary"] is True

    # 3. Fill up to the 5-contact limit
    for idx in range(3, 6):
        res = client.post(
            "/api/v1/emergency/contacts",
            json={"name": f"Contact {idx}", "phone": f"+91 987654321{idx}"},
            headers=headers,
        )
        assert res.status_code == 201

    # 4. 6th contact must be rejected with 400
    sixth = client.post(
        "/api/v1/emergency/contacts",
        json={"name": "Too Many", "phone": "+91 9876543299"},
        headers=headers,
    )
    assert sixth.status_code == 400
    assert "at most 5" in sixth.json()["detail"].lower()

    # 5. Deleting a contact succeeds and reduces count to 4
    del_res = client.delete(f"/api/v1/emergency/contacts/{first_id}", headers=headers)
    assert del_res.status_code == 204
    assert len(client.get("/api/v1/emergency/contacts", headers=headers).json()) == 4


def test_emergency_contacts_and_sos_history_enforce_user_isolation(client):
    """Anti-IDOR test: User B cannot see or delete User A's contacts or SOS logs."""
    headers_a = _register_and_login(client, "User A", "emerg_a@example.com")
    headers_b = _register_and_login(client, "User B", "emerg_b@example.com")

    contact_a = client.post(
        "/api/v1/emergency/contacts",
        json={"name": "Mom A", "phone": "+91 9123456780"},
        headers=headers_a,
    ).json()

    client.post(
        "/api/v1/emergency/sos",
        json={"confirmed": True, "latitude": 18.5204, "longitude": 73.8567},
        headers=headers_a,
    )

    # User B must see 0 contacts, 0 SOS logs, and get 404 when trying to delete User A's contact
    assert client.get("/api/v1/emergency/contacts", headers=headers_b).json() == []
    assert client.get("/api/v1/emergency/sos/history", headers=headers_b).json() == []
    assert client.delete(f"/api/v1/emergency/contacts/{contact_a['id']}", headers=headers_b).status_code == 404

    # User A's contact must still be intact
    assert len(client.get("/api/v1/emergency/contacts", headers=headers_a).json()) == 1


def test_sos_requires_explicit_confirmation(client):
    """Server-side gate must reject accidental or unconfirmed SOS calls."""
    headers = _register_and_login(client, "Varun Patil", "varun@example.com")
    res = client.post(
        "/api/v1/emergency/sos",
        json={"confirmed": False, "latitude": 18.5204, "longitude": 73.8567},
        headers=headers,
    )
    assert res.status_code == 400
    assert "confirmation" in res.json()["detail"].lower()

    # No log entry should have been saved
    assert client.get("/api/v1/emergency/sos/history", headers=headers).json() == []


def test_sos_trigger_logs_history_and_localizes_in_marathi(client):
    headers = _register_and_login(client, "Swati Joshi", "swati@example.com")

    # Set preferred language to Marathi and save a trusted contact
    client.patch("/api/v1/users/me/preferences", json={"ui_language": "mr"}, headers=headers)
    client.post(
        "/api/v1/emergency/contacts",
        json={"name": "Baba", "phone": "+91 9822001122", "relationship_label": "Father"},
        headers=headers,
    )

    res = client.post(
        "/api/v1/emergency/sos",
        json={
            "confirmed": True,
            "latitude": 18.5204,
            "longitude": 73.8567,
            "note": "Bus stop near station",
        },
        headers=headers,
    )
    assert res.status_code == 201
    body = res.json()
    assert body["status"] == "triggered"
    assert body["language"] == "mr"
    assert body["contacts_count"] == 1
    assert body["maps_link"] == "https://www.google.com/maps?q=18.5204,73.8567"
    assert "आपत्कालीन" in body["message_preview"]
    assert "Bus stop near station" in body["message_preview"]
    assert [h["number"] for h in body["india_helplines"]] == ["112", "108", "100"]

    # Verify audit log persisted in SOS history
    history = client.get("/api/v1/emergency/sos/history", headers=headers).json()
    assert len(history) == 1
    assert history[0]["id"] == body["alert_id"]
    assert history[0]["contacts_notified_count"] == 1


def test_nearby_places_sorts_by_haversine_distance(client, monkeypatch):
    """Mocked Overpass results should be sorted nearest-first by Haversine distance."""
    def fake_overpass(latitude, longitude, place_type, radius_m):
        return [
            {
                "lat": 18.5400,
                "lon": 73.8700,
                "tags": {"name": "Farther Care Hospital", "addr:city": "Pune"},
            },
            {
                "center": {"lat": 18.5210, "lon": 73.8570},
                "tags": {
                    "name": "Nearest City Hospital",
                    "addr:street": "MG Road",
                    "phone": "+91 20 12345678",
                },
            },
        ]

    monkeypatch.setattr("app.services.location_service._query_overpass_places", fake_overpass)
    headers = _register_and_login(client, "Kunal Shinde", "kunal@example.com")

    res = client.get(
        "/api/v1/emergency/nearby?lat=18.5204&lng=73.8567&place_type=hospital",
        headers=headers,
    )
    assert res.status_code == 200
    body = res.json()
    assert body["source"] == "openstreetmap"
    assert body["place_type"] == "hospital"
    assert len(body["places"]) == 2
    assert body["places"][0]["name"] == "Nearest City Hospital"
    assert body["places"][1]["name"] == "Farther Care Hospital"
    assert body["places"][0]["distance_meters"] < body["places"][1]["distance_meters"]


def test_nearby_places_graceful_fallback_when_overpass_fails(client, monkeypatch):
    """If OpenStreetMap is down or times out, API must still return 200 with a Google Maps link."""
    def failing_overpass(latitude, longitude, place_type, radius_m):
        raise RuntimeError("Overpass timeout")

    monkeypatch.setattr("app.services.location_service._query_overpass_places", failing_overpass)
    headers = _register_and_login(client, "Gauri Gokhale", "gauri@example.com")

    res = client.get(
        "/api/v1/emergency/nearby?lat=18.5204&lng=73.8567&place_type=pharmacy",
        headers=headers,
    )
    assert res.status_code == 200
    body = res.json()
    assert body["source"] == "fallback"
    assert body["places"] == []
    assert "google.com/maps" in body["fallback_maps_url"]