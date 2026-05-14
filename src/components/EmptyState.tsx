interface EmptyStateProps {
  title: string;
  hint?: string;
  emoji?: string;
}

export function EmptyState({ title, hint, emoji = '💧' }: EmptyStateProps) {
  return (
    <div className="card text-center py-10 text-slate-500">
      <div className="text-4xl mb-2">{emoji}</div>
      <div className="font-semibold text-slate-700">{title}</div>
      {hint && <div className="text-sm mt-1">{hint}</div>}
    </div>
  );
}
