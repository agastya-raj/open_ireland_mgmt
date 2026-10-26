import pytest


class TestRegister:
    def test_register_success(self, client):
        resp = client.post("/api/auth/register", json={
            "username": "newuser",
            "email": "new@example.com",
            "password": "password123",
            "password2": "password123",
        })
        assert resp.status_code == 200
        data = resp.json()
        assert data["username"] == "newuser"
        assert data["email"] == "new@example.com"
        assert data["is_admin"] is False
        assert "id" in data

    def test_register_sets_session(self, client):
        client.post("/api/auth/register", json={
            "username": "sessionuser",
            "email": "session@example.com",
            "password": "password123",
            "password2": "password123",
        })
        # Should be able to access /me after registration
        resp = client.get("/api/auth/me")
        assert resp.status_code == 200
        assert resp.json()["username"] == "sessionuser"

    def test_register_duplicate_username(self, client, test_user):
        resp = client.post("/api/auth/register", json={
            "username": "testuser",
            "email": "other@example.com",
            "password": "password123",
            "password2": "password123",
        })
        assert resp.status_code == 409

    def test_register_password_mismatch(self, client):
        resp = client.post("/api/auth/register", json={
            "username": "mismatch",
            "email": "m@example.com",
            "password": "password123",
            "password2": "different123",
        })
        assert resp.status_code == 422

    def test_register_short_password(self, client):
        resp = client.post("/api/auth/register", json={
            "username": "shortpw",
            "email": "s@example.com",
            "password": "short",
            "password2": "short",
        })
        assert resp.status_code == 422

    def test_register_with_discord_id(self, client):
        resp = client.post("/api/auth/register", json={
            "username": "discorduser",
            "password": "password123",
            "password2": "password123",
            "discord_id": "111222333",
        })
        assert resp.status_code == 200
        assert resp.json()["discord_id"] == "111222333"


class TestLogin:
    def test_login_success(self, client, test_user):
        resp = client.post("/api/auth/login", json={
            "username": "testuser",
            "password": "testpassword123",
        })
        assert resp.status_code == 200
        data = resp.json()
        assert data["message"] == "Login successful"
        assert data["user_id"] == test_user.id

    def test_login_wrong_password(self, client, test_user):
        resp = client.post("/api/auth/login", json={
            "username": "testuser",
            "password": "wrongpassword",
        })
        assert resp.status_code == 401

    def test_login_nonexistent_user(self, client):
        resp = client.post("/api/auth/login", json={
            "username": "noone",
            "password": "password123",
        })
        assert resp.status_code == 401

    def test_login_sets_session(self, client, test_user):
        client.post("/api/auth/login", json={
            "username": "testuser",
            "password": "testpassword123",
        })
        resp = client.get("/api/auth/me")
        assert resp.status_code == 200
        assert resp.json()["username"] == "testuser"


class TestLogout:
    def test_logout(self, authenticated_client):
        resp = authenticated_client.post("/api/auth/logout")
        assert resp.status_code == 200
        # After logout, /me should return 401
        resp = authenticated_client.get("/api/auth/me")
        assert resp.status_code == 401


class TestMe:
    def test_me_authenticated(self, authenticated_client, test_user):
        resp = authenticated_client.get("/api/auth/me")
        assert resp.status_code == 200
        data = resp.json()
        assert data["username"] == "testuser"
        assert data["id"] == test_user.id

    def test_me_unauthenticated(self, client):
        resp = client.get("/api/auth/me")
        assert resp.status_code == 401


class TestAdminRegister:
    def test_register_admin_success(self, client):
        resp = client.post("/api/auth/register-admin", json={
            "username": "newadmin",
            "email": "admin@example.com",
            "password": "adminpass123",
            "password2": "adminpass123",
            "admin_secret": "test-admin-secret",
        })
        assert resp.status_code == 200
        data = resp.json()
        assert data["username"] == "newadmin"
        assert data["is_admin"] is True

    def test_register_admin_wrong_secret(self, client):
        resp = client.post("/api/auth/register-admin", json={
            "username": "badmin",
            "email": "bad@example.com",
            "password": "adminpass123",
            "password2": "adminpass123",
            "admin_secret": "wrong-secret",
        })
        assert resp.status_code == 403


class TestUserSearch:
    def test_search_users(self, authenticated_client, test_user):
        resp = authenticated_client.get("/api/auth/users/search?q=test")
        assert resp.status_code == 200
        data = resp.json()
        assert len(data) >= 1
        assert any(u["username"] == "testuser" for u in data)

    def test_search_users_no_match(self, authenticated_client, test_user):
        resp = authenticated_client.get("/api/auth/users/search?q=zzzznonexistent")
        assert resp.status_code == 200
        assert resp.json() == []

    def test_search_users_unauthenticated(self, client):
        resp = client.get("/api/auth/users/search?q=test")
        assert resp.status_code == 401
