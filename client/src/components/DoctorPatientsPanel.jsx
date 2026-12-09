import { useCallback, useEffect, useState } from 'react';
import {
  fetchAssignedPatientReadings,
  fetchAssignedPatients,
} from '../services/doctorService.js';

const SLOT_LABELS = {
  MORNING: 'Morning (Fasting)',
  AFTER_BREAKFAST: 'After breakfast',
  AFTER_LUNCH: 'After lunch',
  AFTER_DINNER: 'After dinner',
};

export default function DoctorPatientsPanel() {
  const [patients, setPatients] = useState([]);
  const [selectedPatient, setSelectedPatient] = useState(null);
  const [readings, setReadings] = useState([]);
  const [pagination, setPagination] = useState({
    currentPage: 1,
    totalPages: 0,
    totalRecords: 0,
    limit: 20,
  });
  const [loadingPatients, setLoadingPatients] = useState(true);
  const [loadingReadings, setLoadingReadings] = useState(false);
  const [error, setError] = useState('');

  useEffect(() => {
    let active = true;

    fetchAssignedPatients()
      .then((list) => {
        if (active) setPatients(list);
      })
      .catch((err) => {
        if (active) {
          setError(err.response?.data?.message || 'Failed to load assigned patients.');
        }
      })
      .finally(() => {
        if (active) setLoadingPatients(false);
      });

    return () => {
      active = false;
    };
  }, []);

  const loadPatientReadings = useCallback(async (patientId, page = 1) => {
    setLoadingReadings(true);
    setError('');
    try {
      const data = await fetchAssignedPatientReadings(patientId, { page, limit: 20 });
      setSelectedPatient(data?.patient ?? null);
      setReadings(data?.readings ?? []);
      setPagination({
        currentPage: data?.currentPage ?? page,
        totalPages: data?.totalPages ?? 0,
        totalRecords: data?.totalRecords ?? 0,
        limit: data?.limit ?? 20,
      });
    } catch (err) {
      setError(err.response?.data?.message || 'Unable to load patient readings.');
    } finally {
      setLoadingReadings(false);
    }
  }, []);

  return (
    <div className="mt-8 space-y-6">
      {error && (
        <div
          role="alert"
          className="rounded-xl bg-rose-50 px-4 py-3 text-sm text-rose-700 ring-1 ring-rose-200"
        >
          {error}
        </div>
      )}

      <div className="rounded-2xl bg-white p-6 shadow-sm ring-1 ring-slate-200 sm:p-8">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <h2 className="text-lg font-semibold text-slate-900">Your Assigned Patients</h2>
            <p className="mt-1 text-sm text-slate-600">
              Select an assigned patient to review their blood glucose readings.
            </p>
          </div>
          <span className="rounded-full bg-emerald-50 px-3 py-1 text-xs font-semibold text-emerald-700 ring-1 ring-emerald-200">
            {patients.length} assigned
          </span>
        </div>

        {loadingPatients ? (
          <p className="mt-4 text-sm text-slate-500">Loading assigned patients...</p>
        ) : patients.length === 0 ? (
          <p className="mt-4 rounded-xl bg-slate-50 p-4 text-sm text-slate-600">
            No patients are currently assigned to your account. Ask an administrator to assign patients.
          </p>
        ) : (
          <div className="mt-4 grid grid-cols-1 gap-3 sm:grid-cols-2">
            {patients.map((patient) => {
              const isSelected = selectedPatient?.id === patient.id;
              return (
                <div
                  key={patient.id}
                  className={`flex items-center justify-between rounded-xl border p-4 transition ${
                    isSelected
                      ? 'border-sky-300 bg-sky-50/50 ring-1 ring-sky-200'
                      : 'border-slate-200 bg-white'
                  }`}
                >
                  <div className="min-w-0">
                    <p className="truncate font-semibold text-slate-900">{patient.name}</p>
                    <p className="truncate text-xs text-slate-500">{patient.email}</p>
                  </div>
                  <button
                    type="button"
                    onClick={() => loadPatientReadings(patient.id, 1)}
                    className={`ml-3 shrink-0 rounded-lg px-3 py-1.5 text-xs font-medium transition ${
                      isSelected
                        ? 'bg-sky-600 text-white'
                        : 'border border-slate-300 text-slate-700 hover:bg-slate-50'
                    }`}
                  >
                    {isSelected ? 'Viewing' : 'View readings'}
                  </button>
                </div>
              );
            })}
          </div>
        )}
      </div>

      {selectedPatient && (
        <div className="rounded-2xl bg-white p-6 shadow-sm ring-1 ring-slate-200 sm:p-8">
          <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-100 pb-4">
            <div>
              <h2 className="text-lg font-semibold text-slate-900">
                Glucose Readings — {selectedPatient.name}
              </h2>
              <p className="text-xs text-slate-500">
                {selectedPatient.email} · Read-only clinical view · Total records:{' '}
                {pagination.totalRecords}
              </p>
            </div>
            <button
              type="button"
              onClick={() => {
                setSelectedPatient(null);
                setReadings([]);
              }}
              className="rounded-lg border border-slate-300 px-3 py-1.5 text-xs font-medium text-slate-700 hover:bg-slate-50"
            >
              Close
            </button>
          </div>

          {loadingReadings ? (
            <p className="mt-4 text-sm text-slate-500">Loading patient readings...</p>
          ) : readings.length === 0 ? (
            <p className="mt-4 rounded-xl bg-slate-50 p-4 text-sm text-slate-600">
              This patient has not logged any glucose readings yet.
            </p>
          ) : (
            <div className="mt-4 overflow-x-auto">
              <table className="min-w-full divide-y divide-slate-200 text-sm">
                <thead>
                  <tr className="text-left text-xs font-semibold uppercase tracking-wider text-slate-500">
                    <th className="py-3 pr-4">Date</th>
                    <th className="py-3 pr-4">Time Slot</th>
                    <th className="py-3 pr-4">Glucose (mg/dL)</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {readings.map((reading) => (
                    <tr key={reading.id} className="hover:bg-slate-50/70">
                      <td className="py-3 pr-4 font-medium text-slate-900">
                        {String(reading.date).slice(0, 10)}
                      </td>
                      <td className="py-3 pr-4 text-slate-700">
                        {SLOT_LABELS[reading.timeSlot] || reading.timeSlot}
                      </td>
                      <td className="py-3 pr-4 font-semibold text-slate-900">
                        {reading.value} mg/dL
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}

          {pagination.totalPages > 1 && (
            <div className="mt-5 flex items-center justify-between border-t border-slate-100 pt-4 text-sm">
              <span className="text-slate-600">
                Page {pagination.currentPage} of {pagination.totalPages}
              </span>
              <div className="flex gap-2">
                <button
                  type="button"
                  disabled={pagination.currentPage <= 1 || loadingReadings}
                  onClick={() => loadPatientReadings(selectedPatient.id, pagination.currentPage - 1)}
                  className="rounded-lg border border-slate-300 px-3 py-1.5 text-xs font-medium text-slate-700 hover:bg-slate-50 disabled:cursor-not-allowed disabled:opacity-50"
                >
                  Previous
                </button>
                <button
                  type="button"
                  disabled={pagination.currentPage >= pagination.totalPages || loadingReadings}
                  onClick={() => loadPatientReadings(selectedPatient.id, pagination.currentPage + 1)}
                  className="rounded-lg border border-slate-300 px-3 py-1.5 text-xs font-medium text-slate-700 hover:bg-slate-50 disabled:cursor-not-allowed disabled:opacity-50"
                >
                  Next
                </button>
              </div>
            </div>
          )}
        </div>
      )}
    </div>
  );
}
