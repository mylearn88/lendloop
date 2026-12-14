import { mutationGeneric, queryGeneric } from "convex/server";
import { v } from "convex/values";
import { requireUser, audit } from "./helpers";
import { validateToolInput, toPublicTool } from "../lib/domain";

/** Public catalogue: name, category, availability only. No owner data, no description. */
export const listPublic = queryGeneric({
  args: { category: v.optional(v.string()) },
  handler: async (ctx: any, args: any) => {
    const tools = args.category
      ? await ctx.db.query("tools").withIndex("by_category", (q: any) => q.eq("category", args.category)).collect()
      : await ctx.db.query("tools").collect();
    return tools.filter((t: any) => t.status !== "removed").map((t: any) => ({ _id: t._id, ...toPublicTool(t) }));
  },
});

/** Authenticated catalogue with the fields needed to request a borrow. */
export const listForMembers = queryGeneric({
  args: { category: v.optional(v.string()) },
  handler: async (ctx: any, args: any) => {
    const me = await requireUser(ctx);
    const tools = args.category
      ? await ctx.db.query("tools").withIndex("by_category", (q: any) => q.eq("category", args.category)).collect()
      : await ctx.db.query("tools").collect();
    const visible = tools.filter((t: any) => t.status !== "removed");
    const owners = new Map<string, any>();
    for (const t of visible) {
      if (!owners.has(String(t.ownerId))) owners.set(String(t.ownerId), await ctx.db.get(t.ownerId));
    }
    return visible.map((t: any) => ({
      _id: t._id, name: t.name, category: t.category, condition: t.condition,
      description: t.description, status: t.status,
      isMine: String(t.ownerId) === String(me._id),
      ownerDisplayName: owners.get(String(t.ownerId))?.displayName ?? "Neighbour",
      trustedLender: owners.get(String(t.ownerId))?.trustedLender ?? false,
    }));
  },
});

export const listMine = queryGeneric({
  args: {},
  handler: async (ctx: any) => {
    const me = await requireUser(ctx);
    const tools = await ctx.db.query("tools").withIndex("by_owner", (q: any) => q.eq("ownerId", me._id)).collect();
    return tools.filter((t: any) => t.status !== "removed");
  },
});

const toolArgs = {
  name: v.string(), category: v.string(), condition: v.string(), description: v.string(),
};

export const create = mutationGeneric({
  args: toolArgs,
  handler: async (ctx: any, args: any) => {
    const me = await requireUser(ctx);
    const errors = validateToolInput(args);
    if (errors.length) throw new Error(errors.join(" "));
    const now = Date.now();
    const id = await ctx.db.insert("tools", {
      ownerId: me._id, name: args.name.trim(), category: args.category,
      condition: args.condition, description: args.description.trim(),
      status: "available", createdAt: now, updatedAt: now,
    });
    await audit(ctx, me._id, "tool.created", "tool", String(id));
    return id;
  },
});

export const update = mutationGeneric({
  args: { toolId: v.id("tools"), ...toolArgs },
  handler: async (ctx: any, args: any) => {
    const me = await requireUser(ctx);
    const tool = await ctx.db.get(args.toolId);
    if (!tool || tool.status === "removed") throw new Error("Tool not found.");
    if (String(tool.ownerId) !== String(me._id)) throw new Error("You can only edit your own listings.");
    const errors = validateToolInput(args);
    if (errors.length) throw new Error(errors.join(" "));
    await ctx.db.patch(args.toolId, {
      name: args.name.trim(), category: args.category, condition: args.condition,
      description: args.description.trim(), updatedAt: Date.now(),
    });
    await audit(ctx, me._id, "tool.updated", "tool", String(args.toolId));
    return { ok: true };
  },
});

/** Owner can remove own listing; admin can remove any listing. Soft-delete for auditability. */
export const remove = mutationGeneric({
  args: { toolId: v.id("tools") },
  handler: async (ctx: any, args: any) => {
    const me = await requireUser(ctx);
    const tool = await ctx.db.get(args.toolId);
    if (!tool) throw new Error("Tool not found.");
    if (String(tool.ownerId) !== String(me._id) && me.role !== "admin") {
      throw new Error("You can only remove your own listings.");
    }
    const active = await ctx.db.query("borrowRequests").withIndex("by_tool", (q: any) => q.eq("toolId", args.toolId)).collect();
    if (active.some((r: any) => r.status === "approved" || r.status === "overdue")) {
      throw new Error("This tool has an active loan and cannot be removed yet.");
    }
    await ctx.db.patch(args.toolId, { status: "removed", updatedAt: Date.now() });
    await audit(ctx, me._id, me.role === "admin" && String(tool.ownerId) !== String(me._id) ? "tool.removed_by_admin" : "tool.removed", "tool", String(args.toolId));
    return { ok: true };
  },
});
