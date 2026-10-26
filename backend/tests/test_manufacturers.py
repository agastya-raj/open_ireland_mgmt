import pytest


class TestManufacturerCRUD:
    def test_create_manufacturer(self, authenticated_admin_client, test_admin):
        response = authenticated_admin_client.post(
            "/api/manufacturers",
            json={"name": "Juniper", "website": "https://juniper.net", "notes": "Network vendor"},
        )
        assert response.status_code == 201
        data = response.json()
        assert data["name"] == "Juniper"
        assert data["website"] == "https://juniper.net"
        assert data["notes"] == "Network vendor"
        assert "id" in data

    def test_create_manufacturer_requires_admin(self, authenticated_client, test_user):
        response = authenticated_client.post(
            "/api/manufacturers",
            json={"name": "Juniper"},
        )
        assert response.status_code == 403

    def test_create_manufacturer_unauthenticated(self, client):
        response = client.post(
            "/api/manufacturers",
            json={"name": "Juniper"},
        )
        assert response.status_code == 401

    def test_create_duplicate_manufacturer(self, authenticated_admin_client, test_admin, test_manufacturer):
        response = authenticated_admin_client.post(
            "/api/manufacturers",
            json={"name": test_manufacturer.name},
        )
        assert response.status_code == 409

    def test_list_manufacturers(self, authenticated_client, test_user, test_manufacturer):
        response = authenticated_client.get("/api/manufacturers")
        assert response.status_code == 200
        data = response.json()
        assert isinstance(data, list)
        assert len(data) >= 1
        assert data[0]["name"] == test_manufacturer.name

    def test_list_manufacturers_unauthenticated(self, client):
        response = client.get("/api/manufacturers")
        assert response.status_code == 401

    def test_get_manufacturer(self, authenticated_client, test_user, test_manufacturer):
        response = authenticated_client.get(f"/api/manufacturers/{test_manufacturer.id}")
        assert response.status_code == 200
        data = response.json()
        assert data["id"] == test_manufacturer.id
        assert data["name"] == test_manufacturer.name

    def test_get_manufacturer_not_found(self, authenticated_client, test_user):
        response = authenticated_client.get("/api/manufacturers/9999")
        assert response.status_code == 404

    def test_update_manufacturer(self, authenticated_admin_client, test_admin, test_manufacturer):
        response = authenticated_admin_client.put(
            f"/api/manufacturers/{test_manufacturer.id}",
            json={"name": "Cisco Systems", "website": "https://cisco.com/updated"},
        )
        assert response.status_code == 200
        data = response.json()
        assert data["name"] == "Cisco Systems"
        assert data["website"] == "https://cisco.com/updated"

    def test_update_manufacturer_partial(self, authenticated_admin_client, test_admin, test_manufacturer):
        response = authenticated_admin_client.put(
            f"/api/manufacturers/{test_manufacturer.id}",
            json={"notes": "Major vendor"},
        )
        assert response.status_code == 200
        data = response.json()
        assert data["name"] == test_manufacturer.name
        assert data["notes"] == "Major vendor"

    def test_update_manufacturer_requires_admin(self, authenticated_client, test_user, test_manufacturer):
        response = authenticated_client.put(
            f"/api/manufacturers/{test_manufacturer.id}",
            json={"name": "Hacked"},
        )
        assert response.status_code == 403

    def test_update_manufacturer_not_found(self, authenticated_admin_client, test_admin):
        response = authenticated_admin_client.put(
            "/api/manufacturers/9999",
            json={"name": "Ghost"},
        )
        assert response.status_code == 404

    def test_delete_manufacturer(self, authenticated_admin_client, test_admin, db_session):
        from backend.models.manufacturer import Manufacturer

        mfg = Manufacturer(name="ToDelete")
        db_session.add(mfg)
        db_session.commit()
        db_session.refresh(mfg)

        response = authenticated_admin_client.delete(f"/api/manufacturers/{mfg.id}")
        assert response.status_code == 204

        response = authenticated_admin_client.get(f"/api/manufacturers/{mfg.id}")
        assert response.status_code == 404

    def test_delete_manufacturer_requires_admin(self, authenticated_client, test_user, test_manufacturer):
        response = authenticated_client.delete(f"/api/manufacturers/{test_manufacturer.id}")
        assert response.status_code == 403

    def test_delete_manufacturer_not_found(self, authenticated_admin_client, test_admin):
        response = authenticated_admin_client.delete("/api/manufacturers/9999")
        assert response.status_code == 404
