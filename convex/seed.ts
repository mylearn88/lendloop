import { mutationGeneric } from "convex/server";
import { requireAdmin, audit } from "./helpers";

/** Demo seed for reviewers. Admin-only; creates demo tools owned by the admin. */
export const seedDemoTools = mutationGeneric({
  args: {},
  handler: async (ctx: any) => {
    const admin = await requireAdmin(ctx);
    const existing = await ctx.db.query("tools").withIndex("by_owner", (q: any) => q.eq("ownerId", admin._id)).collect();
    if (existing.length) return { seeded: 0, reason: "admin already has listings" };
    const demo = [
      { name: "Cordless drill", category: "power tools", condition: "excellent", description: "18V drill with two batteries and bit set." },
      { name: "Extension ladder", category: "garden", condition: "good", description: "3.5m aluminium ladder." },
      { name: "Stand mixer", category: "kitchen", condition: "excellent", description: "5L stand mixer with whisk and hook." },
      { name: "Four-person tent", category: "camping", condition: "good", description: "Waterproof tent, footprint included." },
      { name: "Pressure washer", category: "cleaning", condition: "fair", description: "Works well; short hose." },
    ];
    const now = Date.now();
    for (const tool of demo) {
      await ctx.db.insert("tools", { ownerId: admin._id, ...tool, status: "available", createdAt: now, updatedAt: now });
    }
    await audit(ctx, admin._id, "demo.seeded", "tool", "seed");
    return { seeded: demo.length };
  },
});
