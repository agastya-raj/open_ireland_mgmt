# CLAUDE.md

This file provides guidance to Claude Code (claude.ai/code) when working with code in this repository.

## Project Overview

Open Ireland Lab Scheduler & Inventory Management — a lab booking and inventory system for the Open Ireland Testbed at Trinity College Dublin. Single FastAPI backend + single React SPA frontend. SQLite database (swappable to PostgreSQL/MySQL via `DATABASE_URL`).

## Services & Ports

| Service | Container Port | Host Port | URL |
|---------|---------------|-----------|-----|
| Backend (FastAPI) | 8000 | 25010 | http://localhost:25010 |
| Frontend (Vite/React) | 3000 | 25011 | http://localhost:25011 |

### Local Development

| Service | Port | URL |
|---------|------|-----|
| Backend | 8000 | http://localhost:8000 |
| Frontend (Vite dev) | 5173 | http://localhost:5173 |

## Commands

### Docker

```bash
docker compose up                    # Start all services
docker compose up -d                 # Background mode
docker compose up backend            # Backend only
docker compose logs -f backend       # Tail specific service logs
```

### Backend

```bash
# Start dev server
python -m uvicorn backend.main:app --reload --port 8000

# Run all tests (uses in-memory SQLite, safe to run)
pytest -v

# Single test file
pytest backend/tests/test_bookings.py -v

# Single test
pytest backend/tests/test_bookings.py::TestBookingCRUD::test_create_booking -v
```

### Frontend

```bash
cd frontend && npm run dev           # Vite dev server (:5173)
cd frontend && npm run build         # Production build
cd frontend && npm run typecheck     # TypeScript check
```

### E2E Tests (Playwright)

```bash
# Requires backend on :8000 and frontend on :5173
cd frontend && npx playwright test e2e/full_workflow.spec.ts --reporter=list
```

## Architecture

```
backend/
├── main.py                  # FastAPI app factory, middleware, router includes, /health
├── config.py                # pydantic-settings: DATABASE_URL, SECRET_KEY, CORS, webhooks
├── Dockerfile
├── requirements.txt
├── core/
│   ├── database.py          # SQLAlchemy 2.0 engine, DeclarativeBase, SessionLocal
│   ├── dependencies.py      # get_db, get_current_user, require_admin
│   ├── security.py          # bcrypt password hashing (passlib)
│   ├── discord.py           # Webhook helpers
│   └── exceptions.py        # AppError, global error handlers
├── models/
│   ├── user.py              # User
│   ├── device.py            # Device + DeviceTag junction
│   ├── device_type.py       # DeviceType (is_schedulable, has_ports)
│   ├── manufacturer.py      # Manufacturer
│   ├── site.py              # Site
│   ├── tag.py               # Tag
│   ├── device_history.py    # DeviceHistory (audit trail)
│   ├── device_attachment.py # DeviceAttachment
│   └── booking.py           # Booking (device+date+user, grouped_booking_id)
├── schemas/                 # Pydantic v2 request/response schemas
├── services/                # Business logic layer
│   ├── auth_service.py
│   ├── booking_service.py
│   ├── device_service.py
│   ├── admin_service.py
│   └── notification_service.py
├── routers/                 # API route handlers
│   ├── auth.py              # /api/auth/*
│   ├── devices.py           # /api/devices/*
│   ├── device_types.py      # /api/device-types/*
│   ├── manufacturers.py     # /api/manufacturers/*
│   ├── sites.py             # /api/sites/*
│   ├── tags.py              # /api/tags/*
│   ├── bookings.py          # /api/bookings/*
│   ├── admin.py             # /api/admin/*
│   └── access.py            # /api/access/* (tcdona3 device access check)
├── migrations/              # Alembic
└── tests/                   # pytest suite (in-memory SQLite)

frontend/
├── src/
│   ├── app.tsx              # QueryClientProvider + RouterProvider
│   ├── routes/              # Route definitions, auth/admin guards, layouts
│   ├── pages/               # Page components (login, scheduler, inventory/*, admin/*)
│   ├── features/            # Feature modules (scheduler, inventory, admin)
│   ├── components/          # Shared UI components
│   ├── api/                 # Centralized fetch client + endpoint modules
│   ├── stores/              # Zustand stores (auth, scheduler, theme, booking selection)
│   ├── styles/              # Tailwind + glassmorphism CSS
│   ├── types/               # TypeScript types
│   └── utils/               # Utility functions
├── e2e/                     # Playwright E2E tests
├── vite.config.ts
├── tailwind.config.ts
└── Dockerfile
```

## Database

- **Default:** SQLite via `DATABASE_URL` (swappable to PostgreSQL/MySQL)
- **Tests:** In-memory SQLite (automatic, see `conftest.py`)
- **ORM:** SQLAlchemy 2.0 declarative base
- **Tables auto-created on startup** via `Base.metadata.create_all()`

## Testing

- Backend tests: `backend/tests/` — 165 tests, in-memory SQLite per test function
- E2E tests: `frontend/e2e/` — 19 Playwright tests (full workflow)
- Key fixtures: `client`, `authenticated_client`, `admin_client`, `test_user`, `test_admin`, `test_device`, `test_booking`

## Tech Stack

- **Backend:** FastAPI, SQLAlchemy 2.0, Pydantic v2, uvicorn, passlib (bcrypt)
- **Frontend:** React 19, TypeScript, Vite, Zustand (state), React Query (server state), Tailwind CSS
- **Database:** SQLite (default), swappable to PostgreSQL/MySQL
- **Auth:** Session-based (starlette SessionMiddleware), server-side bcrypt

## Important Conventions

- **Booking model:** One row = one device + one day. `grouped_booking_id` (UUID) links multi-device/multi-day bookings.
- **Booking statuses:** PENDING → CONFIRMED/REJECTED/CANCELLED/EXPIRED
- **Device statuses:** ACTIVE, IN_MAINTENANCE, RETIRED, SPARE, PLANNED
- **Conflict detection:** Server detects conflicts but does NOT reject — admin decides
- **Collaborators:** Separate booking rows, independently cancellable
- **Admin registration:** Requires `ADMIN_SECRET` env var
- **tcdona3 access check:** `GET /api/access/check?devices=name1,name2&user=username` — unauthenticated, real-time device access verification
- **Error format:** Consistent JSON envelope `{error: true, detail: "...", error_code: "..."}`
