import { validateDateRange, validateToolInput, assertTransition, hasBookingConflict } from "../lib/domain";
export { validateDateRange, validateToolInput, assertTransition, hasBookingConflict };

/** Resolve the signed-in Convex user from the Clerk identity. Never trust client-sent IDs/roles. */
export async function requireUser(ctx: any) {
  const identity = await ctx.auth.getUserIdentity();
  if (!identity) throw new Error("You must be signed in.");
  const user = await ctx.db
    .query("users")
    .withIndex("by_clerk_id", (q: any) => q.eq("clerkId", identity.subject))
    .unique();
  if (!user) throw new Error("Profile not synced yet. Please reload and try again.");
  return user;
}

export async function requireAdmin(ctx: any) {
  const user = await requireUser(ctx);
  if (user.role !== "admin") throw new Error("Admin access required.");
  return user;
}

export async function audit(ctx: any, actorId: any, action: string, entityType: string, entityId: string, metadata?: string) {
  await ctx.db.insert("auditLog", { actorId, action, entityType, entityId, metadata, createdAt: Date.now() });
}

export function todayIso(): string {
  return new Date().toISOString().slice(0, 10);
}
