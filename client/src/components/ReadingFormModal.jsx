import { useEffect, useRef } from 'react';
import { TIME_SLOTS } from '../utils/glucose.js';

export default function ReadingFormModal({
  isOpen,
  editingId,
  form,
  todayStr,
  submitting,
  error,
  onChange,
  onClose,
  onSubmit,
}) {
  const valueInputRef = useRef(null);

  useEffect(() => {
    if (!isOpen) return undefined;

    const timer = setTimeout(() => {
      valueInputRef.current?.focus();
    }, 0);

    const handleKeyDown = (e) => {
      if (e.key === 'Escape' && !submitting) {
        onClose();
      }
    };

    window.addEventListener('keydown', handleKeyDown);
    return () => {
      clearTimeout(timer);
      window.removeEventListener('keydown', handleKeyDown);
    };
  }, [isOpen, submitting, onClose]);

  if (!isOpen) return null;

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 p-4 backdrop-blur-[1px]"
      role="dialog"
      aria-modal="true"
      aria-labelledby="reading-modal-title"
      onClick={() => !submitting && onClose()}
    >
      <div
        className="w-full max-w-md rounded-2xl bg-white p-6 shadow-xl ring-1 ring-slate-200 sm:p-7"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-start justify-between gap-3">
          <div>
            <h2 id="reading-modal-title" className="text-lg font-semibold text-slate-900">
              {editingId ? 'Edit Glucose Reading' : 'Add Reading'}
            </h2>
            <p className="mt-1 text-sm text-slate-600">
              Whole number between 40 and 600 mg/dL (up to 4 readings per day, 1 per slot).
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            disabled={submitting}
            aria-label="Close modal"
            className="rounded-lg p-1.5 text-slate-400 transition hover:bg-slate-100 hover:text-slate-600 disabled:opacity-50"
          >
            ✕
          </button>
        </div>

        {error && (
          <div
            role="alert"
            className="mt-4 rounded-xl bg-rose-50 px-4 py-3 text-sm text-rose-700 ring-1 ring-rose-200"
          >
            {error}
          </div>
        )}

        <form onSubmit={onSubmit} noValidate className="mt-5 space-y-4">
          <div>
            <label htmlFor="reading-date" className="block text-sm font-medium text-slate-700">
              Date
            </label>
            <input
              id="reading-date"
              type="date"
              max={todayStr}
              value={form.date}
              onChange={(e) => onChange('date', e.target.value)}
              className="mt-1.5 block w-full rounded-xl border border-slate-300 bg-white px-3.5 py-2 text-sm text-slate-900 focus:border-sky-500 focus:outline-none focus:ring-2 focus:ring-sky-500/20"
            />
          </div>

          <div>
            <label htmlFor="reading-slot" className="block text-sm font-medium text-slate-700">
              Time slot
            </label>
            <select
              id="reading-slot"
              value={form.timeSlot}
              onChange={(e) => onChange('timeSlot', e.target.value)}
              className="mt-1.5 block w-full rounded-xl border border-slate-300 bg-white px-3.5 py-2 text-sm text-slate-900 focus:border-sky-500 focus:outline-none focus:ring-2 focus:ring-sky-500/20"
            >
              {TIME_SLOTS.map((slot) => (
                <option key={slot.value} value={slot.value}>
                  {slot.label}
                </option>
              ))}
            </select>
          </div>

          <div>
            <label htmlFor="reading-value" className="block text-sm font-medium text-slate-700">
              Glucose value (mg/dL)
            </label>
            <input
              ref={valueInputRef}
              id="reading-value"
              type="number"
              step="1"
              placeholder="e.g. 115"
              value={form.value}
              onChange={(e) => onChange('value', e.target.value)}
              className="mt-1.5 block w-full rounded-xl border border-slate-300 bg-white px-3.5 py-2 text-sm text-slate-900 focus:border-sky-500 focus:outline-none focus:ring-2 focus:ring-sky-500/20"
            />
          </div>

          <div className="flex items-center justify-end gap-3 pt-2">
            <button
              type="button"
              onClick={onClose}
              disabled={submitting}
              className="rounded-xl border border-slate-300 bg-white px-4 py-2 text-sm font-medium text-slate-700 transition hover:bg-slate-50 disabled:cursor-not-allowed disabled:opacity-60"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={submitting}
              className="rounded-xl bg-sky-600 px-4 py-2 text-sm font-semibold text-white transition hover:bg-sky-700 disabled:cursor-not-allowed disabled:opacity-60"
            >
              {submitting ? 'Saving...' : editingId ? 'Update reading' : 'Save reading'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
