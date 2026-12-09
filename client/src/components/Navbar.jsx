import { useState } from 'react';
import { Link, NavLink, useNavigate } from 'react-router-dom';
import { useAuth } from '../context/AuthContext.jsx';
import ConfirmModal from './ConfirmModal.jsx';

const ROLE_STYLES = {
  PATIENT: 'bg-sky-50 text-sky-700 ring-sky-200',
  DOCTOR: 'bg-emerald-50 text-emerald-700 ring-emerald-200',
  ADMIN: 'bg-violet-50 text-violet-700 ring-violet-200',
};

const ROLE_HOME_LINKS = {
  PATIENT: { to: '/patient', label: 'My Glucose Tracker' },
  DOCTOR: { to: '/doctor', label: 'Patient Reports' },
  ADMIN: { to: '/admin', label: 'Doctor Assignments' },
};

export default function Navbar() {
  const { user, isAuthenticated, logout } = useAuth();
  const [showLogoutConfirm, setShowLogoutConfirm] = useState(false);
  const [loggingOut, setLoggingOut] = useState(false);
  const navigate = useNavigate();

  const handleConfirmLogout = async () => {
    setLoggingOut(true);
    try {
      await logout();
      setShowLogoutConfirm(false);
      navigate('/login', { replace: true });
    } finally {
      setLoggingOut(false);
    }
  };

  const roleLink = user ? ROLE_HOME_LINKS[user.role] : null;

  return (
    <>
      <header className="border-b border-slate-200 bg-white">
        <div className="mx-auto flex max-w-5xl flex-wrap items-center justify-between gap-4 px-4 py-3.5 sm:px-6">
          <Link to="/" className="flex items-center gap-2.5">
            <span className="inline-flex h-8 w-8 items-center justify-center rounded-lg bg-sky-600 text-sm font-bold text-white">
              S
            </span>
            <div>
              <span className="text-lg font-bold tracking-tight text-slate-900">Sweety</span>
              <span className="ml-2 hidden text-xs font-medium text-slate-500 sm:inline">
                Blood Glucose Tracker
              </span>
            </div>
          </Link>

          <nav className="flex flex-wrap items-center gap-2 sm:gap-3">
            {isAuthenticated ? (
              <>
                <div className="flex items-center gap-2 text-sm">
                  <span className="hidden font-medium text-slate-700 sm:inline">{user.name}</span>
                  <span
                    className={`inline-flex items-center rounded-full px-2.5 py-0.5 text-xs font-semibold ring-1 ${
                      ROLE_STYLES[user.role] || 'bg-slate-100 text-slate-700 ring-slate-200'
                    }`}
                  >
                    {user.role}
                  </span>
                </div>

                {roleLink && (
                  <NavLink
                    to={roleLink.to}
                    className={({ isActive }) =>
                      `rounded-lg px-3 py-1.5 text-sm font-medium ${
                        isActive
                          ? 'bg-sky-50 text-sky-700'
                          : 'text-slate-700 hover:bg-slate-100'
                      }`
                    }
                  >
                    {roleLink.label}
                  </NavLink>
                )}

                <NavLink
                  to="/dashboard"
                  className={({ isActive }) =>
                    `rounded-lg px-3 py-1.5 text-sm font-medium ${
                      isActive
                        ? 'bg-sky-50 text-sky-700'
                        : 'text-slate-700 hover:bg-slate-100'
                    }`
                  }
                >
                  Dashboard
                </NavLink>

                <button
                  type="button"
                  onClick={() => setShowLogoutConfirm(true)}
                  className="rounded-lg bg-slate-900 px-3.5 py-1.5 text-sm font-medium text-white transition hover:bg-slate-800"
                >
                  Logout
                </button>
              </>
            ) : (
              <>
                <Link
                  to="/login"
                  className="rounded-lg px-3 py-1.5 text-sm font-medium text-slate-700 hover:bg-slate-100"
                >
                  Sign in
                </Link>
                <Link
                  to="/register"
                  className="rounded-lg bg-sky-600 px-3.5 py-1.5 text-sm font-medium text-white transition hover:bg-sky-700"
                >
                  Register
                </Link>
              </>
            )}
          </nav>
        </div>
      </header>

      <ConfirmModal
        isOpen={showLogoutConfirm}
        title="Confirm logout"
        message="Are you sure you want to sign out of your Sweety account?"
        confirmLabel="Yes, logout"
        busyLabel="Signing out..."
        busy={loggingOut}
        onCancel={() => setShowLogoutConfirm(false)}
        onConfirm={handleConfirmLogout}
      />
    </>
  );
}
