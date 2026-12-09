# Sweety — Blood Glucose Tracker

Sweety is a full-stack blood glucose tracking web application built for patients, doctors, and administrators. Patients can log daily blood sugar readings across four time slots, visualize monthly trends, and review reports. Doctors can monitor assigned patients in read-only mode, while admins provision doctor accounts and manage doctor-patient assignments.

---

## Tech Stack

- **Frontend**: React 19, Vite, Tailwind CSS, React Router, Axios, Recharts
- **Backend**: Node.js (ES Modules), Express 5, Prisma ORM
- **Database**: PostgreSQL 16
- **Authentication & Security**: JWT (`jsonwebtoken`), password hashing (`bcryptjs`), role-based access control (RBAC)
- **Testing**: Jest, Supertest
- **DevOps**: Docker, Docker Compose

---

## Features

### Patient
- Register as a patient (`PATIENT` role enforced on signup) and sign in with JWT authentication.
- View **Today's Reading Summary** (highest, lowest, average, total readings).
- Click **Add Reading** to open a popup form to add readings (or click **Edit** on a row to edit in the popup), and confirm before deleting any record.
- Enforces validation rules: whole numbers between `40` and `600` mg/dL, no future dates, 1 reading per slot per day, and max 4 readings per day (`MORNING`, `AFTER_BREAKFAST`, `AFTER_LUNCH`, `AFTER_DINNER`).
- Browse paginated reading history sorted newest first.
- View **Daily**, **Month-to-date**, and **Previous month** reports and a monthly glucose trend line chart.

### Doctor (Read-Only)
- View only patients assigned by an administrator.
- Inspect assigned patients' reports, monthly glucose trend chart, and reading history without edit or delete access.

### Admin
- Create doctor accounts and manage doctor-patient assignments (with confirmation on removal).

---

## Project Structure

```text
glucose-tracking-application/
├── client/
│   └── src/
│       ├── components/
│       ├── context/
│       ├── pages/
│       ├── services/
│       └── utils/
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

---

## Running the Project

### 1. Configure Environment Variables

Copy `.env.example` to `.env` in the root folder and `server/.env.example` to `server/.env`.

### 2. Run with Docker

```bash
docker compose up -d --build
docker compose exec server npm run prisma:seed
```

- Frontend: `http://localhost:5173`
- Backend Health Check: `http://localhost:5000/api/health`

### 3. Run Backend Tests

```bash
cd server
npm test
```

---

## Demo Accounts

| Role | Email | Password |
|---|---|---|
| Admin | `admin@sweety.local` | `Admin@123456` |
| Doctor | `doctor@sweety.local` | `Doctor@123456` |
| Patient 1 | `patient1@sweety.local` | `Patient@123456` |
| Patient 2 | `patient2@sweety.local` | `Patient@123456` |

---

## API Endpoints

| Area | Endpoints |
|---|---|
| Health | `GET /api/health` |
| Auth | `POST /api/auth/register`, `POST /api/auth/login`, `POST /api/auth/logout`, `GET /api/auth/me` |
| Readings (`PATIENT`) | `GET /api/readings`, `POST /api/readings`, `GET /api/readings/:id`, `PUT /api/readings/:id`, `DELETE /api/readings/:id` |
| Reports (`PATIENT`) | `GET /api/reports/daily`, `GET /api/reports/month-to-date`, `GET /api/reports/monthly` |
| Doctor (`DOCTOR`) | `GET /api/doctor/patients`, `GET /api/doctor/patients/:patientId`, `GET /api/doctor/patients/:patientId/readings`, `GET /api/doctor/patients/:patientId/reports/{daily\|month-to-date\|monthly}` |
| Admin (`ADMIN`) | `GET /api/admin/users`, `POST /api/admin/users`, `GET /api/admin/doctor-assignments`, `POST /api/admin/doctor-assignments`, `DELETE /api/admin/doctor-assignments/:id` |
