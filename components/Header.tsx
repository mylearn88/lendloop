"use client";
import Link from "next/link";
import { SignInButton, SignUpButton, UserButton, useAuth } from "@clerk/nextjs";
import { clerkConfigured } from "@/lib/config";

function AuthControls() {
  const { isSignedIn, isLoaded } = useAuth();
  if (!isLoaded) return <span className="text-sm text-slate-500">Loading…</span>;
  if (isSignedIn) {
    return (
      <div className="flex items-center gap-3">
        <Link className="text-sm font-semibold text-teal-800 hover:underline" href="/dashboard">Dashboard</Link>
        <Link className="text-sm font-semibold text-teal-800 hover:underline" href="/admin">Admin</Link>
        <UserButton />
      </div>
    );
  }
  return (
    <div className="flex items-center gap-2">
      <SignInButton mode="modal"><button className="btn-secondary" type="button">Sign in to lend or borrow</button></SignInButton>
      <SignUpButton mode="modal"><button className="btn" type="button">Join</button></SignUpButton>
    </div>
  );
}

export default function Header() {
  return (
    <header className="border-b border-slate-200 bg-white">
      <div className="mx-auto flex max-w-6xl flex-wrap items-center justify-between gap-3 px-4 py-4 sm:px-6">
        <Link href="/" className="text-xl font-extrabold tracking-tight text-slate-900">
          LendLoop <span className="text-teal-700">·</span>
          <span className="ml-2 hidden text-sm font-medium text-slate-500 sm:inline">Borrow what you need. Lend what you don’t.</span>
        </Link>
        {clerkConfigured ? <AuthControls /> : (
          <div className="flex items-center gap-3">
            <Link className="text-sm font-semibold text-teal-800 hover:underline" href="/dashboard">Dashboard (demo)</Link>
            <Link className="text-sm font-semibold text-teal-800 hover:underline" href="/admin">Admin (demo)</Link>
            <span className="badge-amber">Demo mode: add Clerk + Convex keys</span>
          </div>
        )}
      </div>
    </header>
  );
}
