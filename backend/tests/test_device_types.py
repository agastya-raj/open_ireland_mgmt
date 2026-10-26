import pytest


class TestDeviceTypeCRUD:
    def test_create_device_type(self, authenticated_admin_client, test_admin):
        response = authenticated_admin_client.post(
            "/api/device-types",
            json={"name": "Switch", "category": "Network", "is_schedulable": True, "has_ports": True},
        )
        assert response.status_code == 201
        data = response.json()
        assert data["name"] == "Switch"
        assert data["category"] == "Network"
        assert data["is_schedulable"] is True
        assert data["has_ports"] is True
        assert "id" in data

    def test_create_device_type_requires_admin(self, authenticated_client, test_user):
        response = authenticated_client.post(
            "/api/device-types",
            json={"name": "Switch", "category": "Network"},
        )
        assert response.status_code == 403

    def test_create_device_type_unauthenticated(self, client):
        response = client.post(
            "/api/device-types",
            json={"name": "Switch", "category": "Network"},
        )
        assert response.status_code == 401

    def test_create_duplicate_device_type(self, authenticated_admin_client, test_admin, test_device_type):
        response = authenticated_admin_client.post(
            "/api/device-types",
            json={"name": test_device_type.name, "category": "Network"},
        )
        assert response.status_code == 409

    def test_list_device_types(self, authenticated_client, test_user, test_device_type):
        response = authenticated_client.get("/api/device-types")
        assert response.status_code == 200
        data = response.json()
        assert isinstance(data, list)
        assert len(data) >= 1
        assert data[0]["name"] == test_device_type.name

    def test_list_device_types_unauthenticated(self, client):
        response = client.get("/api/device-types")
        assert response.status_code == 401

    def test_get_device_type(self, authenticated_client, test_user, test_device_type):
        response = authenticated_client.get(f"/api/device-types/{test_device_type.id}")
        assert response.status_code == 200
        data = response.json()
        assert data["id"] == test_device_type.id
        assert data["name"] == test_device_type.name

    def test_get_device_type_not_found(self, authenticated_client, test_user):
        response = authenticated_client.get("/api/device-types/9999")
        assert response.status_code == 404

    def test_update_device_type(self, authenticated_admin_client, test_admin, test_device_type):
        response = authenticated_admin_client.put(
            f"/api/device-types/{test_device_type.id}",
            json={"name": "Updated Router", "category": "Updated Network"},
        )
        assert response.status_code == 200
        data = response.json()
        assert data["name"] == "Updated Router"
        assert data["category"] == "Updated Network"

    def test_update_device_type_partial(self, authenticated_admin_client, test_admin, test_device_type):
        response = authenticated_admin_client.put(
            f"/api/device-types/{test_device_type.id}",
            json={"description": "A network router"},
        )
        assert response.status_code == 200
        data = response.json()
        assert data["name"] == test_device_type.name  # unchanged
        assert data["description"] == "A network router"

    def test_update_device_type_requires_admin(self, authenticated_client, test_user, test_device_type):
        response = authenticated_client.put(
            f"/api/device-types/{test_device_type.id}",
            json={"name": "Hacked"},
        )
        assert response.status_code == 403

    def test_update_device_type_not_found(self, authenticated_admin_client, test_admin):
        response = authenticated_admin_client.put(
            "/api/device-types/9999",
            json={"name": "Ghost"},
        )
        assert response.status_code == 404

    def test_delete_device_type(self, authenticated_admin_client, test_admin, db_session):
        from backend.models.device_type import DeviceType

        dt = DeviceType(name="ToDelete", category="Test")
        db_session.add(dt)
        db_session.commit()
        db_session.refresh(dt)

        response = authenticated_admin_client.delete(f"/api/device-types/{dt.id}")
        assert response.status_code == 204

        # Verify deleted
        response = authenticated_admin_client.get(f"/api/device-types/{dt.id}")
        assert response.status_code == 404

    def test_delete_device_type_requires_admin(self, authenticated_client, test_user, test_device_type):
        response = authenticated_client.delete(f"/api/device-types/{test_device_type.id}")
        assert response.status_code == 403

    def test_delete_device_type_not_found(self, authenticated_admin_client, test_admin):
        response = authenticated_admin_client.delete("/api/device-types/9999")
        assert response.status_code == 404
