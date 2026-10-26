import pytest

from backend.models.tag import Tag
from backend.models.device import Device, DeviceTag
from backend.models.device_type import DeviceType
from backend.models.manufacturer import Manufacturer
from backend.models.site import Site


class TestDeviceCreate:
    def test_create_device(self, authenticated_admin_client, test_admin, test_device_type, test_site):
        response = authenticated_admin_client.post(
            "/api/devices",
            json={
                "name": "NewRouter",
                "device_type_id": test_device_type.id,
                "site_id": test_site.id,
                "status": "ACTIVE",
                "serial_number": "SN-001",
                "model": "ASR 9000",
                "mgmt_ip": "10.0.0.1",
            },
        )
        assert response.status_code == 201
        data = response.json()
        assert data["name"] == "NewRouter"
        assert data["device_type"]["id"] == test_device_type.id
        assert data["site"]["id"] == test_site.id
        assert data["serial_number"] == "SN-001"
        assert data["status"] == "ACTIVE"

    def test_create_device_requires_admin(self, authenticated_client, test_user, test_device_type):
        response = authenticated_client.post(
            "/api/devices",
            json={"name": "Rogue", "device_type_id": test_device_type.id},
        )
        assert response.status_code == 403

    def test_create_device_invalid_device_type(self, authenticated_admin_client, test_admin):
        response = authenticated_admin_client.post(
            "/api/devices",
            json={"name": "NoType", "device_type_id": 9999},
        )
        assert response.status_code == 404

    def test_create_device_invalid_manufacturer(self, authenticated_admin_client, test_admin, test_device_type):
        response = authenticated_admin_client.post(
            "/api/devices",
            json={"name": "BadMfg", "device_type_id": test_device_type.id, "manufacturer_id": 9999},
        )
        assert response.status_code == 404

    def test_create_device_invalid_site(self, authenticated_admin_client, test_admin, test_device_type):
        response = authenticated_admin_client.post(
            "/api/devices",
            json={"name": "BadSite", "device_type_id": test_device_type.id, "site_id": 9999},
        )
        assert response.status_code == 404

    def test_create_device_duplicate_serial(
        self, authenticated_admin_client, test_admin, test_device_type, db_session
    ):
        # Create first device with serial number
        device = Device(
            name="First", device_type_id=test_device_type.id, serial_number="DUPE-SN", status="ACTIVE"
        )
        db_session.add(device)
        db_session.commit()

        response = authenticated_admin_client.post(
            "/api/devices",
            json={"name": "Second", "device_type_id": test_device_type.id, "serial_number": "DUPE-SN"},
        )
        assert response.status_code == 409


class TestDeviceGet:
    def test_get_device(self, authenticated_client, test_user, test_device):
        response = authenticated_client.get(f"/api/devices/{test_device.id}")
        assert response.status_code == 200
        data = response.json()
        assert data["id"] == test_device.id
        assert data["name"] == test_device.name

    def test_get_device_not_found(self, authenticated_client, test_user):
        response = authenticated_client.get("/api/devices/9999")
        assert response.status_code == 404

    def test_get_device_with_relations(
        self, authenticated_client, test_user, test_device, test_manufacturer, db_session
    ):
        test_device.manufacturer_id = test_manufacturer.id
        db_session.commit()

        response = authenticated_client.get(f"/api/devices/{test_device.id}")
        assert response.status_code == 200
        data = response.json()
        assert data["device_type"] is not None
        assert data["site"] is not None
        assert data["manufacturer"] is not None
        assert data["manufacturer"]["name"] == test_manufacturer.name


class TestDeviceList:
    def test_list_devices(self, authenticated_client, test_user, test_device):
        response = authenticated_client.get("/api/devices")
        assert response.status_code == 200
        data = response.json()
        assert isinstance(data, list)
        assert len(data) >= 1

    def test_list_devices_filter_by_status(
        self, authenticated_client, test_user, test_device_type, db_session
    ):
        d1 = Device(name="Active1", device_type_id=test_device_type.id, status="ACTIVE")
        d2 = Device(name="Retired1", device_type_id=test_device_type.id, status="RETIRED")
        db_session.add_all([d1, d2])
        db_session.commit()

        response = authenticated_client.get("/api/devices?status=RETIRED")
        assert response.status_code == 200
        data = response.json()
        assert all(d["status"] == "RETIRED" for d in data)

    def test_list_devices_search(self, authenticated_client, test_user, test_device):
        response = authenticated_client.get(f"/api/devices?search={test_device.name}")
        assert response.status_code == 200
        data = response.json()
        assert len(data) >= 1
        assert any(d["name"] == test_device.name for d in data)

    def test_list_devices_schedulable_only(
        self, authenticated_client, test_user, test_device_type, db_session
    ):
        # test_device_type is schedulable, create a non-schedulable type
        non_sched = DeviceType(name="Passive", category="Passive", is_schedulable=False)
        db_session.add(non_sched)
        db_session.commit()
        db_session.refresh(non_sched)

        d_sched = Device(name="SchedDev", device_type_id=test_device_type.id, status="ACTIVE")
        d_nonsched = Device(name="NonSchedDev", device_type_id=non_sched.id, status="ACTIVE")
        db_session.add_all([d_sched, d_nonsched])
        db_session.commit()

        response = authenticated_client.get("/api/devices?schedulable_only=true")
        assert response.status_code == 200
        data = response.json()
        names = [d["name"] for d in data]
        assert "SchedDev" in names
        assert "NonSchedDev" not in names


class TestDeviceUpdate:
    def test_update_device(self, authenticated_admin_client, test_admin, test_device):
        response = authenticated_admin_client.put(
            f"/api/devices/{test_device.id}",
            json={"name": "UpdatedRouter", "status": "IN_MAINTENANCE"},
        )
        assert response.status_code == 200
        data = response.json()
        assert data["name"] == "UpdatedRouter"
        assert data["status"] == "IN_MAINTENANCE"

    def test_update_device_requires_admin(self, authenticated_client, test_user, test_device):
        response = authenticated_client.put(
            f"/api/devices/{test_device.id}",
            json={"name": "Hacked"},
        )
        assert response.status_code == 403

    def test_update_device_not_found(self, authenticated_admin_client, test_admin):
        response = authenticated_admin_client.put(
            "/api/devices/9999",
            json={"name": "Ghost"},
        )
        assert response.status_code == 404

    def test_update_device_invalid_fk(self, authenticated_admin_client, test_admin, test_device):
        response = authenticated_admin_client.put(
            f"/api/devices/{test_device.id}",
            json={"manufacturer_id": 9999},
        )
        assert response.status_code == 404


class TestDeviceDelete:
    def test_delete_device(self, authenticated_admin_client, test_admin, test_device_type, db_session):
        device = Device(name="ToDelete", device_type_id=test_device_type.id, status="ACTIVE")
        db_session.add(device)
        db_session.commit()
        db_session.refresh(device)

        response = authenticated_admin_client.delete(f"/api/devices/{device.id}")
        assert response.status_code == 204

    def test_delete_device_requires_admin(self, authenticated_client, test_user, test_device):
        response = authenticated_client.delete(f"/api/devices/{test_device.id}")
        assert response.status_code == 403

    def test_delete_device_not_found(self, authenticated_admin_client, test_admin):
        response = authenticated_admin_client.delete("/api/devices/9999")
        assert response.status_code == 404


class TestDeviceTags:
    def test_manage_tags(self, authenticated_admin_client, test_admin, test_device, db_session):
        tag1 = Tag(name="tag-a")
        tag2 = Tag(name="tag-b")
        db_session.add_all([tag1, tag2])
        db_session.commit()
        db_session.refresh(tag1)
        db_session.refresh(tag2)

        response = authenticated_admin_client.put(
            f"/api/devices/{test_device.id}/tags",
            json={"tag_ids": [tag1.id, tag2.id]},
        )
        assert response.status_code == 200

        # Verify tags are assigned
        response = authenticated_admin_client.get(f"/api/devices/{test_device.id}")
        data = response.json()
        tag_names = {t["name"] for t in data["tags"]}
        assert "tag-a" in tag_names
        assert "tag-b" in tag_names

    def test_manage_tags_replace(self, authenticated_admin_client, test_admin, test_device, db_session):
        tag1 = Tag(name="old-tag")
        tag2 = Tag(name="new-tag")
        db_session.add_all([tag1, tag2])
        db_session.commit()
        db_session.refresh(tag1)
        db_session.refresh(tag2)

        # Set initial tags
        authenticated_admin_client.put(
            f"/api/devices/{test_device.id}/tags",
            json={"tag_ids": [tag1.id]},
        )

        # Replace with new tags
        authenticated_admin_client.put(
            f"/api/devices/{test_device.id}/tags",
            json={"tag_ids": [tag2.id]},
        )

        response = authenticated_admin_client.get(f"/api/devices/{test_device.id}")
        data = response.json()
        tag_names = [t["name"] for t in data["tags"]]
        assert "new-tag" in tag_names
        assert "old-tag" not in tag_names

    def test_manage_tags_clear(self, authenticated_admin_client, test_admin, test_device, db_session):
        tag = Tag(name="temp-tag")
        db_session.add(tag)
        db_session.commit()
        db_session.refresh(tag)

        authenticated_admin_client.put(
            f"/api/devices/{test_device.id}/tags",
            json={"tag_ids": [tag.id]},
        )

        # Clear all tags
        authenticated_admin_client.put(
            f"/api/devices/{test_device.id}/tags",
            json={"tag_ids": []},
        )

        response = authenticated_admin_client.get(f"/api/devices/{test_device.id}")
        data = response.json()
        assert data["tags"] == []

    def test_manage_tags_invalid_tag(self, authenticated_admin_client, test_admin, test_device):
        response = authenticated_admin_client.put(
            f"/api/devices/{test_device.id}/tags",
            json={"tag_ids": [9999]},
        )
        assert response.status_code == 404

    def test_manage_tags_requires_admin(self, authenticated_client, test_user, test_device):
        response = authenticated_client.put(
            f"/api/devices/{test_device.id}/tags",
            json={"tag_ids": []},
        )
        assert response.status_code == 403


class TestDeviceHistory:
    def test_history_on_create(self, authenticated_admin_client, test_admin, test_device_type):
        # Create device
        response = authenticated_admin_client.post(
            "/api/devices",
            json={"name": "HistoryTest", "device_type_id": test_device_type.id},
        )
        assert response.status_code == 201
        device_id = response.json()["id"]

        # Check history
        response = authenticated_admin_client.get(f"/api/devices/{device_id}/history")
        assert response.status_code == 200
        data = response.json()
        assert len(data) >= 1
        assert data[0]["action"] == "created"

    def test_history_on_update(self, authenticated_admin_client, test_admin, test_device):
        # Update device
        authenticated_admin_client.put(
            f"/api/devices/{test_device.id}",
            json={"name": "HistoryUpdated"},
        )

        # Check history
        response = authenticated_admin_client.get(f"/api/devices/{test_device.id}/history")
        assert response.status_code == 200
        data = response.json()
        update_entries = [e for e in data if e["action"] == "updated"]
        assert len(update_entries) >= 1
        name_entry = next((e for e in update_entries if e["field_name"] == "name"), None)
        assert name_entry is not None
        assert name_entry["new_value"] == "HistoryUpdated"

    def test_history_not_found(self, authenticated_client, test_user):
        response = authenticated_client.get("/api/devices/9999/history")
        assert response.status_code == 404
