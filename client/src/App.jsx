import { useEffect, useState } from 'react';

function App() {
  const [health, setHealth] = useState({ status: 'checking', message: 'Checking API...' });

  useEffect(() => {
    let active = true;

    fetch('/api/health')
      .then((res) => res.json())
      .then((payload) => {
        if (!active) return;
        if (payload?.success) {
          setHealth({
            status: 'ok',
            message: `API online · Database ${payload.data?.database ?? 'connected'}`,
          });
        } else {
          setHealth({
            status: 'error',
            message: payload?.message || 'API health check failed',
          });
        }
      })
      .catch(() => {
        if (!active) return;
        setHealth({
          status: 'offline',
          message: 'API unreachable (start server on port 5000)',
        });
      });

    return () => {
      active = false;
    };
  }, []);

  const badgeStyle =
    health.status === 'ok'
      ? 'bg-emerald-50 text-emerald-700 ring-emerald-200'
      : health.status === 'checking'
        ? 'bg-amber-50 text-amber-700 ring-amber-200'
        : 'bg-rose-50 text-rose-700 ring-rose-200';

  return (
    <main className="min-h-screen flex items-center justify-center p-6">
      <section className="w-full max-w-lg rounded-2xl bg-white p-8 shadow-sm ring-1 ring-slate-200">
        <div className="flex items-center justify-between gap-4">
          <span className="inline-flex items-center rounded-full bg-sky-50 px-3 py-1 text-xs font-semibold text-sky-700 ring-1 ring-sky-200">
            Milestone 1 · Project Setup
          </span>
          <span
            className={`inline-flex items-center rounded-full px-3 py-1 text-xs font-medium ring-1 ${badgeStyle}`}
          >
            {health.message}
          </span>
        </div>

        <h1 className="mt-5 text-3xl font-bold tracking-tight text-slate-900">
          Sweety
        </h1>
        <p className="mt-2 text-sm leading-relaxed text-slate-600">
          Blood Glucose Tracker initialized with React, Vite, Tailwind CSS, Express, Prisma ORM, and PostgreSQL.
        </p>
      </section>
    </main>
  );
}

export default App;
