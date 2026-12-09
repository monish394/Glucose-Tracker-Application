import { useCallback, useEffect, useState } from 'react';
import ConfirmModal from './ConfirmModal.jsx';
import ReadingFormModal from './ReadingFormModal.jsx';
import ReportSummaryCards from './ReportSummaryCards.jsx';
import ReportsSection from './ReportsSection.jsx';
import GlucoseLineChart from './GlucoseLineChart.jsx';
import {
  createReading,
  deleteReading,
  fetchReadings,
  fetchReadingsForDateRange,
  updateReading,
} from '../services/readingService.js';
import {
  fetchDailyReport,
  fetchPatientReportByType,
} from '../services/reportService.js';
import {
  SLOT_LABELS,
  extractApiErrorMessage,
  getMonthBoundsFromDate,
  getTodayDateStr,
} from '../utils/glucose.js';

export default function PatientReadingsPanel() {
  const todayStr = getTodayDateStr();

  // Today's summary state
  const [todaySummary, setTodaySummary] = useState(null);
  const [summaryLoading, setSummaryLoading] = useState(true);

  // Reading history & CRUD state
  const [readings, setReadings] = useState([]);
  const [pagination, setPagination] = useState({
    currentPage: 1,
    totalPages: 0,
    totalRecords: 0,
    limit: 20,
  });
  const [loading, setLoading] = useState(true);
  const [form, setForm] = useState({
    date: todayStr,
    timeSlot: 'MORNING',
    value: '',
  });
  const [editingId, setEditingId] = useState(null);
  const [isReadingModalOpen, setIsReadingModalOpen] = useState(false);
  const [modalError, setModalError] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [confirmDeleteReading, setConfirmDeleteReading] = useState(null);
  const [deletingId, setDeletingId] = useState(null);
  const [error, setError] = useState('');
  const [successMessage, setSuccessMessage] = useState('');

  // Chart & report refresh state
  const [selectedMonth, setSelectedMonth] = useState(todayStr.slice(0, 7));
  const [chartReadings, setChartReadings] = useState([]);
  const [chartLoading, setChartLoading] = useState(true);
  const [chartError, setChartError] = useState('');
  const [refreshTrigger, setRefreshTrigger] = useState(0);

  const loadTodaySummary = useCallback(async () => {
    setSummaryLoading(true);
    try {
      const report = await fetchDailyReport(getTodayDateStr());
      setTodaySummary(report);
    } catch {
      setTodaySummary(null);
    } finally {
      setSummaryLoading(false);
    }
  }, []);

  const loadReadings = useCallback(async (page = 1) => {
    setLoading(true);
    setError('');
    try {
      const data = await fetchReadings({ page, limit: 20 });
      setReadings(data?.readings ?? []);
      setPagination({
        currentPage: data?.currentPage ?? page,
        totalPages: data?.totalPages ?? 0,
        totalRecords: data?.totalRecords ?? 0,
        limit: data?.limit ?? 20,
      });
    } catch (err) {
      setError(extractApiErrorMessage(err, 'Failed to load glucose readings.'));
    } finally {
      setLoading(false);
    }
  }, []);

  const loadMonthlyChart = useCallback(async (monthStr) => {
    setChartLoading(true);
    setChartError('');
    try {
      const { startDate, endDate } = getMonthBoundsFromDate(`${monthStr}-01`);
      const items = await fetchReadingsForDateRange(startDate, endDate);
      setChartReadings(items);
    } catch (err) {
      setChartError(extractApiErrorMessage(err, 'Failed to load glucose chart data.'));
      setChartReadings([]);
    } finally {
      setChartLoading(false);
    }
  }, []);

  useEffect(() => {
    loadTodaySummary();
    loadReadings(1);
  }, [loadTodaySummary, loadReadings]);

  useEffect(() => {
    loadMonthlyChart(selectedMonth);
  }, [selectedMonth, refreshTrigger, loadMonthlyChart]);

  const resetForm = () => {
    setForm({
      date: getTodayDateStr(),
      timeSlot: 'MORNING',
      value: '',
    });
    setEditingId(null);
  };

  const handleOpenAddModal = () => {
    resetForm();
    setModalError('');
    setSuccessMessage('');
    setIsReadingModalOpen(true);
  };

  const handleCloseReadingModal = useCallback(() => {
    if (submitting) return;
    setIsReadingModalOpen(false);
    setModalError('');
    resetForm();
  }, [submitting]);

  const handleFormFieldChange = (field, value) => {
    setForm((prev) => ({ ...prev, [field]: value }));
    if (modalError) setModalError('');
  };

  const syncAfterMutation = async (targetPage) => {
    await Promise.all([loadTodaySummary(), loadReadings(targetPage)]);
    setRefreshTrigger((prev) => prev + 1);
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    setModalError('');
    setSuccessMessage('');
    setSubmitting(true);

    const payload = {
      date: form.date,
      timeSlot: form.timeSlot,
      value: form.value === '' ? '' : Number(form.value),
    };

    try {
      if (editingId) {
        await updateReading(editingId, payload);
        setSuccessMessage('Glucose reading updated.');
      } else {
        await createReading(payload);
        setSuccessMessage('Glucose reading added.');
      }
      const nextPage = editingId ? pagination.currentPage : 1;
      setIsReadingModalOpen(false);
      resetForm();
      await syncAfterMutation(nextPage);
    } catch (err) {
      setModalError(extractApiErrorMessage(err, 'Unable to save reading.'));
    } finally {
      setSubmitting(false);
    }
  };

  const handleStartEdit = (reading) => {
    setModalError('');
    setSuccessMessage('');
    setEditingId(reading.id);
    setForm({
      date: String(reading.date).slice(0, 10),
      timeSlot: reading.timeSlot,
      value: String(reading.value),
    });
    setIsReadingModalOpen(true);
  };

  const handleConfirmDelete = async () => {
    if (!confirmDeleteReading) return;
    const target = confirmDeleteReading;

    setError('');
    setSuccessMessage('');
    setDeletingId(target.id);
    try {
      await deleteReading(target.id);
      if (editingId === target.id) resetForm();
      setConfirmDeleteReading(null);
      setSuccessMessage('Glucose reading deleted.');
      const nextPage =
        readings.length === 1 && pagination.currentPage > 1
          ? pagination.currentPage - 1
          : pagination.currentPage;
      await syncAfterMutation(nextPage);
    } catch (err) {
      setError(extractApiErrorMessage(err, 'Failed to delete reading.'));
      setConfirmDeleteReading(null);
    } finally {
      setDeletingId(null);
    }
  };

  const fetchPatientReport = useCallback(
    (type, date) => fetchPatientReportByType(type, date),
    []
  );

  return (
    <div className="mt-8 space-y-6">
      {/* 1. Today's Summary */}
      <div className="rounded-2xl bg-white p-6 shadow-sm ring-1 ring-slate-200 sm:p-8">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h2 className="text-lg font-semibold text-slate-900">Today&apos;s Reading Summary</h2>
            <p className="mt-1 text-sm text-slate-600">
              Live summary for {todayStr} across all recorded time slots.
            </p>
          </div>
          <div className="flex items-center gap-3">
            <span className="rounded-full bg-sky-50 px-3 py-1 text-xs font-medium text-sky-700 ring-1 ring-sky-200">
              {todayStr}
            </span>
            <button
              type="button"
              onClick={handleOpenAddModal}
              className="rounded-xl bg-sky-600 px-4 py-2 text-sm font-semibold text-white shadow-sm transition hover:bg-sky-700"
            >
              Add Reading
            </button>
          </div>
        </div>
        <div className="mt-5">
          <ReportSummaryCards report={todaySummary} loading={summaryLoading} />
        </div>
      </div>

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

      {/* 3. Monthly Glucose Line Chart */}
      <GlucoseLineChart
        readings={chartReadings}
        monthLabel={selectedMonth}
        selectedMonth={selectedMonth}
        onMonthChange={setSelectedMonth}
        loading={chartLoading}
        error={chartError}
      />

      {/* 4. Reports (Daily, Month-to-date, Previous month) */}
      <ReportsSection
        title="Glucose Reports"
        subtitle="Switch between Daily, Month-to-date, and Previous month reports."
        fetchReport={fetchPatientReport}
        refreshTrigger={refreshTrigger}
      />

      {/* 5. Reading History Table with Pagination */}
      <div className="rounded-2xl bg-white p-6 shadow-sm ring-1 ring-slate-200 sm:p-8">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h2 className="text-lg font-semibold text-slate-900">Reading History</h2>
          <span className="text-xs font-medium text-slate-500">
            Total records: {pagination.totalRecords}
          </span>
        </div>

        {loading ? (
          <p className="mt-4 text-sm text-slate-500">Loading readings...</p>
        ) : readings.length === 0 ? (
          <p className="mt-4 rounded-xl bg-slate-50 p-4 text-sm text-slate-600">
            No glucose readings logged yet. Add your first reading above.
          </p>
        ) : (
          <div className="mt-4 overflow-x-auto">
            <table className="min-w-full divide-y divide-slate-200 text-sm">
              <thead>
                <tr className="text-left text-xs font-semibold uppercase tracking-wider text-slate-500">
                  <th className="py-3 pr-4">Date</th>
                  <th className="py-3 pr-4">Time Slot</th>
                  <th className="py-3 pr-4">Glucose (mg/dL)</th>
                  <th className="py-3 text-right">Actions</th>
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
                    <td className="py-3 text-right">
                      <div className="inline-flex items-center gap-2">
                        <button
                          type="button"
                          onClick={() => handleStartEdit(reading)}
                          className="rounded-lg border border-slate-300 px-2.5 py-1 text-xs font-medium text-slate-700 hover:bg-slate-100"
                        >
                          Edit
                        </button>
                        <button
                          type="button"
                          onClick={() => setConfirmDeleteReading(reading)}
                          disabled={deletingId === reading.id}
                          className="rounded-lg border border-rose-200 bg-rose-50 px-2.5 py-1 text-xs font-medium text-rose-700 hover:bg-rose-100 disabled:opacity-60"
                        >
                          {deletingId === reading.id ? 'Deleting...' : 'Delete'}
                        </button>
                      </div>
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
                disabled={pagination.currentPage <= 1 || loading}
                onClick={() => loadReadings(pagination.currentPage - 1)}
                className="rounded-lg border border-slate-300 px-3 py-1.5 text-xs font-medium text-slate-700 hover:bg-slate-50 disabled:cursor-not-allowed disabled:opacity-50"
              >
                Previous
              </button>
              <button
                type="button"
                disabled={pagination.currentPage >= pagination.totalPages || loading}
                onClick={() => loadReadings(pagination.currentPage + 1)}
                className="rounded-lg border border-slate-300 px-3 py-1.5 text-xs font-medium text-slate-700 hover:bg-slate-50 disabled:cursor-not-allowed disabled:opacity-50"
              >
                Next
              </button>
            </div>
          </div>
        )}
      </div>
      <ReadingFormModal
        isOpen={isReadingModalOpen}
        editingId={editingId}
        form={form}
        todayStr={todayStr}
        submitting={submitting}
        error={modalError}
        onChange={handleFormFieldChange}
        onClose={handleCloseReadingModal}
        onSubmit={handleSubmit}
      />
      <ConfirmModal
        isOpen={Boolean(confirmDeleteReading)}
        title="Delete glucose reading?"
        message={
          confirmDeleteReading
            ? `Are you sure you want to delete the ${
                SLOT_LABELS[confirmDeleteReading.timeSlot] || confirmDeleteReading.timeSlot
              } reading (${confirmDeleteReading.value} mg/dL) from ${String(
                confirmDeleteReading.date
              ).slice(0, 10)}? This action cannot be undone.`
            : ''
        }
        confirmLabel="Yes, delete"
        busyLabel="Deleting..."
        busy={Boolean(deletingId)}
        onCancel={() => setConfirmDeleteReading(null)}
        onConfirm={handleConfirmDelete}
      />
    </div>
  );
}
