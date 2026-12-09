import { useAuth } from '../context/AuthContext.jsx';
import PatientReadingsPanel from '../components/PatientReadingsPanel.jsx';
import DoctorPatientsPanel from '../components/DoctorPatientsPanel.jsx';
import AdminAssignmentsPanel from '../components/AdminAssignmentsPanel.jsx';

const ROLE_DESCRIPTIONS = {
  PATIENT: 'Track daily readings, inspect trends, and review daily, month-to-date, and monthly reports.',
  DOCTOR: 'Review assigned patients, daily and monthly glucose reports, and trend charts.',
  ADMIN: 'Provision doctor accounts and manage doctor-to-patient assignments.',
};

export default function DashboardPage({ forcedRole }) {
  const { user } = useAuth();
  const activeRole = forcedRole || user.role;

  return (
    <section className="mx-auto max-w-5xl px-4 py-8 sm:px-6">
      <div className="rounded-2xl bg-white p-6 shadow-sm ring-1 ring-slate-200 sm:p-8">
        <div className="flex flex-wrap items-center justify-between gap-4">
          <div>
            <span className="inline-flex items-center rounded-full bg-sky-50 px-3 py-1 text-xs font-semibold text-sky-700 ring-1 ring-sky-200">
              {activeRole} Workspace
            </span>
            <h1 className="mt-3 text-2xl font-bold tracking-tight text-slate-900 sm:text-3xl">
              Welcome, {user.name}
            </h1>
            <p className="mt-1 text-sm text-slate-600">
              {ROLE_DESCRIPTIONS[activeRole] || 'Authenticated Sweety workspace.'}
            </p>
          </div>

          <div className="rounded-xl bg-slate-50 px-4 py-3 text-right ring-1 ring-slate-200/70">
            <p className="text-xs font-medium uppercase tracking-wider text-slate-500">
              Signed in as
            </p>
            <p className="mt-0.5 text-sm font-semibold text-slate-900">{user.email}</p>
          </div>
        </div>
      </div>

      {activeRole === 'PATIENT' && <PatientReadingsPanel />}
      {activeRole === 'DOCTOR' && <DoctorPatientsPanel />}
      {activeRole === 'ADMIN' && <AdminAssignmentsPanel />}
    </section>
  );
}
