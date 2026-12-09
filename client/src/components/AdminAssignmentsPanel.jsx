import { useCallback, useEffect, useState } from 'react';
import ConfirmModal from './ConfirmModal.jsx';
import {
  createDoctorAccount,
  createDoctorAssignment,
  deleteDoctorAssignment,
  fetchAdminUsers,
  fetchDoctorAssignments,
} from '../services/adminService.js';

export default function AdminAssignmentsPanel() {
  const [users, setUsers] = useState([]);
  const [assignments, setAssignments] = useState([]);
  const [doctorId, setDoctorId] = useState('');
  const [patientId, setPatientId] = useState('');
  const [doctorForm, setDoctorForm] = useState({ name: '', email: '', password: '' });
  const [loading, setLoading] = useState(true);
  const [creatingDoctor, setCreatingDoctor] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [confirmRemoveAssignment, setConfirmRemoveAssignment] = useState(null);
  const [removingAssignment, setRemovingAssignment] = useState(false);
  const [error, setError] = useState('');
  const [successMessage, setSuccessMessage] = useState('');

  const doctors = users.filter((u) => u.role === 'DOCTOR');
  const patients = users.filter((u) => u.role === 'PATIENT');

  const loadData = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      const [userList, assignmentList] = await Promise.all([
        fetchAdminUsers(),
        fetchDoctorAssignments(),
      ]);
      setUsers(userList);
      setAssignments(assignmentList);
    } catch (err) {
      setError(err.response?.data?.message || 'Failed to load admin data.');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadData();
  }, [loadData]);

  const handleCreateDoctor = async (e) => {
    e.preventDefault();
    setError('');
    setSuccessMessage('');
    setCreatingDoctor(true);

    try {
      const created = await createDoctorAccount({
        name: doctorForm.name.trim(),
        email: doctorForm.email.trim(),
        password: doctorForm.password,
      });
      setSuccessMessage(`Created DOCTOR account for ${created.name} (${created.email}).`);
      setDoctorForm({ name: '', email: '', password: '' });
      await loadData();
    } catch (err) {
      const details = err.response?.data?.details;
      const detailMessage = Array.isArray(details) && details[0]?.message;
      setError(detailMessage || err.response?.data?.message || 'Unable to create doctor account.');
    } finally {
      setCreatingDoctor(false);
    }
  };

  const handleAssign = async (e) => {
    e.preventDefault();
    setError('');
    setSuccessMessage('');
    setSubmitting(true);

    try {
      await createDoctorAssignment({ doctorId, patientId });
      setSuccessMessage('Patient assigned to doctor.');
      setDoctorId('');
      setPatientId('');
      await loadData();
    } catch (err) {
      const details = err.response?.data?.details;
      const detailMessage = Array.isArray(details) && details[0]?.message;
      setError(detailMessage || err.response?.data?.message || 'Unable to assign patient.');
    } finally {
      setSubmitting(false);
    }
  };

  const handleConfirmRemove = async () => {
    if (!confirmRemoveAssignment) return;
    setError('');
    setSuccessMessage('');
    setRemovingAssignment(true);
    try {
      await deleteDoctorAssignment(confirmRemoveAssignment.id);
      setConfirmRemoveAssignment(null);
      setSuccessMessage('Assignment removed.');
      await loadData();
    } catch (err) {
      setError(err.response?.data?.message || 'Unable to remove assignment.');
      setConfirmRemoveAssignment(null);
    } finally {
      setRemovingAssignment(false);
    }
  };

  return (
    <div className="mt-8 space-y-6">
      {(error || successMessage) && (
        <div>
          {error && (
            <div
              role="alert"
              className="rounded-xl bg-rose-50 px-4 py-3 text-sm text-rose-700 ring-1 ring-rose-200"
            >
              {error}
            </div>
          )}
          {successMessage && (
            <div
              role="status"
              className="rounded-xl bg-emerald-50 px-4 py-3 text-sm text-emerald-700 ring-1 ring-emerald-200"
            >
              {successMessage}
            </div>
          )}
        </div>
      )}

      {/* Primary Admin Purpose: Create Doctor Accounts */}
      <div className="rounded-2xl bg-white p-6 shadow-sm ring-1 ring-slate-200 sm:p-8">
        <h2 className="text-lg font-semibold text-slate-900">Create Doctor Account</h2>
        <p className="mt-1 text-sm text-slate-600">
          Admins provision doctor accounts here. Patients create their own accounts on the Register page.
        </p>

        <form onSubmit={handleCreateDoctor} className="mt-5 grid grid-cols-1 gap-4 sm:grid-cols-4">
          <div>
            <label htmlFor="admin-doctor-name" className="block text-sm font-medium text-slate-700">
              Doctor name
            </label>
            <input
              id="admin-doctor-name"
              type="text"
              required
              value={doctorForm.name}
              onChange={(e) => setDoctorForm((prev) => ({ ...prev, name: e.target.value }))}
              placeholder="Dr. Sarah Lee"
              className="mt-1.5 block w-full rounded-xl border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 focus:border-sky-500 focus:outline-none focus:ring-2 focus:ring-sky-500/20"
            />
          </div>

          <div>
            <label htmlFor="admin-doctor-email" className="block text-sm font-medium text-slate-700">
              Email
            </label>
            <input
              id="admin-doctor-email"
              type="email"
              autoComplete="off"
              required
              value={doctorForm.email}
              onChange={(e) => setDoctorForm((prev) => ({ ...prev, email: e.target.value }))}
              placeholder="doctor@sweety.local"
              className="mt-1.5 block w-full rounded-xl border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 focus:border-sky-500 focus:outline-none focus:ring-2 focus:ring-sky-500/20"
            />
          </div>

          <div>
            <label htmlFor="admin-doctor-password" className="block text-sm font-medium text-slate-700">
              Password
            </label>
            <input
              id="admin-doctor-password"
              type="password"
              autoComplete="new-password"
              required
              minLength={6}
              value={doctorForm.password}
              onChange={(e) => setDoctorForm((prev) => ({ ...prev, password: e.target.value }))}
              placeholder="Min 6 chars"
              className="mt-1.5 block w-full rounded-xl border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 focus:border-sky-500 focus:outline-none focus:ring-2 focus:ring-sky-500/20"
            />
          </div>

          <div className="flex items-end">
            <button
              type="submit"
              disabled={creatingDoctor}
              className="w-full rounded-xl bg-slate-900 px-4 py-2 text-sm font-semibold text-white transition hover:bg-slate-800 disabled:cursor-not-allowed disabled:opacity-60"
            >
              {creatingDoctor ? 'Creating...' : 'Create doctor'}
            </button>
          </div>
        </form>
      </div>

      {/* Assign Patient to Doctor */}
      <div className="rounded-2xl bg-white p-6 shadow-sm ring-1 ring-slate-200 sm:p-8">
        <h2 className="text-lg font-semibold text-slate-900">Assign Patient to Doctor</h2>
        <p className="mt-1 text-sm text-slate-600">
          Link a registered patient to a doctor so the doctor can review their readings.
        </p>

        <form onSubmit={handleAssign} className="mt-5 grid grid-cols-1 gap-4 sm:grid-cols-3">
          <div>
            <label htmlFor="assign-doctor" className="block text-sm font-medium text-slate-700">
              Doctor
            </label>
            <select
              id="assign-doctor"
              required
              value={doctorId}
              onChange={(e) => setDoctorId(e.target.value)}
              className="mt-1.5 block w-full rounded-xl border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 focus:border-sky-500 focus:outline-none focus:ring-2 focus:ring-sky-500/20"
            >
              <option value="">Select a doctor...</option>
              {doctors.map((doc) => (
                <option key={doc.id} value={doc.id}>
                  {doc.name} ({doc.email})
                </option>
              ))}
            </select>
          </div>

          <div>
            <label htmlFor="assign-patient" className="block text-sm font-medium text-slate-700">
              Patient
            </label>
            <select
              id="assign-patient"
              required
              value={patientId}
              onChange={(e) => setPatientId(e.target.value)}
              className="mt-1.5 block w-full rounded-xl border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 focus:border-sky-500 focus:outline-none focus:ring-2 focus:ring-sky-500/20"
            >
              <option value="">Select a patient...</option>
              {patients.map((pat) => (
                <option key={pat.id} value={pat.id}>
                  {pat.name} ({pat.email})
                </option>
              ))}
            </select>
          </div>

          <div className="flex items-end">
            <button
              type="submit"
              disabled={submitting || !doctorId || !patientId}
              className="w-full rounded-xl bg-sky-600 px-4 py-2 text-sm font-semibold text-white transition hover:bg-sky-700 disabled:cursor-not-allowed disabled:opacity-60"
            >
              {submitting ? 'Assigning...' : 'Create assignment'}
            </button>
          </div>
        </form>
      </div>

      {/* Active Assignments */}
      <div className="rounded-2xl bg-white p-6 shadow-sm ring-1 ring-slate-200 sm:p-8">
        <h2 className="text-lg font-semibold text-slate-900">Active Doctor-Patient Assignments</h2>

        {loading ? (
          <p className="mt-4 text-sm text-slate-500">Loading assignments...</p>
        ) : assignments.length === 0 ? (
          <p className="mt-4 rounded-xl bg-slate-50 p-4 text-sm text-slate-600">
            No doctor-patient assignments created yet.
          </p>
        ) : (
          <div className="mt-4 space-y-3">
            {assignments.map((item) => (
              <div
                key={item.id}
                className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-slate-200 p-4 text-sm"
              >
                <div>
                  <p className="font-semibold text-slate-900">
                    {item.doctor?.name} → {item.patient?.name}
                  </p>
                  <p className="text-xs text-slate-500">
                    {item.doctor?.email} · {item.patient?.email}
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => setConfirmRemoveAssignment(item)}
                  className="rounded-lg border border-rose-200 bg-rose-50 px-3 py-1.5 text-xs font-medium text-rose-700 hover:bg-rose-100"
                >
                  Remove
                </button>
              </div>
            ))}
          </div>
        )}
      </div>
      <ConfirmModal
        isOpen={Boolean(confirmRemoveAssignment)}
        title="Remove assignment?"
        message={
          confirmRemoveAssignment
            ? `Are you sure you want to unassign ${confirmRemoveAssignment.patient?.name} from ${confirmRemoveAssignment.doctor?.name}?`
            : ''
        }
        confirmLabel="Yes, remove"
        busyLabel="Removing..."
        busy={removingAssignment}
        onCancel={() => setConfirmRemoveAssignment(null)}
        onConfirm={handleConfirmRemove}
      />
    </div>
  );
}
