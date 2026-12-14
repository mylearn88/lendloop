import Catalogue from "@/components/Catalogue";

export default function HomePage() {
  return (
    <div className="space-y-10">
      <section className="rounded-3xl bg-slate-900 px-6 py-10 text-white sm:px-10">
        <p className="text-sm font-semibold uppercase tracking-widest text-teal-300">LendLoop</p>
        <h1 className="mt-3 max-w-2xl text-4xl font-extrabold leading-tight sm:text-5xl">
          Borrow what you need. Lend what you don’t.
        </h1>
        <p className="mt-4 max-w-2xl text-slate-200">
          A neighbourhood tool library with server-enforced roles, double-booking protection,
          and signed automation for request updates and overdue reminders.
        </p>
      </section>
      <Catalogue />
    </div>
  );
}
