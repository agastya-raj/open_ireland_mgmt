import pytest


class TestListDevices:
    def test_list_devices(self, authenticated_client, test_device):
        resp = authenticated_client.get("/api/devices")
        assert resp.status_code == 200
        data = resp.json()
        assert len(data) >= 1
        assert data[0]["name"] == "Router1"
        assert data[0]["device_type"]["name"] == "Router"

    def test_list_devices_unauthenticated(self, client):
        resp = client.get("/api/devices")
        assert resp.status_code == 401

    def test_list_devices_filter_by_type(self, authenticated_client, test_device, test_device_type):
        resp = authenticated_client.get(f"/api/devices?device_type_id={test_device_type.id}")
        assert resp.status_code == 200
        data = resp.json()
        assert len(data) >= 1
        assert all(d["device_type"]["id"] == test_device_type.id for d in data)

    def test_list_devices_schedulable_only(self, authenticated_client, db_session, test_device_type, test_site):
        from backend.models import Device, DeviceType

        # test_device_type is schedulable, create a non-schedulable type + device
        non_sched = DeviceType(name="Patch Panel", category="Passive", is_schedulable=False, has_ports=False)
        db_session.add(non_sched)
        db_session.commit()
        db_session.refresh(non_sched)

        d = Device(name="PatchPanel1", device_type_id=non_sched.id, site_id=test_site.id, status="ACTIVE")
        db_session.add(d)
        # Also add a schedulable device
        d2 = Device(name="SchedulableRouter", device_type_id=test_device_type.id, site_id=test_site.id, status="ACTIVE")
        db_session.add(d2)
        db_session.commit()

        resp = authenticated_client.get("/api/devices?schedulable_only=true")
        assert resp.status_code == 200
        data = resp.json()
        names = [d["name"] for d in data]
        assert "PatchPanel1" not in names
        assert "SchedulableRouter" in names

    def test_list_devices_search(self, authenticated_client, test_device):
        resp = authenticated_client.get("/api/devices?search=Router")
        assert resp.status_code == 200
        data = resp.json()
        assert len(data) >= 1

    def test_list_devices_search_no_match(self, authenticated_client, test_device):
        resp = authenticated_client.get("/api/devices?search=zzzzzzz")
        assert resp.status_code == 200
        assert resp.json() == []


class TestGetDevice:
    def test_get_device(self, authenticated_client, test_device):
        resp = authenticated_client.get(f"/api/devices/{test_device.id}")
        assert resp.status_code == 200
        data = resp.json()
        assert data["name"] == "Router1"
        assert data["device_type"]["name"] == "Router"
        assert data["mgmt_ip"] == "192.168.1.1"

    def test_get_device_not_found(self, authenticated_client):
        resp = authenticated_client.get("/api/devices/9999")
        assert resp.status_code == 404

    def test_get_device_unauthenticated(self, client, test_device):
        resp = client.get(f"/api/devices/{test_device.id}")
        assert resp.status_code == 401
