import pytest
from datetime import date, timedelta


class TestCreateBookings:
    def test_create_single_booking(self, authenticated_client, test_device):
        tomorrow = str(date.today() + timedelta(days=1))
        resp = authenticated_client.post("/api/bookings", json={
            "bookings": [{
                "device_id": test_device.id,
                "dates": [tomorrow],
            }],
            "comment": "Test booking",
        })
        assert resp.status_code == 200
        data = resp.json()
        assert data["count"] == 1
        assert "grouped_booking_id" in data

    def test_create_multi_day_booking(self, authenticated_client, test_device):
        d1 = str(date.today() + timedelta(days=1))
        d2 = str(date.today() + timedelta(days=2))
        d3 = str(date.today() + timedelta(days=3))
        resp = authenticated_client.post("/api/bookings", json={
            "bookings": [{
                "device_id": test_device.id,
                "dates": [d1, d2, d3],
            }],
        })
        assert resp.status_code == 200
        assert resp.json()["count"] == 3

    def test_create_booking_with_collaborator(self, authenticated_client, test_device, db_session):
        from backend.models import User
        from backend.core.security import hash_password

        collab = User(username="collab1", email="collab@example.com", password_hash=hash_password("password123"))
        db_session.add(collab)
        db_session.commit()

        tomorrow = str(date.today() + timedelta(days=1))
        resp = authenticated_client.post("/api/bookings", json={
            "bookings": [{
                "device_id": test_device.id,
                "dates": [tomorrow],
                "collaborators": ["collab1"],
            }],
        })
        assert resp.status_code == 200
        # 1 owner + 1 collaborator = 2
        assert resp.json()["count"] == 2

    def test_create_booking_nonexistent_collaborator(self, authenticated_client, test_device):
        tomorrow = str(date.today() + timedelta(days=1))
        resp = authenticated_client.post("/api/bookings", json={
            "bookings": [{
                "device_id": test_device.id,
                "dates": [tomorrow],
                "collaborators": ["nobody"],
            }],
        })
        assert resp.status_code == 404

    def test_create_booking_nonexistent_device(self, authenticated_client):
        tomorrow = str(date.today() + timedelta(days=1))
        resp = authenticated_client.post("/api/bookings", json={
            "bookings": [{
                "device_id": 9999,
                "dates": [tomorrow],
            }],
        })
        assert resp.status_code == 404

    def test_create_booking_unauthenticated(self, client, test_device):
        tomorrow = str(date.today() + timedelta(days=1))
        resp = client.post("/api/bookings", json={
            "bookings": [{
                "device_id": test_device.id,
                "dates": [tomorrow],
            }],
        })
        assert resp.status_code == 401

    def test_conflict_detection(self, authenticated_client, test_device, db_session):
        from backend.models import User, Booking
        from backend.core.security import hash_password

        # Create another user with a booking on the same device+date
        other = User(username="other", email="other@example.com", password_hash=hash_password("password123"))
        db_session.add(other)
        db_session.commit()
        db_session.refresh(other)

        tomorrow = date.today() + timedelta(days=1)
        existing = Booking(
            device_id=test_device.id,
            user_id=other.id,
            start_date=tomorrow,
            status="PENDING",
        )
        db_session.add(existing)
        db_session.commit()

        resp = authenticated_client.post("/api/bookings", json={
            "bookings": [{
                "device_id": test_device.id,
                "dates": [str(tomorrow)],
            }],
        })
        assert resp.status_code == 200
        data = resp.json()
        assert len(data["conflicts"]) == 1
        assert data["conflicts"][0]["device_name"] == test_device.name


class TestCancelBooking:
    def test_cancel_own_booking(self, authenticated_client, test_booking):
        resp = authenticated_client.put(f"/api/bookings/{test_booking.id}/cancel")
        assert resp.status_code == 200

    def test_cancel_nonexistent_booking(self, authenticated_client):
        resp = authenticated_client.put("/api/bookings/9999/cancel")
        assert resp.status_code == 404

    def test_cancel_other_users_booking(self, authenticated_client, db_session, test_device):
        from backend.models import User, Booking
        from backend.core.security import hash_password

        other = User(username="other2", email="other2@example.com", password_hash=hash_password("password123"))
        db_session.add(other)
        db_session.commit()
        db_session.refresh(other)

        booking = Booking(
            device_id=test_device.id,
            user_id=other.id,
            start_date=date.today() + timedelta(days=1),
            status="PENDING",
        )
        db_session.add(booking)
        db_session.commit()
        db_session.refresh(booking)

        resp = authenticated_client.put(f"/api/bookings/{booking.id}/cancel")
        assert resp.status_code == 403

    def test_owner_cancel_cascades_to_collaborators(self, authenticated_client, test_device, db_session, test_user):
        from backend.models import User, Booking
        from backend.core.security import hash_password
        import uuid

        collab = User(username="collabcancel", email="cc@example.com", password_hash=hash_password("password123"))
        db_session.add(collab)
        db_session.commit()
        db_session.refresh(collab)

        gid = str(uuid.uuid4())
        tomorrow = date.today() + timedelta(days=1)

        owner_b = Booking(
            device_id=test_device.id, user_id=test_user.id, start_date=tomorrow,
            status="PENDING", grouped_booking_id=gid, is_collaborator=False,
        )
        collab_b = Booking(
            device_id=test_device.id, user_id=collab.id, start_date=tomorrow,
            status="PENDING", grouped_booking_id=gid, is_collaborator=True,
        )
        db_session.add_all([owner_b, collab_b])
        db_session.commit()
        db_session.refresh(owner_b)
        db_session.refresh(collab_b)

        resp = authenticated_client.put(f"/api/bookings/{owner_b.id}/cancel")
        assert resp.status_code == 200

        db_session.refresh(collab_b)
        assert collab_b.status == "CANCELLED"


class TestCancelGroup:
    def test_cancel_group(self, authenticated_client, test_device, db_session, test_user):
        from backend.models import Booking
        import uuid

        gid = str(uuid.uuid4())
        d1 = date.today() + timedelta(days=1)
        d2 = date.today() + timedelta(days=2)

        b1 = Booking(device_id=test_device.id, user_id=test_user.id, start_date=d1, status="PENDING", grouped_booking_id=gid)
        b2 = Booking(device_id=test_device.id, user_id=test_user.id, start_date=d2, status="PENDING", grouped_booking_id=gid)
        db_session.add_all([b1, b2])
        db_session.commit()

        resp = authenticated_client.put(f"/api/bookings/group/{gid}/cancel")
        assert resp.status_code == 200
        data = resp.json()
        assert "2" in data["message"]

    def test_cancel_group_not_found(self, authenticated_client):
        resp = authenticated_client.put("/api/bookings/group/nonexistent-id/cancel")
        assert resp.status_code == 404


class TestWeekBookings:
    def test_get_week_bookings(self, authenticated_client, test_device, test_booking):
        tomorrow = date.today() + timedelta(days=1)
        monday = tomorrow - timedelta(days=tomorrow.weekday())
        resp = authenticated_client.get(f"/api/bookings/week?week_start={monday}")
        assert resp.status_code == 200
        data = resp.json()
        assert "devices" in data
        assert "slots" in data
        assert "week_start" in data

    def test_get_week_bookings_default(self, authenticated_client, test_device):
        resp = authenticated_client.get("/api/bookings/week")
        assert resp.status_code == 200
        data = resp.json()
        assert "devices" in data

    def test_get_week_bookings_unauthenticated(self, client):
        resp = client.get("/api/bookings/week")
        assert resp.status_code == 401


class TestGetRangeBookings:
    def test_get_range_bookings(self, authenticated_client, test_device, test_booking):
        start = str(date.today())
        end = str(date.today() + timedelta(days=13))
        resp = authenticated_client.get(f"/api/bookings/range?start_date={start}&end_date={end}")
        assert resp.status_code == 200
        data = resp.json()
        assert "devices" in data
        assert "slots" in data
        assert data["week_start"] == start
        assert data["week_end"] == end

    def test_get_range_bookings_end_before_start(self, authenticated_client):
        start = str(date.today() + timedelta(days=7))
        end = str(date.today())
        resp = authenticated_client.get(f"/api/bookings/range?start_date={start}&end_date={end}")
        assert resp.status_code == 400

    def test_get_range_bookings_too_large(self, authenticated_client):
        start = str(date.today())
        end = str(date.today() + timedelta(days=91))
        resp = authenticated_client.get(f"/api/bookings/range?start_date={start}&end_date={end}")
        assert resp.status_code == 400


class TestMyBookings:
    def test_get_my_bookings(self, authenticated_client, test_booking):
        resp = authenticated_client.get("/api/bookings/my")
        assert resp.status_code == 200
        data = resp.json()
        assert len(data) >= 1
        assert data[0]["user"]["username"] == "testuser"

    def test_get_my_bookings_empty(self, authenticated_client):
        resp = authenticated_client.get("/api/bookings/my")
        assert resp.status_code == 200
        assert resp.json() == []

    def test_get_my_bookings_unauthenticated(self, client):
        resp = client.get("/api/bookings/my")
        assert resp.status_code == 401


class TestFavorites:
    def test_create_favorite(self, authenticated_client, test_device):
        resp = authenticated_client.post("/api/bookings/favorites", json={
            "name": "My Test Setup",
            "device_ids": [test_device.id],
        })
        assert resp.status_code == 201
        data = resp.json()
        assert data["name"] == "My Test Setup"
        assert data["device_ids"] == [test_device.id]
        assert len(data["devices"]) == 1
        assert data["devices"][0]["name"] == test_device.name

    def test_list_favorites(self, authenticated_client, test_device):
        authenticated_client.post("/api/bookings/favorites", json={
            "name": "Setup A",
            "device_ids": [test_device.id],
        })
        authenticated_client.post("/api/bookings/favorites", json={
            "name": "Setup B",
            "device_ids": [test_device.id],
        })
        resp = authenticated_client.get("/api/bookings/favorites")
        assert resp.status_code == 200
        data = resp.json()
        assert len(data) == 2
        # Ordered by created_at desc, so newest first
        assert data[0]["name"] == "Setup B"

    def test_delete_favorite(self, authenticated_client, test_device):
        resp = authenticated_client.post("/api/bookings/favorites", json={
            "name": "To Delete",
            "device_ids": [test_device.id],
        })
        fav_id = resp.json()["id"]

        resp = authenticated_client.delete(f"/api/bookings/favorites/{fav_id}")
        assert resp.status_code == 200

        resp = authenticated_client.get("/api/bookings/favorites")
        assert len(resp.json()) == 0

    def test_create_favorite_invalid_device(self, authenticated_client):
        resp = authenticated_client.post("/api/bookings/favorites", json={
            "name": "Bad Setup",
            "device_ids": [9999],
        })
        assert resp.status_code == 404

    def test_delete_other_users_favorite(self, authenticated_client, test_device, db_session):
        from backend.models import User
        from backend.models.booking_favorite import BookingFavorite
        from backend.core.security import hash_password

        other = User(username="other_fav", email="ofav@example.com", password_hash=hash_password("password123"))
        db_session.add(other)
        db_session.commit()
        db_session.refresh(other)

        fav = BookingFavorite(user_id=other.id, name="Other's Setup", device_ids=[test_device.id])
        db_session.add(fav)
        db_session.commit()
        db_session.refresh(fav)

        resp = authenticated_client.delete(f"/api/bookings/favorites/{fav.id}")
        assert resp.status_code == 403

    def test_favorites_unauthenticated(self, client):
        resp = client.get("/api/bookings/favorites")
        assert resp.status_code == 401

    def test_favorite_from_booking(self, authenticated_client, test_device):
        """Save a favorite from device IDs used in a booking, then retrieve it."""
        from datetime import date, timedelta

        tomorrow = str(date.today() + timedelta(days=1))
        authenticated_client.post("/api/bookings", json={
            "bookings": [{"device_id": test_device.id, "dates": [tomorrow]}],
        })

        # Save the device as a favorite
        resp = authenticated_client.post("/api/bookings/favorites", json={
            "name": "From Booking",
            "device_ids": [test_device.id],
        })
        assert resp.status_code == 201

        # Verify it shows device info
        favs = authenticated_client.get("/api/bookings/favorites").json()
        assert len(favs) == 1
        assert favs[0]["devices"][0]["id"] == test_device.id
