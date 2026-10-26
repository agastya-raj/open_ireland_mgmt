import uuid
from datetime import date, timedelta

import pytest

from backend.models.booking import Booking
from backend.models.device import Device
from backend.models.user import User
from backend.core.security import hash_password


@pytest.fixture
def pending_booking(db_session, test_user, test_device):
    booking = Booking(
        device_id=test_device.id,
        user_id=test_user.id,
        start_date=date.today() + timedelta(days=2),
        status="PENDING",
        comment="Pending test booking",
    )
    db_session.add(booking)
    db_session.commit()
    db_session.refresh(booking)
    return booking


@pytest.fixture
def grouped_bookings(db_session, test_user, test_device, test_device_type, test_site):
    group_id = str(uuid.uuid4())
    device2 = Device(
        name="GroupDevice2",
        device_type_id=test_device_type.id,
        site_id=test_site.id,
        status="ACTIVE",
    )
    db_session.add(device2)
    db_session.commit()
    db_session.refresh(device2)

    b1 = Booking(
        device_id=test_device.id,
        user_id=test_user.id,
        start_date=date.today() + timedelta(days=3),
        status="PENDING",
        grouped_booking_id=group_id,
    )
    b2 = Booking(
        device_id=device2.id,
        user_id=test_user.id,
        start_date=date.today() + timedelta(days=3),
        status="PENDING",
        grouped_booking_id=group_id,
    )
    db_session.add_all([b1, b2])
    db_session.commit()
    db_session.refresh(b1)
    db_session.refresh(b2)
    return group_id, [b1, b2]


class TestDashboard:
    def test_get_dashboard(self, authenticated_admin_client, test_admin, test_device, test_user, db_session):
        # Create some bookings
        b1 = Booking(
            device_id=test_device.id,
            user_id=test_user.id,
            start_date=date.today(),
            status="PENDING",
        )
        b2 = Booking(
            device_id=test_device.id,
            user_id=test_user.id,
            start_date=date.today() + timedelta(days=1),
            status="CONFIRMED",
        )
        db_session.add_all([b1, b2])
        db_session.commit()

        response = authenticated_admin_client.get("/api/admin/dashboard")
        assert response.status_code == 200
        data = response.json()
        assert "total_devices" in data
        assert "pending_bookings" in data
        assert "active_bookings" in data
        assert "total_users" in data
        assert data["total_devices"] >= 1
        assert data["pending_bookings"] >= 1
        assert data["active_bookings"] >= 1
        assert data["total_users"] >= 2  # test_user + test_admin

    def test_dashboard_requires_admin(self, authenticated_client, test_user):
        response = authenticated_client.get("/api/admin/dashboard")
        assert response.status_code == 403

    def test_dashboard_requires_auth(self, client):
        response = client.get("/api/admin/dashboard")
        assert response.status_code == 401


class TestBookingApproval:
    def test_approve_booking(self, authenticated_admin_client, test_admin, pending_booking):
        response = authenticated_admin_client.put(
            f"/api/admin/bookings/{pending_booking.id}/approve"
        )
        assert response.status_code == 200
        data = response.json()
        assert data["status"] == "CONFIRMED"
        assert data["booking_id"] == pending_booking.id

    def test_reject_booking(self, authenticated_admin_client, test_admin, pending_booking):
        response = authenticated_admin_client.put(
            f"/api/admin/bookings/{pending_booking.id}/reject"
        )
        assert response.status_code == 200
        data = response.json()
        assert data["status"] == "REJECTED"

    def test_approve_non_pending_booking(
        self, authenticated_admin_client, test_admin, pending_booking, db_session
    ):
        pending_booking.status = "CONFIRMED"
        db_session.commit()

        response = authenticated_admin_client.put(
            f"/api/admin/bookings/{pending_booking.id}/approve"
        )
        assert response.status_code == 400

    def test_reject_non_pending_booking(
        self, authenticated_admin_client, test_admin, pending_booking, db_session
    ):
        pending_booking.status = "CONFIRMED"
        db_session.commit()

        response = authenticated_admin_client.put(
            f"/api/admin/bookings/{pending_booking.id}/reject"
        )
        assert response.status_code == 400

    def test_approve_nonexistent_booking(self, authenticated_admin_client, test_admin):
        response = authenticated_admin_client.put("/api/admin/bookings/9999/approve")
        assert response.status_code == 404

    def test_reject_nonexistent_booking(self, authenticated_admin_client, test_admin):
        response = authenticated_admin_client.put("/api/admin/bookings/9999/reject")
        assert response.status_code == 404

    def test_approve_requires_admin(self, authenticated_client, test_user, pending_booking):
        response = authenticated_client.put(
            f"/api/admin/bookings/{pending_booking.id}/approve"
        )
        assert response.status_code == 403


class TestGroupApproval:
    def test_approve_group(self, authenticated_admin_client, test_admin, grouped_bookings):
        group_id, bookings = grouped_bookings
        response = authenticated_admin_client.put(
            f"/api/admin/bookings/group/{group_id}/approve"
        )
        assert response.status_code == 200
        data = response.json()
        assert data["count"] == 2

    def test_reject_group(self, authenticated_admin_client, test_admin, grouped_bookings):
        group_id, bookings = grouped_bookings
        response = authenticated_admin_client.put(
            f"/api/admin/bookings/group/{group_id}/reject"
        )
        assert response.status_code == 200
        data = response.json()
        assert data["count"] == 2

    def test_approve_nonexistent_group(self, authenticated_admin_client, test_admin):
        response = authenticated_admin_client.put(
            "/api/admin/bookings/group/nonexistent-group/approve"
        )
        assert response.status_code == 404

    def test_reject_nonexistent_group(self, authenticated_admin_client, test_admin):
        response = authenticated_admin_client.put(
            "/api/admin/bookings/group/nonexistent-group/reject"
        )
        assert response.status_code == 404


class TestPendingBookings:
    def test_list_pending(self, authenticated_admin_client, test_admin, pending_booking):
        response = authenticated_admin_client.get("/api/admin/bookings/pending")
        assert response.status_code == 200
        data = response.json()
        assert "items" in data
        assert "total" in data
        assert data["total"] >= 1

    def test_list_pending_pagination(
        self, authenticated_admin_client, test_admin, test_user, test_device, db_session
    ):
        for i in range(5):
            b = Booking(
                device_id=test_device.id,
                user_id=test_user.id,
                start_date=date.today() + timedelta(days=i + 10),
                status="PENDING",
            )
            db_session.add(b)
        db_session.commit()

        response = authenticated_admin_client.get("/api/admin/bookings/pending?limit=2&offset=0")
        assert response.status_code == 200
        data = response.json()
        assert len(data["items"]) == 2
        assert data["total"] >= 5

    def test_list_pending_requires_admin(self, authenticated_client, test_user):
        response = authenticated_client.get("/api/admin/bookings/pending")
        assert response.status_code == 403


class TestUserManagement:
    def test_list_users(self, authenticated_admin_client, test_admin, test_user):
        response = authenticated_admin_client.get("/api/admin/users")
        assert response.status_code == 200
        data = response.json()
        assert data["total"] >= 2

    def test_list_users_search(self, authenticated_admin_client, test_admin, test_user):
        response = authenticated_admin_client.get(f"/api/admin/users?search={test_user.username}")
        assert response.status_code == 200
        data = response.json()
        assert data["total"] >= 1

    def test_list_users_requires_admin(self, authenticated_client, test_user):
        response = authenticated_client.get("/api/admin/users")
        assert response.status_code == 403

    def test_toggle_admin(self, authenticated_admin_client, test_admin, test_user):
        # Make user admin
        response = authenticated_admin_client.put(
            f"/api/admin/users/{test_user.id}/admin",
            json={"is_admin": True},
        )
        assert response.status_code == 200
        data = response.json()
        assert data["is_admin"] is True

        # Remove admin
        response = authenticated_admin_client.put(
            f"/api/admin/users/{test_user.id}/admin",
            json={"is_admin": False},
        )
        assert response.status_code == 200
        data = response.json()
        assert data["is_admin"] is False

    def test_toggle_admin_not_found(self, authenticated_admin_client, test_admin):
        response = authenticated_admin_client.put(
            "/api/admin/users/9999/admin",
            json={"is_admin": True},
        )
        assert response.status_code == 404

    def test_toggle_admin_requires_admin(self, authenticated_client, test_user):
        response = authenticated_client.put(
            f"/api/admin/users/{test_user.id}/admin",
            json={"is_admin": True},
        )
        assert response.status_code == 403
