import pytest
from datetime import date


class TestAccessCheck:
    def test_access_open_no_bookings(self, client, test_device):
        """Device with no bookings today should be open access."""
        resp = client.get(f"/api/access/check?devices={test_device.polatis_name}&user=anyone")
        assert resp.status_code == 200
        data = resp.json()
        assert test_device.polatis_name in data["allowed"]
        assert len(data["denied"]) == 0

    def test_access_confirmed_booking_owner(self, client, test_device, test_user, db_session):
        """Device with confirmed booking for requesting user should be allowed."""
        from backend.models import Booking

        booking = Booking(
            device_id=test_device.id,
            user_id=test_user.id,
            start_date=date.today(),
            status="CONFIRMED",
        )
        db_session.add(booking)
        db_session.commit()

        resp = client.get(f"/api/access/check?devices={test_device.polatis_name}&user={test_user.username}")
        assert resp.status_code == 200
        data = resp.json()
        assert test_device.polatis_name in data["allowed"]

    def test_access_denied_booked_by_other(self, client, test_device, db_session):
        """Device booked by another user should be denied."""
        from backend.models import User, Booking
        from backend.core.security import hash_password

        other = User(username="booker", email="booker@example.com", password_hash=hash_password("password123"))
        db_session.add(other)
        db_session.commit()
        db_session.refresh(other)

        booking = Booking(
            device_id=test_device.id,
            user_id=other.id,
            start_date=date.today(),
            status="CONFIRMED",
        )
        db_session.add(booking)
        db_session.commit()

        resp = client.get(f"/api/access/check?devices={test_device.polatis_name}&user=stranger")
        assert resp.status_code == 200
        data = resp.json()
        assert len(data["denied"]) == 1
        assert data["denied"][0]["device"] == test_device.polatis_name
        assert "booker" in data["denied"][0]["booked_by"]

    def test_access_collaborator_allowed(self, client, test_device, test_user, db_session):
        """Collaborator with confirmed booking should be allowed."""
        from backend.models import User, Booking
        from backend.core.security import hash_password

        owner = User(username="owner", email="owner@example.com", password_hash=hash_password("password123"))
        db_session.add(owner)
        db_session.commit()
        db_session.refresh(owner)

        # Owner booking
        owner_b = Booking(
            device_id=test_device.id, user_id=owner.id, start_date=date.today(),
            status="CONFIRMED", is_collaborator=False,
        )
        # Collaborator booking for test_user
        collab_b = Booking(
            device_id=test_device.id, user_id=test_user.id, start_date=date.today(),
            status="CONFIRMED", is_collaborator=True,
        )
        db_session.add_all([owner_b, collab_b])
        db_session.commit()

        resp = client.get(f"/api/access/check?devices={test_device.polatis_name}&user={test_user.username}")
        assert resp.status_code == 200
        data = resp.json()
        assert test_device.polatis_name in data["allowed"]

    def test_access_unknown_device(self, client):
        """Unknown device should be denied."""
        resp = client.get("/api/access/check?devices=nonexistent_device&user=anyone")
        assert resp.status_code == 200
        data = resp.json()
        assert len(data["denied"]) == 1
        assert data["denied"][0]["device"] == "nonexistent_device"

    def test_access_multiple_devices(self, client, test_device, db_session):
        """Check multiple devices at once."""
        from backend.models import Device, DeviceType, Site

        dt = db_session.query(DeviceType).first()
        site = db_session.query(Site).first()
        d2 = Device(name="Switch1", device_type_id=dt.id, site_id=site.id, status="ACTIVE", polatis_name="switch_1")
        db_session.add(d2)
        db_session.commit()

        resp = client.get(f"/api/access/check?devices={test_device.polatis_name},switch_1&user=anyone")
        assert resp.status_code == 200
        data = resp.json()
        # Both should be allowed (no bookings)
        assert len(data["allowed"]) == 2

    def test_access_no_auth_required(self, client, test_device):
        """Access endpoint should work without authentication."""
        resp = client.get(f"/api/access/check?devices={test_device.polatis_name}&user=testuser")
        assert resp.status_code == 200

    def test_access_pending_booking_not_counted(self, client, test_device, test_user, db_session):
        """PENDING bookings should NOT grant/deny access — only CONFIRMED."""
        from backend.models import Booking

        booking = Booking(
            device_id=test_device.id,
            user_id=test_user.id,
            start_date=date.today(),
            status="PENDING",
        )
        db_session.add(booking)
        db_session.commit()

        # No confirmed bookings, so should be open access
        resp = client.get(f"/api/access/check?devices={test_device.polatis_name}&user=stranger")
        assert resp.status_code == 200
        data = resp.json()
        assert test_device.polatis_name in data["allowed"]
