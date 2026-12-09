import { useCallback, useEffect, useState } from 'react';
import ReportsSection from './ReportsSection.jsx';
import GlucoseLineChart from './GlucoseLineChart.jsx';
import {
  fetchAssignedPatientReadings,
  fetchAssignedPatientReadingsForDateRange,
  fetchAssignedPatientReport,
  fetchAssignedPatients,
} from '../services/doctorService.js';
import {
  SLOT_LABELS,
  extractApiErrorMessage,
  getMonthBoundsFromDate,
  getTodayDateStr,
} from '../utils/glucose.js';

export default function DoctorPatientsPanel() {
  const [patients, setPatients] = useState([]);
  const [selectedPatient, setSelectedPatient] = useState(null);
  const [loadingPatients, setLoadingPatients] = useState(true);
  const [error, setError] = useState('');

  // Read-only readings history for selected patient
  const [readings, setReadings] = useState([]);
  const [pagination, setPagination] = useState({
    currentPage: 1,
    totalPages: 0,
    totalRecords: 0,
    limit: 20,
  });
  const [loadingReadings, setLoadingReadings] = useState(false);

  // Chart state for selected patient
  const [selectedMonth, setSelectedMonth] = useState(getTodayDateStr().slice(0, 7));
  const [chartReadings, setChartReadings] = useState([]);
  const [chartLoading, setChartLoading] = useState(false);
  const [chartError, setChartError] = useState('');

  useEffect(() => {
    let active = true;

    fetchAssignedPatients()
      .then((list) => {
        if (!active) return;
        setPatients(list);
        if (list.length > 0) {
          setSelectedPatient(list[0]);
        }
      })
      .catch((err) => {
        if (active) {
          setError(extractApiErrorMessage(err, 'Failed to load assigned patients.'));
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
      setReadings(data?.readings ?? []);
      setPagination({
        currentPage: data?.currentPage ?? page,
        totalPages: data?.totalPages ?? 0,
        totalRecords: data?.totalRecords ?? 0,
        limit: data?.limit ?? 20,
      });
    } catch (err) {
      setError(extractApiErrorMessage(err, 'Unable to load patient readings.'));
    } finally {
      setLoadingReadings(false);
    }
  }, []);

  const loadPatientChart = useCallback(async (patientId, monthStr) => {
    setChartLoading(true);
    setChartError('');
    try {
      const { startDate, endDate } = getMonthBoundsFromDate(`${monthStr}-01`);
      const items = await fetchAssignedPatientReadingsForDateRange(
        patientId,
        startDate,
        endDate
      );
      setChartReadings(items);
    } catch (err) {
      setChartError(extractApiErrorMessage(err, 'Unable to load patient glucose chart.'));
      setChartReadings([]);
    } finally {
      setChartLoading(false);
    }
  }, []);

  useEffect(() => {
    if (!selectedPatient?.id) return;
    loadPatientReadings(selectedPatient.id, 1);
  }, [selectedPatient, loadPatientReadings]);

  useEffect(() => {
    if (!selectedPatient?.id) return;
    loadPatientChart(selectedPatient.id, selectedMonth);
  }, [selectedPatient, selectedMonth, loadPatientChart]);

  const fetchDoctorPatientReport = useCallback(
    async (type, date) => {
      const data = await fetchAssignedPatientReport(selectedPatient.id, type, date);
      return data?.report;
    },
    [selectedPatient]
  );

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

      {/* Assigned Patients Selector */}
      <div className="rounded-2xl bg-white p-6 shadow-sm ring-1 ring-slate-200 sm:p-8">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <h2 className="text-lg font-semibold text-slate-900">Your Assigned Patients</h2>
            <p className="mt-1 text-sm text-slate-600">
              Select a patient to view their daily, month-to-date, and monthly glucose reports and chart.
            </p>
          </div>
          <span className="rounded-full bg-sky-50 px-3 py-1 text-xs font-semibold text-sky-700 ring-1 ring-sky-200">
            {patients.length} assigned
          </span>
        </div>

        {loadingPatients ? (
          <p className="mt-4 text-sm text-slate-500">Loading assigned patients...</p>
        ) : patients.length === 0 ? (
          <div className="mt-4 rounded-xl bg-slate-50 p-5 text-sm text-slate-600">
            No patients are currently assigned to your account. Ask an administrator to assign
            patients so you can review their glucose reports.
          </div>
        ) : (
          <div className="mt-4 grid grid-cols-1 gap-3 sm:grid-cols-2">
            {patients.map((patient) => {
              const isSelected = selectedPatient?.id === patient.id;
              return (
                <button
                  key={patient.id}
                  type="button"
                  onClick={() => setSelectedPatient(patient)}
                  className={`flex items-center justify-between rounded-xl border p-4 text-left transition ${
                    isSelected
                      ? 'border-sky-300 bg-sky-50/60 ring-1 ring-sky-200'
                      : 'border-slate-200 bg-white hover:bg-slate-50'
                  }`}
                >
                  <div className="min-w-0">
                    <p className="truncate font-semibold text-slate-900">{patient.name}</p>
                    <p className="truncate text-xs text-slate-500">{patient.email}</p>
                  </div>
                  <span
                    className={`ml-3 shrink-0 rounded-lg px-3 py-1 text-xs font-medium ${
                      isSelected
                        ? 'bg-sky-600 text-white'
                        : 'border border-slate-300 text-slate-700'
                    }`}
                  >
                    {isSelected ? 'Selected' : 'View'}
                  </span>
                </button>
              );
            })}
          </div>
        )}
      </div>

      {selectedPatient && (
        <>
          {/* Selected Patient Reports (Daily, Month-to-date, Previous month) */}
          <ReportsSection
            key={`reports-${selectedPatient.id}`}
            title={`Patient Reports — ${selectedPatient.name}`}
            subtitle={`${selectedPatient.email} · Read-only clinical view`}
            fetchReport={fetchDoctorPatientReport}
          />

          {/* Selected Patient Monthly Glucose Line Chart */}
          <GlucoseLineChart
            readings={chartReadings}
            monthLabel={selectedMonth}
            selectedMonth={selectedMonth}
            onMonthChange={setSelectedMonth}
            loading={chartLoading}
            error={chartError}
          />

          {/* Read-only Readings Table (no edit or delete actions) */}
          <div className="rounded-2xl bg-white p-6 shadow-sm ring-1 ring-slate-200 sm:p-8">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div>
                <h2 className="text-lg font-semibold text-slate-900">
                  Reading History — {selectedPatient.name}
                </h2>
                <p className="text-xs text-slate-500">
                  Read-only clinical log · Total records: {pagination.totalRecords}
                </p>
              </div>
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
                    onClick={() =>
                      loadPatientReadings(selectedPatient.id, pagination.currentPage - 1)
                    }
                    className="rounded-lg border border-slate-300 px-3 py-1.5 text-xs font-medium text-slate-700 hover:bg-slate-50 disabled:cursor-not-allowed disabled:opacity-50"
                  >
                    Previous
                  </button>
                  <button
                    type="button"
                    disabled={pagination.currentPage >= pagination.totalPages || loadingReadings}
                    onClick={() =>
                      loadPatientReadings(selectedPatient.id, pagination.currentPage + 1)
                    }
                    className="rounded-lg border border-slate-300 px-3 py-1.5 text-xs font-medium text-slate-700 hover:bg-slate-50 disabled:cursor-not-allowed disabled:opacity-50"
                  >
                    Next
                  </button>
                </div>
              </div>
            )}
          </div>
        </>
      )}
    </div>
  );
}
