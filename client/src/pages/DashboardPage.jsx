import { useAuth } from '../context/AuthContext.jsx';

const ROLE_DESCRIPTIONS = {
  PATIENT: 'Standard patient access. Glucose tracking features will be enabled in the next milestone.',
  DOCTOR: 'Doctor access. You can view only patients explicitly assigned to you by an administrator.',
  ADMIN: 'Administrator access. You can manage doctor-to-patient assignments.',
};

export default function DashboardPage() {
  const { user } = useAuth();

  return (
    <section className="mx-auto max-w-5xl px-4 py-10 sm:px-6">
      <div className="rounded-2xl bg-white p-6 shadow-sm ring-1 ring-slate-200 sm:p-8">
        <div className="flex flex-wrap items-center justify-between gap-4 border-b border-slate-100 pb-6">
          <div>
            <span className="inline-flex items-center rounded-full bg-emerald-50 px-3 py-1 text-xs font-semibold text-emerald-700 ring-1 ring-emerald-200">
              Authenticated Session · HttpOnly Cookie
            </span>
            <h1 className="mt-3 text-2xl font-bold tracking-tight text-slate-900 sm:text-3xl">
              Welcome, {user.name}
            </h1>
            <p className="mt-1 text-sm text-slate-600">
              {ROLE_DESCRIPTIONS[user.role] || 'Authenticated Sweety workspace.'}
            </p>
          </div>
        </div>

        <dl className="mt-6 grid grid-cols-1 gap-4 sm:grid-cols-3">
          <div className="rounded-xl bg-slate-50 p-4 ring-1 ring-slate-200/70">
            <dt className="text-xs font-medium uppercase tracking-wider text-slate-500">Email</dt>
            <dd className="mt-1 truncate text-sm font-semibold text-slate-900">{user.email}</dd>
          </div>

          <div className="rounded-xl bg-slate-50 p-4 ring-1 ring-slate-200/70">
            <dt className="text-xs font-medium uppercase tracking-wider text-slate-500">Role</dt>
            <dd className="mt-1 text-sm font-semibold text-slate-900">{user.role}</dd>
          </div>

          <div className="rounded-xl bg-slate-50 p-4 ring-1 ring-slate-200/70">
            <dt className="text-xs font-medium uppercase tracking-wider text-slate-500">User ID</dt>
            <dd className="mt-1 truncate font-mono text-xs font-medium text-slate-700">
              {user.id}
            </dd>
          </div>
        </dl>
      </div>
    </section>
  );
}
