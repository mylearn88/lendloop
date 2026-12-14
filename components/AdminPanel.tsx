"use client";
import { useState } from "react";
import { useMutation, useQuery } from "convex/react";
import { anyApi } from "convex/server";
import { liveMode } from "@/lib/config";
import RequestList, { type RequestView } from "./RequestList";
import { EmptyState, ErrorState, LoadingState, SuccessState } from "./states";

interface AdminUser { _id: string; displayName: string; role: string; trustedLender: boolean }

function LiveAdmin() {
  const loans = useQuery(anyApi.requests.listAllForAdmin, {}) as RequestView[] | undefined;
  const users = useQuery(anyApi.users.listUsersForAdmin, {}) as AdminUser[] | undefined;
  const setTrusted = useMutation(anyApi.users.setTrustedLender);
  const [message, setMessage] = useState("");
  const [error, setError] = useState("");
  if (loans === undefined || users === undefined) return <LoadingState label="Loading admin view…" />;
  return (
    <div className="space-y-10">
      {message ? <SuccessState message={message} /> : null}
      {error ? <ErrorState message={error} /> : null}
      <RequestList title="All loans" requests={loans} emptyBody="No borrow requests have been made yet." />
      <section className="space-y-3">
        <h2 className="text-xl font-extrabold">Trusted Lenders</h2>
        {!users.length ? <EmptyState title="No users yet" body="Users appear after their first sign-in." /> : users.map((u) => (
          <div key={u._id} className="card flex flex-wrap items-center justify-between gap-3">
            <div>
              <p className="font-bold">{u.displayName}</p>
              <p className="text-sm capitalize text-slate-600">{u.role}{u.trustedLender ? " · Trusted Lender" : ""}</p>
            </div>
            <button type="button" className="btn-secondary" onClick={async () => {
              setError(""); setMessage("");
              try { await setTrusted({ userId: u._id, trustedLender: !u.trustedLender }); setMessage("Trusted Lender status updated."); }
              catch (e) { setError(e instanceof Error ? e.message : "Update failed."); }
            }}>{u.trustedLender ? "Remove Trusted Lender" : "Mark Trusted Lender"}</button>
          </div>
        ))}
      </section>
    </div>
  );
}

function DemoAdmin() {
  const today = new Date().toISOString().slice(0, 10);
  const [users, setUsers] = useState<AdminUser[]>([
    { _id: "u1", displayName: "Demo neighbour", role: "user", trustedLender: true },
    { _id: "u2", displayName: "Demo borrower", role: "user", trustedLender: false },
  ]);
  const loans: RequestView[] = [
    { _id: "loan-1", toolName: "Stand mixer", borrowerName: "Demo borrower", ownerName: "Demo neighbour", startDate: today, endDate: today, status: "overdue", trustedLender: true, reminderSentAt: Date.parse(today) - 86_400_000 },
    { _id: "loan-2", toolName: "Tile cutter", borrowerName: "Demo neighbour", ownerName: "You", startDate: today, endDate: today, status: "pending" },
  ];
  return (
    <div className="space-y-10">
      <ErrorState message="Demo mode: admin actions update local sample data only. In live mode every admin function checks the server-side role in Convex." />
      <RequestList title="All loans" requests={loans} emptyBody="No borrow requests have been made yet." />
      <section className="space-y-3">
        <h2 className="text-xl font-extrabold">Trusted Lenders</h2>
        {users.map((u) => (
          <div key={u._id} className="card flex flex-wrap items-center justify-between gap-3">
            <div>
              <p className="font-bold">{u.displayName}</p>
              <p className="text-sm capitalize text-slate-600">{u.role}{u.trustedLender ? " · Trusted Lender" : ""}</p>
            </div>
            <button type="button" className="btn-secondary"
              onClick={() => setUsers((prev) => prev.map((x) => x._id === u._id ? { ...x, trustedLender: !x.trustedLender } : x))}>
              {u.trustedLender ? "Remove Trusted Lender" : "Mark Trusted Lender"}
            </button>
          </div>
        ))}
      </section>
    </div>
  );
}

export default function AdminPanel() {
  return liveMode ? <LiveAdmin /> : <DemoAdmin />;
}
