# Open Ireland Lab — Scheduler & Inventory Management

A lab booking and inventory management system for the [Open Ireland Testbed](https://www.openirelandtestbed.com/) at Trinity College Dublin. Researchers can reserve lab equipment on a visual timeline, and administrators can manage device inventory, approve bookings, and track hardware assets.

## Quick Start

### Prerequisites

- Python 3.11+ with a virtual environment
- Node.js 20+

### Local Development

```bash
# Backend
pip install -r backend/requirements.txt
python -m uvicorn backend.main:app --reload --port 8000

# Frontend (separate terminal)
cd frontend && npm install && npm run dev
```

Open http://localhost:5173 in your browser.

### Docker

```bash
cp .env.example .env
# Edit .env with your secrets
docker compose up
```

| Service | URL |
|---------|-----|
| Backend API | http://localhost:25010 |
| Frontend | http://localhost:25011 |
| API Docs | http://localhost:25010/docs |

## Features

### Scheduler
- Visual timeline grid with week navigation and device grouping
- Single and multi-device booking with drag-select
- Booking conflict detection (flagged for admin review, not rejected)
- Collaborator support with independent cancellation
- Glassmorphism UI with dark mode and HSL color customization

### Inventory
- Device CRUD with audit history tracking
- Device types, manufacturers, sites, and tags
- Search and filtering across all device fields
- File attachments for device documentation

### Admin
- Dashboard with key metrics (devices, bookings, users)
- Booking approval/rejection workflow with conflict highlighting
- User management with admin role toggle

### tcdona3 Integration
- `GET /api/access/check?devices=name1,name2&user=username` — real-time device access verification for lab CLI tools

## Architecture

```
backend/           FastAPI + SQLAlchemy 2.0 + Pydantic v2
  models/          SQLAlchemy models (User, Device, Booking, etc.)
  schemas/         Pydantic v2 request/response schemas
  services/        Business logic layer
  routers/         API route handlers
  tests/           165 pytest tests (in-memory SQLite)

frontend/          React 19 + TypeScript + Vite + Tailwind
  src/pages/       Page components
  src/features/    Feature modules (scheduler, inventory, admin)
  src/stores/      Zustand stores
  e2e/             19 Playwright E2E tests
```

## Tech Stack

| Layer | Technology |
|-------|-----------|
| Backend | Python, FastAPI, SQLAlchemy 2.0, Pydantic v2 |
| Frontend | React 19, TypeScript, Vite, Tailwind CSS, Zustand, React Query |
| Database | SQLite (default), swappable to PostgreSQL/MySQL |
| Auth | Session-based (starlette), bcrypt via passlib |
| Testing | pytest (backend), Playwright (E2E) |

## Testing

```bash
# Backend unit tests (165 tests, in-memory SQLite)
pytest -v

# E2E tests (requires backend on :8000 and frontend on :5173)
cd frontend && npx playwright test e2e/full_workflow.spec.ts
```

## Environment Variables

See [`.env.example`](.env.example) for all available options. Key variables:

| Variable | Description |
|----------|-------------|
| `DATABASE_URL` | Database connection string |
| `SECRET_KEY` | Session encryption key |
| `ADMIN_SECRET` | Required for admin user registration |
| `CORS_ORIGINS` | Comma-separated allowed origins |

## API Endpoints

| Prefix | Description |
|--------|-------------|
| `/api/auth/*` | Authentication (register, login, logout, check-session) |
| `/api/devices/*` | Device CRUD |
| `/api/device-types/*` | Device type management |
| `/api/bookings/*` | Booking operations |
| `/api/admin/*` | Admin dashboard, approvals, user management |
| `/api/access/*` | tcdona3 device access check |
| `/health` | Health check |

## License

See [LICENSE](LICENSE) for details.
