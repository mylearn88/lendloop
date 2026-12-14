"use client";
import { useState, type FormEvent } from "react";
import { CATEGORIES, CONDITIONS, validateToolInput } from "@/lib/domain";
import { ErrorState } from "./states";

export interface ToolFormValues { name: string; category: string; condition: string; description: string }

export default function ToolForm({ initial, submitLabel, onSubmit }: {
  initial?: ToolFormValues;
  submitLabel: string;
  onSubmit: (values: ToolFormValues) => Promise<void>;
}) {
  const [values, setValues] = useState<ToolFormValues>(initial ?? { name: "", category: "power tools", condition: "good", description: "" });
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  async function handle(event: FormEvent) {
    event.preventDefault();
    const errors = validateToolInput(values);
    if (errors.length) { setError(errors.join(" ")); return; }
    setBusy(true); setError("");
    try { await onSubmit(values); if (!initial) setValues({ name: "", category: "power tools", condition: "good", description: "" }); }
    catch (e) { setError(e instanceof Error ? e.message : "Something went wrong."); }
    finally { setBusy(false); }
  }
  return (
    <form onSubmit={handle} className="space-y-3">
      {error ? <ErrorState message={error} /> : null}
      <label className="block text-sm font-semibold">Tool name
        <input className="input mt-1" value={values.name} onChange={(e) => setValues({ ...values, name: e.target.value })} placeholder="Cordless drill" required />
      </label>
      <div className="grid gap-3 sm:grid-cols-2">
        <label className="block text-sm font-semibold">Category
          <select className="input mt-1 capitalize" value={values.category} onChange={(e) => setValues({ ...values, category: e.target.value })}>
            {CATEGORIES.map((c) => <option key={c} value={c}>{c}</option>)}
          </select>
        </label>
        <label className="block text-sm font-semibold">Condition
          <select className="input mt-1 capitalize" value={values.condition} onChange={(e) => setValues({ ...values, condition: e.target.value })}>
            {CONDITIONS.map((c) => <option key={c} value={c}>{c}</option>)}
          </select>
        </label>
      </div>
      <label className="block text-sm font-semibold">Description
        <textarea className="input mt-1" rows={3} value={values.description} onChange={(e) => setValues({ ...values, description: e.target.value })} placeholder="What is included, any quirks…" />
      </label>
      <button className="btn" type="submit" disabled={busy}>{busy ? "Saving…" : submitLabel}</button>
    </form>
  );
}
