import pytest


class TestSiteCRUD:
    def test_create_site(self, authenticated_admin_client, test_admin):
        response = authenticated_admin_client.post(
            "/api/sites",
            json={"name": "CONNECT Centre", "address": "Dunlop Oriel House, TCD", "notes": "Main lab"},
        )
        assert response.status_code == 201
        data = response.json()
        assert data["name"] == "CONNECT Centre"
        assert data["address"] == "Dunlop Oriel House, TCD"
        assert data["notes"] == "Main lab"
        assert "id" in data

    def test_create_site_requires_admin(self, authenticated_client, test_user):
        response = authenticated_client.post(
            "/api/sites",
            json={"name": "Rogue Site"},
        )
        assert response.status_code == 403

    def test_create_site_unauthenticated(self, client):
        response = client.post(
            "/api/sites",
            json={"name": "Rogue Site"},
        )
        assert response.status_code == 401

    def test_create_duplicate_site(self, authenticated_admin_client, test_admin, test_site):
        response = authenticated_admin_client.post(
            "/api/sites",
            json={"name": test_site.name},
        )
        assert response.status_code == 409

    def test_list_sites(self, authenticated_client, test_user, test_site):
        response = authenticated_client.get("/api/sites")
        assert response.status_code == 200
        data = response.json()
        assert isinstance(data, list)
        assert len(data) >= 1
        assert data[0]["name"] == test_site.name

    def test_list_sites_unauthenticated(self, client):
        response = client.get("/api/sites")
        assert response.status_code == 401

    def test_get_site(self, authenticated_client, test_user, test_site):
        response = authenticated_client.get(f"/api/sites/{test_site.id}")
        assert response.status_code == 200
        data = response.json()
        assert data["id"] == test_site.id
        assert data["name"] == test_site.name

    def test_get_site_not_found(self, authenticated_client, test_user):
        response = authenticated_client.get("/api/sites/9999")
        assert response.status_code == 404

    def test_update_site(self, authenticated_admin_client, test_admin, test_site):
        response = authenticated_admin_client.put(
            f"/api/sites/{test_site.id}",
            json={"name": "Updated Site", "address": "New Address"},
        )
        assert response.status_code == 200
        data = response.json()
        assert data["name"] == "Updated Site"
        assert data["address"] == "New Address"

    def test_update_site_partial(self, authenticated_admin_client, test_admin, test_site):
        response = authenticated_admin_client.put(
            f"/api/sites/{test_site.id}",
            json={"notes": "Updated notes"},
        )
        assert response.status_code == 200
        data = response.json()
        assert data["name"] == test_site.name
        assert data["notes"] == "Updated notes"

    def test_update_site_requires_admin(self, authenticated_client, test_user, test_site):
        response = authenticated_client.put(
            f"/api/sites/{test_site.id}",
            json={"name": "Hacked"},
        )
        assert response.status_code == 403

    def test_update_site_not_found(self, authenticated_admin_client, test_admin):
        response = authenticated_admin_client.put(
            "/api/sites/9999",
            json={"name": "Ghost"},
        )
        assert response.status_code == 404

    def test_delete_site(self, authenticated_admin_client, test_admin, db_session):
        from backend.models.site import Site

        site = Site(name="ToDelete")
        db_session.add(site)
        db_session.commit()
        db_session.refresh(site)

        response = authenticated_admin_client.delete(f"/api/sites/{site.id}")
        assert response.status_code == 204

        response = authenticated_admin_client.get(f"/api/sites/{site.id}")
        assert response.status_code == 404

    def test_delete_site_requires_admin(self, authenticated_client, test_user, test_site):
        response = authenticated_client.delete(f"/api/sites/{test_site.id}")
        assert response.status_code == 403

    def test_delete_site_not_found(self, authenticated_admin_client, test_admin):
        response = authenticated_admin_client.delete("/api/sites/9999")
        assert response.status_code == 404
