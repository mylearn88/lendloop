"use client";
import { useState } from "react";
import Link from "next/link";
import { useQuery } from "convex/react";
import { anyApi } from "convex/server";
import { CATEGORIES } from "@/lib/domain";
import { DEMO_TOOLS } from "@/lib/demo-data";
import { liveMode } from "@/lib/config";
import { EmptyState, LoadingState, StatusBadge } from "./states";

interface PublicTool { _id?: string; id?: string; name: string; category: string; availability?: string; status?: string }

function ToolGrid({ tools }: { tools: PublicTool[] }) {
  if (!tools.length) return <EmptyState title="No tools in this category yet" body="Try another category, or sign in and list the first tool." />;
  return (
    <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
      {tools.map((tool) => (
        <article key={tool._id ?? tool.id ?? tool.name} className="card">
          <div className="flex items-start justify-between gap-3">
            <h3 className="font-bold">{tool.name}</h3>
            <StatusBadge status={tool.availability ?? tool.status ?? "available"} />
          </div>
          <p className="mt-2 text-sm capitalize text-slate-600">{tool.category}</p>
        </article>
      ))}
    </div>
  );
}

function CategoryFilter({ value, onChange }: { value: string; onChange: (v: string) => void }) {
  return (
    <div className="flex flex-wrap gap-2" role="group" aria-label="Filter by category">
      {["all", ...CATEGORIES].map((c) => (
        <button key={c} type="button" onClick={() => onChange(c)}
          className={value === c ? "btn capitalize" : "btn-secondary capitalize"}>{c}</button>
      ))}
    </div>
  );
}

function LiveCatalogue() {
  const [category, setCategory] = useState("all");
  const tools = useQuery(anyApi.tools.listPublic, category === "all" ? {} : { category }) as PublicTool[] | undefined;
  return (
    <div className="space-y-4">
      <CategoryFilter value={category} onChange={setCategory} />
      {tools === undefined ? <LoadingState label="Loading tools…" /> : <ToolGrid tools={tools} />}
    </div>
  );
}

function DemoCatalogue() {
  const [category, setCategory] = useState("all");
  const tools = DEMO_TOOLS.filter((t) => category === "all" || t.category === category)
    .map((t) => ({ id: t.id, name: t.name, category: t.category, availability: t.status === "available" ? "available" : "unavailable" }));
  return (
    <div className="space-y-4">
      <CategoryFilter value={category} onChange={setCategory} />
      <ToolGrid tools={tools} />
      <p className="text-xs text-slate-500">Demo catalogue shown because Clerk/Convex keys are not configured yet. Public view intentionally shows name, category, and availability only.</p>
    </div>
  );
}

export default function Catalogue() {
  return (
    <section className="space-y-5">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <h2 className="text-2xl font-extrabold">Available in the neighbourhood</h2>
          <p className="mt-1 text-sm text-slate-600">Browse freely. Sign in to lend a tool or request a borrow.</p>
        </div>
        <Link href="/dashboard" className="btn">Sign in to lend or borrow</Link>
      </div>
      {liveMode ? <LiveCatalogue /> : <DemoCatalogue />}
    </section>
  );
}
