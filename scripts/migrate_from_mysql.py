"""
Migrate data from provdb_dev (MySQL) to the new SQLite database.

Usage:
    python scripts/migrate_from_mysql.py

Requires: pymysql
"""
import sys
import os

# Add project root to path
sys.path.insert(0, os.path.dirname(os.path.dirname(os.path.abspath(__file__))))

from datetime import datetime, timezone
from sqlalchemy import create_engine, text
from sqlalchemy.orm import sessionmaker

from backend.core.database import Base, engine as sqlite_engine, SessionLocal
from backend.models.user import User
from backend.models.device_type import DeviceType
from backend.models.manufacturer import Manufacturer
from backend.models.site import Site
from backend.models.tag import Tag
from backend.models.device import Device, DeviceTag
from backend.models.device_history import DeviceHistory

MYSQL_URL = "mysql+pymysql://openireland:ChangeMe_Dev123!@10.10.10.4:3306/provdb_dev"


def migrate():
    # Connect to MySQL
    mysql_engine = create_engine(MYSQL_URL)
    MySQLSession = sessionmaker(bind=mysql_engine)
    mysql_db = MySQLSession()

    # Ensure SQLite tables exist
    Base.metadata.create_all(bind=sqlite_engine)
    sqlite_db = SessionLocal()

    try:
        # 1. Migrate device_types
        print("Migrating device_types...")
        rows = mysql_db.execute(text("SELECT * FROM device_types")).mappings().all()
        for r in rows:
            dt = DeviceType(
                id=r["id"],
                name=r["name"],
                category=r["category"],
                description=r.get("description"),
                is_schedulable=bool(r.get("is_schedulable", False)),
                has_ports=bool(r.get("has_ports", False)),
                created_at=r.get("created_at") or datetime.now(timezone.utc),
                updated_at=r.get("updated_at") or datetime.now(timezone.utc),
            )
            sqlite_db.merge(dt)
        sqlite_db.commit()
        print(f"  -> {len(rows)} device types")

        # 2. Migrate manufacturers
        print("Migrating manufacturers...")
        rows = mysql_db.execute(text("SELECT * FROM manufacturers")).mappings().all()
        for r in rows:
            m = Manufacturer(
                id=r["id"],
                name=r["name"],
                website=r.get("website"),
                notes=r.get("notes"),
                created_at=r.get("created_at") or datetime.now(timezone.utc),
                updated_at=r.get("updated_at") or datetime.now(timezone.utc),
            )
            sqlite_db.merge(m)
        sqlite_db.commit()
        print(f"  -> {len(rows)} manufacturers")

        # 3. Migrate sites
        print("Migrating sites...")
        rows = mysql_db.execute(text("SELECT * FROM sites")).mappings().all()
        for r in rows:
            s = Site(
                id=r["id"],
                name=r["name"],
                address=r.get("address"),
                notes=r.get("notes"),
                created_at=r.get("created_at") or datetime.now(timezone.utc),
                updated_at=r.get("updated_at") or datetime.now(timezone.utc),
            )
            sqlite_db.merge(s)
        sqlite_db.commit()
        print(f"  -> {len(rows)} sites")

        # 4. Migrate tags
        print("Migrating tags...")
        rows = mysql_db.execute(text("SELECT * FROM tags")).mappings().all()
        for r in rows:
            t = Tag(
                id=r["id"],
                name=r["name"],
                description=r.get("description"),
                color=r.get("color"),
                created_at=r.get("created_at") or datetime.now(timezone.utc),
            )
            sqlite_db.merge(t)
        sqlite_db.commit()
        print(f"  -> {len(rows)} tags")

        # 5. Migrate devices (from the unified inventory 'devices' table)
        print("Migrating devices...")
        rows = mysql_db.execute(text("SELECT * FROM devices")).mappings().all()
        for r in rows:
            status = (r.get("status") or "active").upper()
            if status == "AVAILABLE":
                status = "ACTIVE"
            d = Device(
                id=r["id"],
                oi_id=r.get("oi_id"),
                name=r["name"],
                device_type_id=r["device_type_id"],
                manufacturer_id=r.get("manufacturer_id"),
                model=r.get("model"),
                serial_number=r.get("serial_number"),
                status=status,
                site_id=r.get("site_id"),
                rack=r.get("rack"),
                u_position=r.get("u_position"),
                hostname=r.get("hostname"),
                mgmt_ip=r.get("mgmt_ip"),
                polatis_name=r.get("polatis_name"),
                polatis_port_range=r.get("polatis_port_range"),
                owner_group=r.get("owner_group"),
                notes=r.get("notes"),
                created_at=r.get("created_at") or datetime.now(timezone.utc),
                updated_at=r.get("updated_at") or datetime.now(timezone.utc),
                created_by_id=r.get("created_by_id"),
                updated_by_id=r.get("updated_by_id"),
            )
            sqlite_db.merge(d)
        sqlite_db.commit()
        print(f"  -> {len(rows)} devices")

        # 6. Migrate device tags
        print("Migrating device tags...")
        tag_table = "inventory_device_tags"
        try:
            rows = mysql_db.execute(text(f"SELECT * FROM {tag_table}")).mappings().all()
        except Exception:
            tag_table = "device_tags"
            rows = mysql_db.execute(text(f"SELECT * FROM {tag_table}")).mappings().all()
        for r in rows:
            dt = DeviceTag(
                device_id=r["device_id"],
                tag_id=r["tag_id"],
                created_at=r.get("created_at") or datetime.now(timezone.utc),
            )
            sqlite_db.merge(dt)
        sqlite_db.commit()
        print(f"  -> {len(rows)} device tags")

        # 7. Migrate device history
        print("Migrating device history...")
        rows = mysql_db.execute(text("SELECT * FROM device_history")).mappings().all()
        for r in rows:
            h = DeviceHistory(
                id=r["id"],
                device_id=r["device_id"],
                action=r["action"],
                field_name=r.get("field_name"),
                old_value=r.get("old_value"),
                new_value=r.get("new_value"),
                changed_by_id=r.get("changed_by_id"),
                notes=r.get("notes"),
                extra=r.get("extra"),
                created_at=r.get("created_at") or datetime.now(timezone.utc),
            )
            sqlite_db.merge(h)
        sqlite_db.commit()
        print(f"  -> {len(rows)} history entries")

        # Summary
        print("\nMigration complete!")
        print(f"  Device types: {sqlite_db.query(DeviceType).count()}")
        print(f"  Manufacturers: {sqlite_db.query(Manufacturer).count()}")
        print(f"  Sites: {sqlite_db.query(Site).count()}")
        print(f"  Tags: {sqlite_db.query(Tag).count()}")
        print(f"  Devices: {sqlite_db.query(Device).count()}")
        print(f"  Device tags: {sqlite_db.query(DeviceTag).count()}")
        print(f"  History entries: {sqlite_db.query(DeviceHistory).count()}")

    except Exception as e:
        sqlite_db.rollback()
        print(f"Error: {e}")
        raise
    finally:
        mysql_db.close()
        sqlite_db.close()


if __name__ == "__main__":
    migrate()
