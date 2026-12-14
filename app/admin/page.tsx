import AdminPanel from "@/components/AdminPanel";
export default function AdminPage() {
  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-3xl font-extrabold">Admin</h1>
        <p className="mt-1 text-sm text-slate-600">All loans and Trusted Lender management. Live mode enforces the admin role server-side in Convex.</p>
      </div>
      <AdminPanel />
    </div>
  );
}
