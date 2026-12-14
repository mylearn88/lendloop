import Dashboard from "@/components/Dashboard";
export default function DashboardPage() {
  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-3xl font-extrabold">Dashboard</h1>
        <p className="mt-1 text-sm text-slate-600">Borrow tools, manage your listings, and decide incoming requests.</p>
      </div>
      <Dashboard />
    </div>
  );
}
