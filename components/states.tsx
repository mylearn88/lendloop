export function LoadingState({ label = "Loading…" }: { label?: string }) {
  return <div className="card text-sm text-slate-600" role="status">{label}</div>;
}
export function EmptyState({ title, body }: { title: string; body: string }) {
  return (
    <div className="card text-center">
      <p className="font-semibold">{title}</p>
      <p className="mt-1 text-sm text-slate-600">{body}</p>
    </div>
  );
}
export function ErrorState({ message }: { message: string }) {
  return <div className="rounded-2xl border border-red-200 bg-red-50 p-4 text-sm text-red-800" role="alert">{message}</div>;
}
export function SuccessState({ message }: { message: string }) {
  return <div className="rounded-2xl border border-teal-200 bg-teal-50 p-4 text-sm text-teal-900" role="status">{message}</div>;
}
export function StatusBadge({ status }: { status: string }) {
  const cls = status === "approved" || status === "available" ? "badge"
    : status === "pending" || status === "overdue" ? "badge-amber" : "badge-slate";
  return <span className={cls}>{status.replaceAll("_", " ")}</span>;
}
