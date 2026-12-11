# Sweety — Blood Glucose Tracker

Sweety is a full-stack blood glucose tracking application for patients, doctors, and administrators. Patients record daily blood sugar readings across four time slots, review aggregated health reports, and track monthly trends; doctors monitor assigned patients in read-only mode; administrators create doctor accounts and manage doctor-patient assignments.

## Tech Stack

| Layer | Technologies |
|---|---|
| Frontend | React 19, Vite, Tailwind CSS, React Router, Axios, Recharts |
| Backend | Node.js (ES Modules), Express 5, Prisma ORM |
| Database | PostgreSQL 16 (`DATE` type, relational schema with composite unique constraints) |
| Auth & Security | JWT (`jsonwebtoken`), `bcryptjs` (12 salt rounds), Role-Based Access Control (RBAC) |
| Testing & Containers | Jest, Supertest, Docker, Docker Compose |

## Features

- **Patient**: Self-register (`PATIENT` role enforced on public signup), sign in via JWT authentication, add or edit readings using the popup modal, confirm before deleting records, browse paginated reading history (`page` and `limit`), and inspect **Daily**, **Month-to-date**, and **Previous month** reports alongside a Recharts monthly trend chart.
- **Validation Rules**: Enforces whole-number glucose values (`40`–`600` mg/dL), blocks future dates, allows 1 reading per time slot (`MORNING`, `AFTER_BREAKFAST`, `AFTER_LUNCH`, `AFTER_DINNER`), and caps entries at 4 readings per day.
- **Doctor (Read-Only)**: Lists only assigned patients (`403` on unassigned access) and displays their reports, monthly glucose trend chart, and reading history without edit or delete actions.
- **Admin**: Provisions `DOCTOR` accounts and manages doctor-patient assignments with confirmation prompts.

## Architecture & Security

- **Backend Layering**: Follows Express MVC with a dedicated service layer (`routes` -> `controllers` -> `services`), keeping Prisma queries, transactions, and report calculations isolated from HTTP handling.
- **Database Integrity**: Enforces unique constraints on `[userId, date, timeSlot]` (`readings`) and `[doctorId, patientId]` (`doctor_patients`), paired with indexed lookups and PostgreSQL `DATE` filtering.
- **Access Control & Session Safety**: Verifies Bearer JWT tokens on protected routes, hashes passwords with `bcryptjs` without exposing hashes in responses, isolates patient data by user ID, and clears expired client sessions automatically.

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
2. Start PostgreSQL, backend API, and frontend with Docker:

```bash
docker compose up -d --build
docker compose exec server npm run prisma:seed
```

- Frontend: `http://localhost:5173`
- Backend Health: `http://localhost:5000/api/health`

3. Run local backend or tests directly inside `server/`:

```bash
cd server
npx prisma migrate deploy
npm run prisma:seed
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

## Notes & Future Improvements

- **Assumptions**: Report dates operate on UTC calendar dates (`YYYY-MM-DD`); report averages (`MAX`, `MIN`, `AVG`, `COUNT`) divide by total recorded readings rounded to one decimal place.
- **Future Improvements**: Export reports as CSV/PDF, add target glucose reference bands on the trend chart, and add request rate limiting on authentication endpoints.
