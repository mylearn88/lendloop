"use client";
import { useEffect, useState } from "react";
import { useMutation, useQuery } from "convex/react";
import { anyApi } from "convex/server";
import { liveMode } from "@/lib/config";
import { validateDateRange } from "@/lib/domain";
import { DEMO_TOOLS } from "@/lib/demo-data";
import ToolForm, { type ToolFormValues } from "./ToolForm";
import RequestList, { type RequestView } from "./RequestList";
import { EmptyState, ErrorState, LoadingState, StatusBadge, SuccessState } from "./states";

interface MemberTool {
  _id: string; name: string; category: string; condition: string; description: string;
  status: string; isMine?: boolean; ownerDisplayName?: string; trustedLender?: boolean;
}

function BorrowForm({ tool, onRequest }: { tool: MemberTool; onRequest: (toolId: string, start: string, end: string) => Promise<void> }) {
  const today = new Date().toISOString().slice(0, 10);
  const [start, setStart] = useState(today);
  const [end, setEnd] = useState(today);
  const [error, setError] = useState("");
  const [done, setDone] = useState(false);
  const [busy, setBusy] = useState(false);
  async function submit() {
    const errors = validateDateRange(start, end, today);
    if (errors.length) { setError(errors.join(" ")); return; }
    setBusy(true); setError("");
    try { await onRequest(tool._id, start, end); setDone(true); }
    catch (e) { setError(e instanceof Error ? e.message : "Request failed."); }
    finally { setBusy(false); }
  }
  if (done) return <SuccessState message={`Request sent for ${tool.name}. The owner can approve or decline it.`} />;
  return (
    <div className="mt-4 space-y-2">
      {error ? <ErrorState message={error} /> : null}
      <div className="grid gap-2 sm:grid-cols-[1fr_1fr_auto]">
        <label className="text-xs font-semibold text-slate-600">From
          <input type="date" className="input mt-1" value={start} min={today} onChange={(e) => setStart(e.target.value)} />
        </label>
        <label className="text-xs font-semibold text-slate-600">To
          <input type="date" className="input mt-1" value={end} min={start} onChange={(e) => setEnd(e.target.value)} />
        </label>
        <button type="button" className="btn self-end" disabled={busy} onClick={submit}>{busy ? "Sending…" : "Request borrow"}</button>
      </div>
    </div>
  );
}

function MemberTools({ tools, onRequest }: { tools: MemberTool[]; onRequest: (id: string, s: string, e: string) => Promise<void> }) {
  const borrowable = tools.filter((t) => !t.isMine);
  return (
    <section className="space-y-3">
      <h2 className="text-xl font-extrabold">Borrow from neighbours</h2>
      {!borrowable.length ? <EmptyState title="No neighbour tools yet" body="When neighbours list tools, they will appear here." /> : (
        <div className="grid gap-4 lg:grid-cols-2">
          {borrowable.map((tool) => (
            <article key={tool._id} className="card">
              <div className="flex items-start justify-between gap-3">
                <div>
                  <h3 className="font-bold">{tool.name}</h3>
                  <p className="mt-1 text-sm capitalize text-slate-600">{tool.category} · {tool.condition} · {tool.ownerDisplayName ?? "Neighbour"}</p>
                  {tool.trustedLender ? <span className="badge mt-2">Trusted Lender</span> : null}
                </div>
                <StatusBadge status={tool.status} />
              </div>
              <p className="mt-2 text-sm text-slate-700">{tool.description}</p>
              <BorrowForm tool={tool} onRequest={onRequest} />
            </article>
          ))}
        </div>
      )}
    </section>
  );
}

function MyListings({ tools, onCreate, onUpdate, onRemove }: {
  tools: MemberTool[];
  onCreate: (v: ToolFormValues) => Promise<void>;
  onUpdate: (id: string, v: ToolFormValues) => Promise<void>;
  onRemove: (id: string) => Promise<void>;
}) {
  const [editing, setEditing] = useState<string | null>(null);
  const [message, setMessage] = useState("");
  const [error, setError] = useState("");
  async function run(fn: () => Promise<void>, ok: string) {
    setError(""); setMessage("");
    try { await fn(); setMessage(ok); } catch (e) { setError(e instanceof Error ? e.message : "Action failed."); }
  }
  return (
    <section className="space-y-4">
      <h2 className="text-xl font-extrabold">My listings</h2>
      {message ? <SuccessState message={message} /> : null}
      {error ? <ErrorState message={error} /> : null}
      <div className="card">
        <h3 className="mb-3 font-bold">List a tool</h3>
        <ToolForm submitLabel="Add listing" onSubmit={(v) => run(() => onCreate(v), "Listing added.")} />
      </div>
      {!tools.length ? <EmptyState title="You have not listed a tool yet" body="Add your first listing above." /> : tools.map((tool) => (
        <article key={tool._id} className="card">
          <div className="flex flex-wrap items-start justify-between gap-3">
            <div>
              <h3 className="font-bold">{tool.name}</h3>
              <p className="mt-1 text-sm capitalize text-slate-600">{tool.category} · {tool.condition}</p>
              <p className="mt-1 text-sm text-slate-700">{tool.description}</p>
            </div>
            <StatusBadge status={tool.status} />
          </div>
          <div className="mt-4 flex flex-wrap gap-2">
            <button type="button" className="btn-secondary" onClick={() => setEditing(editing === tool._id ? null : tool._id)}>
              {editing === tool._id ? "Cancel edit" : "Edit"}
            </button>
            <button type="button" className="btn-danger" onClick={() => run(() => onRemove(tool._id), "Listing removed.")}>Remove</button>
          </div>
          {editing === tool._id ? (
            <div className="mt-4 border-t border-slate-100 pt-4">
              <ToolForm initial={tool} submitLabel="Save changes"
                onSubmit={(v) => run(async () => { await onUpdate(tool._id, v); setEditing(null); }, "Listing updated.")} />
            </div>
          ) : null}
        </article>
      ))}
    </section>
  );
}

function LiveDashboard() {
  const syncUser = useMutation(anyApi.users.syncCurrentUser);
  const memberTools = useQuery(anyApi.tools.listForMembers, {}) as MemberTool[] | undefined;
  const myTools = useQuery(anyApi.tools.listMine, {}) as MemberTool[] | undefined;
  const myRequests = useQuery(anyApi.requests.listMine, {}) as RequestView[] | undefined;
  const incoming = useQuery(anyApi.requests.listIncoming, {}) as RequestView[] | undefined;
  const createTool = useMutation(anyApi.tools.create);
  const updateTool = useMutation(anyApi.tools.update);
  const removeTool = useMutation(anyApi.tools.remove);
  const createRequest = useMutation(anyApi.requests.create);
  const approve = useMutation(anyApi.requests.approve);
  const decline = useMutation(anyApi.requests.decline);
  const markReturned = useMutation(anyApi.requests.markReturned);
  const [syncError, setSyncError] = useState("");
  useEffect(() => { syncUser({}).catch((e) => setSyncError(e instanceof Error ? e.message : "Profile sync failed.")); }, [syncUser]);
  if (syncError) return <ErrorState message={syncError} />;
  if (!memberTools || !myTools || !myRequests || !incoming) return <LoadingState label="Loading your dashboard…" />;
  return (
    <div className="space-y-10">
      <MemberTools tools={memberTools} onRequest={async (toolId, startDate, endDate) => { await createRequest({ toolId, startDate, endDate }); }} />
      <MyListings tools={myTools}
        onCreate={async (v) => { await createTool(v); }}
        onUpdate={async (toolId, v) => { await updateTool({ toolId, ...v }); }}
        onRemove={async (toolId) => { await removeTool({ toolId }); }} />
      <RequestList title="My requests" requests={myRequests} emptyBody="Requests you send will appear here."
        actions={(r) => r.status === "approved" || r.status === "overdue"
          ? <button type="button" className="btn" onClick={() => markReturned({ requestId: r._id })}>Mark returned</button> : null} />
      <RequestList title="Incoming requests" requests={incoming} emptyBody="Requests for your tools will appear here."
        actions={(r) => (
          <>
            {r.status === "pending" ? <>
              <button type="button" className="btn" onClick={() => approve({ requestId: r._id })}>Approve</button>
              <button type="button" className="btn-secondary" onClick={() => decline({ requestId: r._id })}>Decline</button>
            </> : null}
            {r.status === "approved" || r.status === "overdue"
              ? <button type="button" className="btn" onClick={() => markReturned({ requestId: r._id })}>Mark returned</button> : null}
          </>
        )} />
    </div>
  );
}

function DemoDashboard() {
  const [tools, setTools] = useState<MemberTool[]>(DEMO_TOOLS.map((t) => ({ ...t, _id: t.id, ownerDisplayName: t.ownerName })));
  const [mine, setMine] = useState<MemberTool[]>([
    { _id: "mine-1", name: "Tile cutter", category: "power tools", condition: "good", description: "Manual tile cutter, 600mm.", status: "available", isMine: true },
  ]);
  const today = new Date().toISOString().slice(0, 10);
  const [myRequests, setMyRequests] = useState<RequestView[]>([
    { _id: "req-1", toolName: "Stand mixer", ownerName: "Demo neighbour", startDate: today, endDate: today, status: "approved", trustedLender: true },
  ]);
  const [incoming, setIncoming] = useState<RequestView[]>([
    { _id: "req-2", toolName: "Tile cutter", borrowerName: "Demo borrower", startDate: today, endDate: today, status: "pending" },
  ]);
  return (
    <div className="space-y-10">
      <ErrorState message="Demo mode: Clerk/Convex keys are not configured, so actions update local sample data only. Add keys per the README for the live backend." />
      <MemberTools tools={tools} onRequest={async (toolId, startDate, endDate) => {
        const tool = tools.find((t) => t._id === toolId);
        setMyRequests((prev) => [{ _id: `req-${Date.now()}`, toolName: tool?.name ?? "Tool", ownerName: tool?.ownerDisplayName, startDate, endDate, status: "pending" }, ...prev]);
      }} />
      <MyListings tools={mine}
        onCreate={async (v) => setMine((prev) => [{ _id: `mine-${Date.now()}`, ...v, status: "available", isMine: true }, ...prev])}
        onUpdate={async (id, v) => setMine((prev) => prev.map((t) => t._id === id ? { ...t, ...v } : t))}
        onRemove={async (id) => setMine((prev) => prev.filter((t) => t._id !== id))} />
      <RequestList title="My requests" requests={myRequests} emptyBody="Requests you send will appear here."
        actions={(r) => r.status === "approved" || r.status === "overdue"
          ? <button type="button" className="btn" onClick={() => setMyRequests((prev) => prev.map((x) => x._id === r._id ? { ...x, status: "returned" } : x))}>Mark returned</button> : null} />
      <RequestList title="Incoming requests" requests={incoming} emptyBody="Requests for your tools will appear here."
        actions={(r) => (
          <>
            {r.status === "pending" ? <>
              <button type="button" className="btn" onClick={() => setIncoming((prev) => prev.map((x) => x._id === r._id ? { ...x, status: "approved" } : x))}>Approve</button>
              <button type="button" className="btn-secondary" onClick={() => setIncoming((prev) => prev.map((x) => x._id === r._id ? { ...x, status: "declined" } : x))}>Decline</button>
            </> : null}
            {r.status === "approved" || r.status === "overdue"
              ? <button type="button" className="btn" onClick={() => setIncoming((prev) => prev.map((x) => x._id === r._id ? { ...x, status: "returned" } : x))}>Mark returned</button> : null}
          </>
        )} />
      <p className="hidden">{tools.length}</p>
    </div>
  );
}

export default function Dashboard() {
  return liveMode ? <LiveDashboard /> : <DemoDashboard />;
}
