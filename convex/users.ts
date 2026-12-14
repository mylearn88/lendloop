import { mutationGeneric, queryGeneric } from "convex/server";
import { v } from "convex/values";
import { requireUser, requireAdmin, audit } from "./helpers";

/** Create/update the local user record from the verified Clerk identity. Role is server-owned. */
export const syncCurrentUser = mutationGeneric({
  args: {},
  handler: async (ctx: any) => {
    const identity = await ctx.auth.getUserIdentity();
    if (!identity) throw new Error("You must be signed in.");
    const existing = await ctx.db
      .query("users")
      .withIndex("by_clerk_id", (q: any) => q.eq("clerkId", identity.subject))
      .unique();
    const email = identity.email ?? "";
    const displayName = identity.name ?? identity.nickname ?? "Neighbour";
    if (existing) {
      await ctx.db.patch(existing._id, { email, displayName });
      return existing._id;
    }
    // First user is NOT auto-admin. Promote admins manually in the Convex dashboard.
    return await ctx.db.insert("users", {
      clerkId: identity.subject, email, displayName,
      role: "user", trustedLender: false, createdAt: Date.now(),
    });
  },
});

export const me = queryGeneric({
  args: {},
  handler: async (ctx: any) => {
    const identity = await ctx.auth.getUserIdentity();
    if (!identity) return null;
    return await ctx.db
      .query("users")
      .withIndex("by_clerk_id", (q: any) => q.eq("clerkId", identity.subject))
      .unique();
  },
});

export const setTrustedLender = mutationGeneric({
  args: { userId: v.id("users"), trustedLender: v.boolean() },
  handler: async (ctx: any, args: any) => {
    const admin = await requireAdmin(ctx);
    const target = await ctx.db.get(args.userId);
    if (!target) throw new Error("User not found.");
    await ctx.db.patch(args.userId, { trustedLender: args.trustedLender });
    await audit(ctx, admin._id, args.trustedLender ? "user.trusted_lender_on" : "user.trusted_lender_off", "user", String(args.userId));
    return { ok: true };
  },
});

export const listUsersForAdmin = queryGeneric({
  args: {},
  handler: async (ctx: any) => {
    await requireAdmin(ctx);
    const users = await ctx.db.query("users").collect();
    return users.map((u: any) => ({ _id: u._id, displayName: u.displayName, role: u.role, trustedLender: u.trustedLender }));
  },
});
