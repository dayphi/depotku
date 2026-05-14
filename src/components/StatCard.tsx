interface StatCardProps {
  label: string;
  value: string | number;
  hint?: string;
  tone?: 'default' | 'positive' | 'warning' | 'danger' | 'brand';
}

const TONE_MAP: Record<NonNullable<StatCardProps['tone']>, string> = {
  default: 'border-slate-200',
  positive: 'border-emerald-300 bg-emerald-50',
  warning: 'border-amber-300 bg-amber-50',
  danger: 'border-red-300 bg-red-50',
  brand: 'border-brand-300 bg-brand-50',
};

export function StatCard({ label, value, hint, tone = 'default' }: StatCardProps) {
  return (
    <div className={`stat-card border ${TONE_MAP[tone]}`}>
      <div className="stat-label">{label}</div>
      <div className="stat-value">{value}</div>
      {hint && <div className="text-xs text-slate-500">{hint}</div>}
    </div>
  );
}
