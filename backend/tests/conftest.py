import os

# Force test settings before any app imports
os.environ["DATABASE_URL"] = "sqlite:///:memory:"
os.environ["SECRET_KEY"] = "test-secret-key"
os.environ["ADMIN_SECRET"] = "test-admin-secret"

import pytest
from fastapi.testclient import TestClient
from sqlalchemy import create_engine
from sqlalchemy.orm import sessionmaker
from sqlalchemy.pool import StaticPool
from datetime import date, timedelta

from backend.core.database import Base
from backend.core.dependencies import get_db
from backend.core.security import hash_password
from backend.main import app
from backend.models import User, Device, DeviceType, Manufacturer, Site, Tag, Booking


TEST_DATABASE_URL = "sqlite:///:memory:"

engine = create_engine(
    TEST_DATABASE_URL,
    connect_args={"check_same_thread": False},
    poolclass=StaticPool,
)

TestingSessionLocal = sessionmaker(autocommit=False, autoflush=False, bind=engine)


@pytest.fixture(scope="function")
def db_session():
    Base.metadata.create_all(bind=engine)
    db = TestingSessionLocal()
    try:
        yield db
    finally:
        db.close()
        Base.metadata.drop_all(bind=engine)


@pytest.fixture(scope="function")
def client(db_session):
    def override_get_db():
        try:
            yield db_session
        finally:
            pass

    app.dependency_overrides[get_db] = override_get_db
    test_client = TestClient(app)
    yield test_client
    app.dependency_overrides.clear()


@pytest.fixture
def test_user(db_session):
    user = User(
        username="testuser",
        email="test@example.com",
        password_hash=hash_password("testpassword123"),
        is_admin=False,
        discord_id="123456789",
    )
    db_session.add(user)
    db_session.commit()
    db_session.refresh(user)
    return user


@pytest.fixture
def test_admin(db_session):
    admin = User(
        username="testadmin",
        email="admin@example.com",
        password_hash=hash_password("adminpassword123"),
        is_admin=True,
        discord_id="987654321",
    )
    db_session.add(admin)
    db_session.commit()
    db_session.refresh(admin)
    return admin


@pytest.fixture
def test_device_type(db_session):
    dt = DeviceType(
        name="Router",
        category="Network",
        is_schedulable=True,
        has_ports=True,
    )
    db_session.add(dt)
    db_session.commit()
    db_session.refresh(dt)
    return dt


@pytest.fixture
def test_manufacturer(db_session):
    mfg = Manufacturer(name="Cisco", website="https://cisco.com")
    db_session.add(mfg)
    db_session.commit()
    db_session.refresh(mfg)
    return mfg


@pytest.fixture
def test_site(db_session):
    site = Site(name="TCD Dunlop Oriel House", address="Trinity College Dublin")
    db_session.add(site)
    db_session.commit()
    db_session.refresh(site)
    return site


@pytest.fixture
def test_device(db_session, test_device_type, test_site):
    device = Device(
        name="Router1",
        device_type_id=test_device_type.id,
        site_id=test_site.id,
        status="ACTIVE",
        polatis_name="router_1",
        mgmt_ip="192.168.1.1",
    )
    db_session.add(device)
    db_session.commit()
    db_session.refresh(device)
    return device


@pytest.fixture
def test_booking(db_session, test_user, test_device):
    booking = Booking(
        device_id=test_device.id,
        user_id=test_user.id,
        start_date=date.today() + timedelta(days=1),
        status="PENDING",
        comment="Test booking",
    )
    db_session.add(booking)
    db_session.commit()
    db_session.refresh(booking)
    return booking


@pytest.fixture
def authenticated_client(client, test_user):
    response = client.post(
        "/api/auth/login",
        json={"username": test_user.username, "password": "testpassword123"},
    )
    assert response.status_code == 200
    return client


@pytest.fixture
def authenticated_admin_client(client, test_admin):
    response = client.post(
        "/api/auth/login",
        json={"username": test_admin.username, "password": "adminpassword123"},
    )
    assert response.status_code == 200
    return client
