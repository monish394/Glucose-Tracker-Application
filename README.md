# Sweety — Blood Glucose Tracker

A full-stack healthcare web application for tracking daily blood glucose readings, monitoring trends, and sharing clinical reports between patients and assigned doctors.

---

## Features

- **Role-Based Authentication & Security**:
  - Public patient registration (`PATIENT` role enforced server-side) with `bcryptjs` password hashing.
  - Stateless JWT authentication (`Authorization: Bearer <token>`) with automatic expired-session handling on the client.
  - Strict role-based access control (`PATIENT`, `DOCTOR`, `ADMIN`) and protected React routes.
- **Patient Glucose Management**:
  - Today's reading summary (`Highest`, `Lowest`, `Average`, `Total Readings`).
  - Create, edit, and delete glucose readings across 4 daily time slots (`MORNING`, `AFTER_BREAKFAST`, `AFTER_LUNCH`, `AFTER_DINNER`).
  - Domain validations: required whole-number value (`40–600 mg/dL`), 1 reading per slot per day, maximum 4 readings per day, and no future dates.
  - Paginated reading history (`GET /api/readings?page=1&limit=20`) sorted by date and creation time descending.
- **Patient Reports & Trend Chart**:
  - **Daily**, **Month-to-date**, and **Previous month** report tabs powered by PostgreSQL `DATE` filtering and SQL aggregations (`MAX`, `MIN`, `AVG` rounded to 1 decimal, `COUNT`).
  - Interactive **Monthly Glucose Trend** line chart built with Recharts supporting multiple readings per date and tooltips.
- **Doctor Portal (Read-Only Clinical Access)**:
  - Lists only patients assigned to the authenticated doctor.
  - View assigned patient Daily, Month-to-date, and Previous month reports, monthly Recharts trend chart, and paginated reading history with no edit or delete capabilities.
  - Blocks access (`403 Forbidden`) to unassigned patients.
- **Admin Console**:
  - Provision `DOCTOR` accounts (`POST /api/admin/users`).
  - Assign and unassign patients to doctors (`POST /api/admin/doctor-assignments`, `DELETE /api/admin/doctor-assignments/:id`).

---

## Technology Stack

- **Backend**: Node.js (ES6 modules), Express 5, Prisma ORM, PostgreSQL 16, `bcryptjs`, `jsonwebtoken`, `dotenv`, `cors`
- **Frontend**: React 19, Vite 6, Tailwind CSS v4, React Router, Axios, Recharts
- **Testing**: Jest (`--experimental-vm-modules`) + Supertest
- **Containerization**: Docker & Docker Compose

---

## Architecture

The backend follows an **Express MVC + Service Layer** architecture:

- **Routes (`server/routes/`)**: Define HTTP endpoints and compose authentication, RBAC, and validation middleware. No business logic lives in route files.
- **Validators (`server/validators/`)**: Pure request body, query, and parameter validation separated from persistence and business rules.
- **Controllers (`server/controllers/`)**: Parse HTTP inputs, delegate to services, and return standardized JSON responses.
- **Services (`server/services/`)**: Encapsulate all Prisma queries, transactions, report aggregations, and domain rules.
- **Middleware (`server/middleware/`)**: JWT authentication (`authenticate`), role guards (`authorizeRoles`), doctor-patient ownership guard (`requireAssignedPatient`), and centralized error handling (`errorHandler`).

---

## Folder Structure

```text
glucose-tracking-application/
├── .env.example
├── .gitignore
├── docker-compose.yml
├── README.md
├── docs/
│   └── screenshots/
│       ├── 01-login.png
│       ├── 02-patient-dashboard.png
│       ├── 03-doctor-dashboard.png
│       └── 04-admin-dashboard.png
├── client/
│   ├── Dockerfile
│   ├── index.html
│   ├── package.json
│   ├── vite.config.js
│   └── src/
│       ├── App.jsx
│       ├── main.jsx
│       ├── index.css
│       ├── components/
│       │   ├── AdminAssignmentsPanel.jsx
│       │   ├── DoctorPatientsPanel.jsx
│       │   ├── GlucoseLineChart.jsx
│       │   ├── Navbar.jsx
│       │   ├── PatientReadingsPanel.jsx
│       │   ├── ProtectedRoute.jsx
│       │   ├── ReportSummaryCards.jsx
│       │   └── ReportsSection.jsx
│       ├── context/
│       │   └── AuthContext.jsx
│       ├── pages/
│       │   ├── DashboardPage.jsx
│       │   ├── LoginPage.jsx
│       │   └── RegisterPage.jsx
│       ├── services/
│       │   ├── adminService.js
│       │   ├── api.js
│       │   ├── authService.js
│       │   ├── doctorService.js
│       │   ├── readingService.js
│       │   └── reportService.js
│       └── utils/
│           └── glucose.js
└── server/
    ├── Dockerfile
    ├── app.js
    ├── jest.config.js
    ├── package.json
    ├── server.js
    ├── .env.example
    ├── config/
    │   ├── env.js
    │   └── prisma.js
    ├── controllers/
    │   ├── admin.controller.js
    │   ├── auth.controller.js
    │   ├── doctor.controller.js
    │   ├── health.controller.js
    │   ├── reading.controller.js
    │   └── report.controller.js
    ├── middleware/
    │   ├── auth.middleware.js
    │   └── errorHandler.js
    ├── prisma/
    │   ├── schema.prisma
    │   ├── seed.js
    │   └── migrations/
    ├── routes/
    │   ├── admin.routes.js
    │   ├── auth.routes.js
    │   ├── doctor.routes.js
    │   ├── health.routes.js
    │   ├── index.js
    │   ├── reading.routes.js
    │   └── report.routes.js
    ├── services/
    │   ├── auth.service.js
    │   ├── doctorAssignment.service.js
    │   ├── health.service.js
    │   ├── reading.service.js
    │   └── report.service.js
    ├── tests/
    │   ├── auth.test.js
    │   ├── readings.test.js
    │   └── reports.test.js
    ├── utils/
    │   ├── AppError.js
    │   ├── asyncHandler.js
    │   └── jwt.js
    └── validators/
        ├── admin.validator.js
        ├── auth.validator.js
        ├── common.validator.js
        ├── reading.validator.js
        └── report.validator.js
```

---

## Environment Variables

Copy the example templates before starting the application:

```bash
cp .env.example .env
cp server/.env.example server/.env
```

### Root `.env` (used by Docker Compose)
| Variable | Description | Example |
|---|---|---|
| `POSTGRES_USER` | PostgreSQL username | `postgres` |
| `POSTGRES_PASSWORD` | PostgreSQL password | `postgres` |
| `POSTGRES_DB` | PostgreSQL database name | `sweety_db` |
| `PORT` | Backend API port | `5000` |
| `NODE_ENV` | Node environment | `development` |
| `CLIENT_URL` | Allowed CORS frontend origin | `http://localhost:5173` |
| `JWT_SECRET` | Secret key for signing JWTs | `replace-with-a-strong-random-secret` |
| `JWT_EXPIRES_IN` | JWT lifetime | `1d` |
| `SEED_ADMIN_*` | Initial Admin seed account (`NAME`, `EMAIL`, `PASSWORD`) | `admin@sweety.local` |
| `SEED_DOCTOR_*` | Initial Doctor seed account (`NAME`, `EMAIL`, `PASSWORD`) | `doctor@sweety.local` |
| `SEED_PATIENT1_*` | Demo assigned Patient 1 (`NAME`, `EMAIL`, `PASSWORD`) | `patient1@sweety.local` |
| `SEED_PATIENT2_*` | Demo unassigned Patient 2 (`NAME`, `EMAIL`, `PASSWORD`) | `patient2@sweety.local` |

### `server/.env` (used when running Node/Prisma directly)
Contains `PORT`, `NODE_ENV`, `CLIENT_URL`, `DATABASE_URL`, `JWT_SECRET`, `JWT_EXPIRES_IN`, and the `SEED_*` variables above.

---

## Setup & Installation

### Option 1: Full Stack with Docker Compose (Recommended)

```bash
# 1. Configure environment files
cp .env.example .env
cp server/.env.example server/.env

# 2. Build and start PostgreSQL, Express API, and Vite client
docker compose up -d --build

# 3. Seed demo accounts, doctor-patient assignment, and sample readings
docker compose exec server npm run prisma:seed
```

- Frontend: `http://localhost:5173`
- Backend API: `http://localhost:5000/api/health`

### Option 2: Local Node.js Development (with PostgreSQL)

#### 1. PostgreSQL Setup
Start PostgreSQL locally (or start only the Postgres container):

```bash
docker compose up -d postgres
```

Ensure `server/.env` `DATABASE_URL` points to your running PostgreSQL instance:

```env
DATABASE_URL="postgresql://postgres:postgres@localhost:5432/sweety_db?schema=public"
```

#### 2. Install Dependencies & Run Prisma Migrations

```bash
# Backend
cd server
npm install
npx prisma generate
npx prisma migrate deploy

# Frontend
cd ../client
npm install
```

#### 3. Seed the Database

```bash
cd server
npm run prisma:seed
```

#### 4. Start Backend & Frontend

```bash
# Terminal 1 — Backend (http://localhost:5000)
cd server
npm run dev

# Terminal 2 — Frontend (http://localhost:5173)
cd client
npm run dev
```

---

## Running Backend Tests

Backend integration tests use **Jest** and **Supertest** against PostgreSQL (`--runInBand`):

```bash
cd server
npm test
```

Test suites:
- `tests/auth.test.js` — Registration, login, duplicate email, invalid credentials, missing/invalid token, RBAC, and admin assignments.
- `tests/readings.test.js` — Full CRUD, all 5 validation rules, cross-patient isolation, role restrictions, and pagination.
- `tests/reports.test.js` — Daily, month-to-date, and previous-month aggregations, 1-decimal rounding, leap years/year rollovers, empty states, and doctor assigned/unassigned access.

---

## Demo Credentials

Set your preferred demo passwords in `.env` and `server/.env` before running `npm run prisma:seed`:

| Role | Email | Default Dev Password (configure in `.env`) | Notes |
|---|---|---|---|
| **Admin** | `admin@sweety.local` | `Admin@123456` | Provisions `DOCTOR` accounts & manages assignments |
| **Doctor** | `doctor@sweety.local` | `Doctor@123456` | Assigned to `patient1@sweety.local` (Dr. Sarah Jenkins) |
| **Patient 1** | `patient1@sweety.local` | `Patient@123456` | Assigned to `doctor@sweety.local`; seeded with sample readings |
| **Patient 2** | `patient2@sweety.local` | `Patient@123456` | Unassigned patient (for testing doctor access isolation) |

---

## API Endpoint Documentation

All protected routes require `Authorization: Bearer <jwt_token>`.

### Health
- `GET /api/health` — Checks Express API and PostgreSQL connectivity.

### Authentication
- `POST /api/auth/register` — Public registration (`name`, `email`, `password`). Always assigns `PATIENT` role.
- `POST /api/auth/login` — Authenticates credentials and returns `{ user, token }`.
- `POST /api/auth/logout` — Stateless logout acknowledgement.
- `GET /api/auth/me` — Returns the authenticated user profile (password hash excluded).

### Patient Glucose Readings (`PATIENT` role only)
- `GET /api/readings?page=1&limit=20` — Paginated readings (`readings`, `currentPage`, `totalPages`, `totalRecords`, `limit`), sorted by `date` desc and `createdAt` desc.
- `POST /api/readings` — Create reading (`date`, `timeSlot`, `value`).
- `GET /api/readings/:id` — Get single reading owned by caller.
- `PUT /api/readings/:id` — Update reading owned by caller.
- `DELETE /api/readings/:id` — Delete reading owned by caller.

### Patient Reports (`PATIENT` role only)
- `GET /api/reports/daily?date=YYYY-MM-DD` — Daily stats (`highest`, `lowest`, `average`, `totalReadings`) + individual time-slot readings.
- `GET /api/reports/month-to-date?date=YYYY-MM-DD` — Stats from the 1st of the selected month through `date`.
- `GET /api/reports/monthly?date=YYYY-MM-DD` — Stats for the entire previous calendar month.

### Doctor Endpoints (`DOCTOR` role only)
- `GET /api/doctor/patients` — Lists patients assigned to the authenticated doctor.
- `GET /api/doctor/patients/:patientId` — Returns assigned patient profile (`403` if unassigned).
- `GET /api/doctor/patients/:patientId/readings?page=1&limit=20` — Read-only paginated readings for an assigned patient (`403` if unassigned).
- `GET /api/doctor/patients/:patientId/reports/daily?date=YYYY-MM-DD` — Assigned patient's daily report.
- `GET /api/doctor/patients/:patientId/reports/month-to-date?date=YYYY-MM-DD` — Assigned patient's month-to-date report.
- `GET /api/doctor/patients/:patientId/reports/monthly?date=YYYY-MM-DD` — Assigned patient's previous-month report.

### Admin Endpoints (`ADMIN` role only)
- `GET /api/admin/users` — Lists all users without password hashes.
- `POST /api/admin/users` — Provisions a `DOCTOR` account (`name`, `email`, `password`).
- `GET /api/admin/doctor-assignments` — Lists all doctor-patient assignments.
- `POST /api/admin/doctor-assignments` — Assigns a `PATIENT` to a `DOCTOR` (`doctorId`, `patientId`).
- `DELETE /api/admin/doctor-assignments/:id` — Removes an assignment.

---

## Screenshots

### Login Page
![Login Page](docs/screenshots/01-login.png)

### Patient Dashboard, Recharts Trend & Reports
![Patient Dashboard](docs/screenshots/02-patient-dashboard.png)

### Doctor Dashboard (Read-Only Clinical View)
![Doctor Dashboard](docs/screenshots/03-doctor-dashboard.png)

### Admin Dashboard (Doctor Provisioning & Assignments)
![Admin Dashboard](docs/screenshots/04-admin-dashboard.png)

---

## Notes, Assumptions & Future Improvements

### Assumptions
- Dates are evaluated as UTC calendar dates (`YYYY-MM-DD`) mapped to PostgreSQL `DATE` columns (`@db.Date`) so readings and report boundaries are consistent across client and server timezones.
- Averages in reports are computed over the total count of readings in the period (not the number of calendar days) and rounded to 1 decimal place.
- Public registration is strictly restricted to `PATIENT` accounts; `DOCTOR` accounts are provisioned by `ADMIN` (and the initial `ADMIN` is bootstrapped via `prisma db seed`).

### Future Improvements
- Export daily/monthly glucose reports as CSV or PDF for clinical visits.
- Add target glucose range thresholds (e.g., fasting vs. post-meal reference lines on the trend chart) and optional medication/meal notes.
- Add refresh tokens / `HttpOnly` cookie rotation for production deployments over HTTPS and rate limiting on `/api/auth/*`.
