"use client";
import { EmptyState, StatusBadge } from "./states";

export interface RequestView {
  _id: string; toolName: string; borrowerName?: string; ownerName?: string;
  startDate: string; endDate: string; status: string; trustedLender?: boolean;
  reminderSentAt?: number;
}

function reminderLabel(sentAt?: number): string | null {
  if (!sentAt) return null;
  const days = Math.floor((Date.now() - sentAt) / 86_400_000);
  return days <= 0 ? "Reminder sent today" : `Reminder sent ${days} day${days === 1 ? "" : "s"} ago`;
}

export default function RequestList({ title, requests, emptyBody, actions }: {
  title: string;
  requests: RequestView[];
  emptyBody: string;
  actions?: (request: RequestView) => React.ReactNode;
}) {
  return (
    <section className="space-y-3">
      <h2 className="text-xl font-extrabold">{title}</h2>
      {!requests.length ? <EmptyState title="Nothing here yet" body={emptyBody} /> : (
        <div className="space-y-3">
          {requests.map((r) => (
            <article key={r._id} className="card">
              <div className="flex flex-wrap items-start justify-between gap-3">
                <div>
                  <h3 className="font-bold">{r.toolName}</h3>
                  <p className="mt-1 text-sm text-slate-600">
                    {r.startDate} → {r.endDate}
                    {r.borrowerName ? ` · Borrower: ${r.borrowerName}` : ""}
                    {r.ownerName ? ` · Owner: ${r.ownerName}` : ""}
                  </p>
                  <div className="mt-2 flex flex-wrap gap-2">
                    {r.trustedLender ? <span className="badge">Trusted Lender</span> : null}
                    {reminderLabel(r.reminderSentAt) ? <span className="badge-amber">{reminderLabel(r.reminderSentAt)}</span> : null}
                  </div>
                </div>
                <StatusBadge status={r.status} />
              </div>
              {actions ? <div className="mt-4 flex flex-wrap gap-2">{actions(r)}</div> : null}
            </article>
          ))}
        </div>
      )}
    </section>
  );
}
