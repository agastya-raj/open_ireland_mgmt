from backend.models.user import User
from backend.models.booking import Booking


def build_booking_notification(
    user: User,
    bookings: list[Booking],
    collaborators: list[str],
) -> str:
    device_names = set()
    dates = set()
    for b in bookings:
        if not b.is_collaborator:
            device_names.add(b.device.name)
            dates.add(str(b.start_date))

    sorted_dates = sorted(dates)
    parts = [f"**New Booking** by **{user.username}**"]
    parts.append(f"Devices: {', '.join(sorted(device_names))}")
    parts.append(f"Dates: {', '.join(sorted_dates)}")
    if collaborators:
        parts.append(f"Collaborators: {', '.join(collaborators)}")

    conflict_count = sum(1 for b in bookings if b.has_conflict and not b.is_collaborator)
    if conflict_count:
        parts.append(f"⚠️ {conflict_count} conflict(s) detected")

    return "\n".join(parts)


def build_admin_action_notification(
    admin: User,
    booking: Booking,
    action: str,
    discord_id: str | None = None,
) -> str:
    mention = f"<@{discord_id}> " if discord_id else ""
    return (
        f"{mention}**Admin Action** by **{admin.username}**: "
        f"{action} booking #{booking.id} "
        f"({booking.device.name}, {booking.start_date})"
    )
