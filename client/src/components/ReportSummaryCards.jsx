export default function ReportSummaryCards({ report, loading = false }) {
  const formatMetric = (val, suffix = '') => {
    if (loading) return '...';
    if (val === null || val === undefined) return '—';
    return suffix ? `${val} ${suffix}` : String(val);
  };

  const averageDisplay =
    !loading && report?.average !== null && report?.average !== undefined
      ? `${Number(report.average).toFixed(1)} mg/dL`
      : formatMetric(report?.average);

  const items = [
    {
      label: 'Highest Reading',
      value: formatMetric(report?.highest, 'mg/dL'),
      accent: 'text-sky-700',
    },
    {
      label: 'Lowest Reading',
      value: formatMetric(report?.lowest, 'mg/dL'),
      accent: 'text-slate-900',
    },
    {
      label: 'Average Reading',
      value: averageDisplay,
      accent: 'text-sky-700',
    },
    {
      label: 'Total Readings',
      value: loading ? '...' : String(report?.totalReadings ?? 0),
      accent: 'text-slate-900',
    },
  ];

  return (
    <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
      {items.map((item) => (
        <div
          key={item.label}
          className="rounded-xl border border-slate-200/80 bg-slate-50/70 p-4"
        >
          <p className="text-xs font-medium uppercase tracking-wider text-slate-500">
            {item.label}
          </p>
          <p className={`mt-2 text-2xl font-bold tracking-tight ${item.accent}`}>{item.value}</p>
        </div>
      ))}
    </div>
  );
}
