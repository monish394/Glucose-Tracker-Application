import { useCallback, useEffect, useState } from 'react';
import ReportSummaryCards from './ReportSummaryCards.jsx';
import {
  SLOT_LABELS,
  extractApiErrorMessage,
  getTodayDateStr,
} from '../utils/glucose.js';

const REPORT_TABS = [
  { id: 'daily', label: 'Daily' },
  { id: 'month-to-date', label: 'Month-to-date' },
  { id: 'monthly', label: 'Previous month' },
];

export default function ReportsSection({
  title = 'Glucose Reports',
  subtitle = 'Review daily, month-to-date, and previous calendar month summaries.',
  fetchReport,
  refreshTrigger = 0,
}) {
  const [activeTab, setActiveTab] = useState('daily');
  const [selectedDate, setSelectedDate] = useState(getTodayDateStr());
  const [report, setReport] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  const loadReport = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      const data = await fetchReport(activeTab, selectedDate);
      setReport(data ?? null);
    } catch (err) {
      setError(extractApiErrorMessage(err, 'Unable to load glucose report.'));
      setReport(null);
    } finally {
      setLoading(false);
    }
  }, [fetchReport, activeTab, selectedDate]);

  useEffect(() => {
    loadReport();
  }, [loadReport, refreshTrigger]);

  const dateRangeLabel = report
    ? report.startDate === report.endDate
      ? `Date: ${report.startDate}`
      : `Date range: ${report.startDate} to ${report.endDate}`
    : '';

  return (
    <div className="rounded-2xl bg-white p-6 shadow-sm ring-1 ring-slate-200 sm:p-8">
      <div className="flex flex-wrap items-start justify-between gap-4">
        <div>
          <h2 className="text-lg font-semibold text-slate-900">{title}</h2>
          <p className="mt-1 text-sm text-slate-600">{subtitle}</p>
        </div>

        <div className="flex items-center gap-2">
          <label htmlFor="report-date-picker" className="text-xs font-medium text-slate-600">
            Reference date
          </label>
          <input
            id="report-date-picker"
            type="date"
            value={selectedDate}
            onChange={(e) => setSelectedDate(e.target.value)}
            className="rounded-xl border border-slate-300 bg-white px-3 py-1.5 text-sm text-slate-900 focus:border-sky-500 focus:outline-none focus:ring-2 focus:ring-sky-500/20"
          />
        </div>
      </div>

      <div className="mt-5 flex flex-wrap items-center justify-between gap-3 border-b border-slate-200 pb-4">
        <div className="inline-flex rounded-xl bg-slate-100 p-1" role="tablist">
          {REPORT_TABS.map((tab) => {
            const isActive = activeTab === tab.id;
            return (
              <button
                key={tab.id}
                type="button"
                role="tab"
                aria-selected={isActive}
                onClick={() => setActiveTab(tab.id)}
                className={`rounded-lg px-3.5 py-1.5 text-sm font-medium transition ${
                  isActive
                    ? 'bg-white text-sky-700 shadow-xs'
                    : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                {tab.label}
              </button>
            );
          })}
        </div>

        {dateRangeLabel && (
          <span className="inline-flex items-center rounded-full bg-sky-50 px-3 py-1 text-xs font-medium text-sky-700 ring-1 ring-sky-200">
            {dateRangeLabel}
          </span>
        )}
      </div>

      {error && (
        <div
          role="alert"
          className="mt-4 rounded-xl bg-rose-50 px-4 py-3 text-sm text-rose-700 ring-1 ring-rose-200"
        >
          {error}
        </div>
      )}

      <div className="mt-5">
        <ReportSummaryCards report={report} loading={loading} />
      </div>

      {!loading && report && report.totalReadings === 0 && (
        <p className="mt-4 rounded-xl bg-slate-50 p-4 text-sm text-slate-600">
          {report.message || 'No glucose readings found for this period.'}
        </p>
      )}

      {!loading && activeTab === 'daily' && report?.readings?.length > 0 && (
        <div className="mt-5 overflow-x-auto">
          <h3 className="mb-2 text-xs font-semibold uppercase tracking-wider text-slate-500">
            Daily Slot Breakdown
          </h3>
          <table className="min-w-full divide-y divide-slate-200 text-sm">
            <thead>
              <tr className="text-left text-xs font-semibold uppercase tracking-wider text-slate-500">
                <th className="py-2.5 pr-4">Time Slot</th>
                <th className="py-2.5 pr-4">Glucose Value</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {report.readings.map((reading) => (
                <tr key={reading.id}>
                  <td className="py-2.5 pr-4 text-slate-700">
                    {SLOT_LABELS[reading.timeSlot] || reading.timeSlot}
                  </td>
                  <td className="py-2.5 pr-4 font-semibold text-slate-900">
                    {reading.value} mg/dL
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </div>
  );
}
