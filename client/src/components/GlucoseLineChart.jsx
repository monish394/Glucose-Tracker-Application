import {
  CartesianGrid,
  Line,
  LineChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import { SLOT_LABELS, sortReadingsChronologically } from '../utils/glucose.js';

function CustomTooltip({ active, payload }) {
  if (!active || !Array.isArray(payload) || payload.length === 0) {
    return null;
  }

  const point = payload[0]?.payload;
  if (!point) return null;

  return (
    <div className="rounded-xl border border-slate-200 bg-white px-3.5 py-2.5 text-xs shadow-sm">
      <p className="font-semibold text-slate-900">{point.date}</p>
      <p className="mt-0.5 text-slate-600">{point.slotLabel}</p>
      <p className="mt-1 font-bold text-sky-700">{point.value} mg/dL</p>
    </div>
  );
}

export default function GlucoseLineChart({
  readings = [],
  monthLabel,
  loading = false,
  error = '',
  selectedMonth,
  onMonthChange,
}) {
  const chartData = sortReadingsChronologically(readings).map((reading) => {
    const dateStr = String(reading.date).slice(0, 10);
    return {
      pointKey: `${dateStr}|${reading.timeSlot}`,
      date: dateStr,
      slotLabel: SLOT_LABELS[reading.timeSlot] || reading.timeSlot,
      value: reading.value,
    };
  });

  return (
    <div className="rounded-2xl bg-white p-6 shadow-sm ring-1 ring-slate-200 sm:p-8">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h2 className="text-lg font-semibold text-slate-900">Monthly Glucose Trend</h2>
          <p className="mt-1 text-sm text-slate-600">
            Actual recorded readings{monthLabel ? ` for ${monthLabel}` : ''}, including multiple
            time slots per day.
          </p>
        </div>

        {onMonthChange && (
          <div className="flex items-center gap-2">
            <label htmlFor="chart-month-picker" className="text-xs font-medium text-slate-600">
              Month
            </label>
            <input
              id="chart-month-picker"
              type="month"
              value={selectedMonth}
              onChange={(e) => onMonthChange(e.target.value)}
              className="rounded-xl border border-slate-300 bg-white px-3 py-1.5 text-sm text-slate-900 focus:border-sky-500 focus:outline-none focus:ring-2 focus:ring-sky-500/20"
            />
          </div>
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

      {loading ? (
        <div className="mt-6 flex h-72 items-center justify-center rounded-xl bg-slate-50 text-sm text-slate-500">
          Loading glucose chart...
        </div>
      ) : chartData.length === 0 ? (
        <div className="mt-6 flex h-56 items-center justify-center rounded-xl bg-slate-50 px-4 text-center text-sm text-slate-600">
          No glucose readings recorded for {monthLabel || 'the selected month'}.
        </div>
      ) : (
        <div className="mt-6 h-80 w-full">
          <ResponsiveContainer width="100%" height="100%">
            <LineChart data={chartData} margin={{ top: 10, right: 20, left: 4, bottom: 20 }}>
              <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" />
              <XAxis
                dataKey="pointKey"
                tickFormatter={(val) => String(val).slice(5, 10)}
                tick={{ fontSize: 12, fill: '#475569' }}
                stroke="#cbd5e1"
                label={{
                  value: 'Date (MM-DD)',
                  position: 'insideBottom',
                  offset: -12,
                  style: { fontSize: 12, fill: '#64748b' },
                }}
              />
              <YAxis
                domain={['auto', 'auto']}
                tick={{ fontSize: 12, fill: '#475569' }}
                stroke="#cbd5e1"
                label={{
                  value: 'mg/dL',
                  angle: -90,
                  position: 'insideLeft',
                  style: { fontSize: 12, fill: '#64748b' },
                }}
              />
              <Tooltip content={<CustomTooltip />} />
              <Line
                type="monotone"
                dataKey="value"
                stroke="#0284c7"
                strokeWidth={2}
                dot={{ r: 4, fill: '#0284c7', stroke: '#ffffff', strokeWidth: 1.5 }}
                activeDot={{ r: 6, fill: '#0369a1' }}
                isAnimationActive={false}
              />
            </LineChart>
          </ResponsiveContainer>
        </div>
      )}
    </div>
  );
}
