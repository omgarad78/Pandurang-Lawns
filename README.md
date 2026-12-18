# Pandurang Lawns

Bilingual (English and मराठी) website, content management portal, and media pipeline for **Pandurang Lawns**.

- **Backend**: FastAPI, SQLAlchemy, Alembic, Pillow (originals preserved; WebP/AVIF variants generated at up to 400, 1000, 2000, and 3200 px wide without upscaling)
- **Frontend**: React, TypeScript, Vite, Tailwind CSS, react-i18next
- **Admin portal**: `/admin` (overview checklist, batch photograph uploads & focal-point editor, enquiries CRM, bilingual homepage/copy/testimonials editor, venue specifications/occasions/categories, settings & password management)
- **Deployment**: Docker Compose + Nginx + PostgreSQL configuration under `deploy/`

Python 3.11 or 3.12 and Node.js 20+ are required for local development.

## Run locally

### 1. Backend API

From `backend`:

```powershell
py -3.11 -m venv .venv
.\.venv\Scripts\python.exe -m pip install -r requirements-dev.txt
.\.venv\Scripts\python.exe -m alembic upgrade head
.\.venv\Scripts\python.exe -m app.seed
.\.venv\Scripts\uvicorn app.main:app --reload --port 8000
```

The API runs at `http://127.0.0.1:8000` (Swagger docs in development at `http://127.0.0.1:8000/api/docs`).

The first seed writes the initial administrator credentials to `backend/.admin_initial_password`. Running the seed again leaves edited content untouched.

### 2. Frontend & Admin Portal

From `frontend`:

```powershell
npm install
npm run dev
```

- Public website: `http://localhost:5173`
- Admin portal: `http://localhost:5173/admin`

Sign in with the credentials from `backend/.admin_initial_password` and change the password on first sign-in.

## Verification

Backend tests (from `backend`):

```powershell
.\.venv\Scripts\python.exe -m pytest
```

Frontend typecheck and production build (from `frontend`):

```powershell
npm run typecheck
npm run build
```

## Production deployment

See [deploy/README.md](deploy/README.md) for Docker Compose, PostgreSQL, Nginx, and HTTPS setup.

Address, phone, guest capacity, and customer testimonials are not invented; those fields remain empty until an administrator enters them.
