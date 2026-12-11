# Sweety — Blood Glucose Tracker

Sweety is a full-stack blood glucose tracking application for patients, doctors, and administrators. Patients log daily blood sugar readings, inspect trends, and view summary reports; doctors monitor assigned patients in read-only mode; admins provision doctor accounts and manage patient assignments.

## Tech Stack

| Layer | Technologies |
|---|---|
| Frontend | React 19, Vite, Tailwind CSS, React Router, Axios, Recharts |
| Backend | Node.js (ES Modules), Express 5, Prisma ORM |
| Database | PostgreSQL 16 |
| Auth & Security | JWT (`jsonwebtoken`), `bcryptjs`, Role-Based Access Control (RBAC) |
| Testing & Containers | Jest, Supertest, Docker, Docker Compose |

## Features

- **Patient**: Self-register (`PATIENT` role), sign in with JWT auth, add/edit readings via a popup modal, confirm before deleting records, browse paginated history, and view Daily, Month-to-date, and Previous month reports alongside a monthly Recharts trend chart. Enforces `40`–`600` mg/dL whole numbers, no future dates, 1 reading per slot, and max 4 readings per day (`MORNING`, `AFTER_BREAKFAST`, `AFTER_LUNCH`, `AFTER_DINNER`).
- **Doctor (Read-Only)**: View assigned patients only (`403` on unassigned patients) with full access to their reports, trend chart, and reading history, without edit or delete permissions.
- **Admin**: Provision `DOCTOR` accounts and assign or unassign patients with confirmation prompts.

## Project Structure

```text
glucose-tracking-application/
├── client/src/
│   ├── components/
│   ├── context/
│   ├── pages/
│   ├── services/
│   └── utils/
├── server/
│   ├── config/
│   ├── controllers/
│   ├── middleware/
│   ├── prisma/
│   ├── routes/
│   ├── services/
│   ├── tests/
│   └── validators/
├── docker-compose.yml
└── .env.example
```

## Getting Started

1. Copy `.env.example` to `.env` and `server/.env.example` to `server/.env`.
2. Start the stack and seed demo data:

```bash
docker compose up -d --build
docker compose exec server npm run prisma:seed
```

- Frontend: `http://localhost:5173`
- Backend Health: `http://localhost:5000/api/health`

3. Run backend tests:

```bash
cd server
npm test
```

## Demo Accounts

| Role | Email | Password |
|---|---|---|
| Admin | `admin@sweety.local` | `Admin@123456` |
| Doctor | `doctor@sweety.local` | `Doctor@123456` |
| Patient 1 | `patient1@sweety.local` | `Patient@123456` |
| Patient 2 | `patient2@sweety.local` | `Patient@123456` |

## API Endpoints

| Group | Endpoints |
|---|---|
| Health | `GET /api/health` |
| Auth | `POST /api/auth/register`, `POST /api/auth/login`, `POST /api/auth/logout`, `GET /api/auth/me` |
| Readings (`PATIENT`) | `GET /api/readings`, `POST /api/readings`, `GET /api/readings/:id`, `PUT /api/readings/:id`, `DELETE /api/readings/:id` |
| Reports (`PATIENT`) | `GET /api/reports/daily`, `GET /api/reports/month-to-date`, `GET /api/reports/monthly` |
| Doctor (`DOCTOR`) | `GET /api/doctor/patients`, `GET /api/doctor/patients/:patientId`, `GET /api/doctor/patients/:patientId/readings`, `GET /api/doctor/patients/:patientId/reports/{daily\|month-to-date\|monthly}` |
| Admin (`ADMIN`) | `GET /api/admin/users`, `POST /api/admin/users`, `GET /api/admin/doctor-assignments`, `POST /api/admin/doctor-assignments`, `DELETE /api/admin/doctor-assignments/:id` |
