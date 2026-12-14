import { mutationGeneric, queryGeneric } from "convex/server";
import { v } from "convex/values";
import { requireUser, requireAdmin, audit, todayIso } from "./helpers";
import { validateDateRange, assertTransition, hasBookingConflict } from "../lib/domain";

async function decorate(ctx: any, requests: any[]) {
  const out = [];
  for (const r of requests) {
    const tool = await ctx.db.get(r.toolId);
    const borrower = await ctx.db.get(r.borrowerId);
    const owner = await ctx.db.get(r.ownerId);
    out.push({
      ...r,
      toolName: tool?.name ?? "Removed tool",
      borrowerName: borrower?.displayName ?? "Neighbour",
      ownerName: owner?.displayName ?? "Neighbour",
      trustedLender: owner?.trustedLender ?? false,
    });
  }
  return out;
}

export const listMine = queryGeneric({
  args: {},
  handler: async (ctx: any) => {
    const me = await requireUser(ctx);
    const rows = await ctx.db.query("borrowRequests").withIndex("by_borrower", (q: any) => q.eq("borrowerId", me._id)).collect();
    return decorate(ctx, rows.sort((a: any, b: any) => b.createdAt - a.createdAt));
  },
});

export const listIncoming = queryGeneric({
  args: {},
  handler: async (ctx: any) => {
    const me = await requireUser(ctx);
    const rows = await ctx.db.query("borrowRequests").withIndex("by_owner", (q: any) => q.eq("ownerId", me._id)).collect();
    return decorate(ctx, rows.sort((a: any, b: any) => b.createdAt - a.createdAt));
  },
});

export const listAllForAdmin = queryGeneric({
  args: {},
  handler: async (ctx: any) => {
    await requireAdmin(ctx);
    const rows = await ctx.db.query("borrowRequests").collect();
    return decorate(ctx, rows.sort((a: any, b: any) => b.createdAt - a.createdAt));
  },
});

export const create = mutationGeneric({
  args: { toolId: v.id("tools"), startDate: v.string(), endDate: v.string() },
  handler: async (ctx: any, args: any) => {
    const me = await requireUser(ctx);
    const errors = validateDateRange(args.startDate, args.endDate, todayIso());
    if (errors.length) throw new Error(errors.join(" "));
    const tool = await ctx.db.get(args.toolId);
    if (!tool || tool.status === "removed") throw new Error("Tool not found.");
    if (String(tool.ownerId) === String(me._id)) throw new Error("You cannot borrow your own tool.");
    const existing = await ctx.db.query("borrowRequests").withIndex("by_tool", (q: any) => q.eq("toolId", args.toolId)).collect();
    if (hasBookingConflict(args, existing)) throw new Error("Those dates overlap an approved loan for this tool.");
    const duplicate = existing.some((r: any) =>
      String(r.borrowerId) === String(me._id) && r.status === "pending" &&
      r.startDate === args.startDate && r.endDate === args.endDate);
    if (duplicate) throw new Error("You already have a pending request for these dates.");
    const id = await ctx.db.insert("borrowRequests", {
      toolId: args.toolId, borrowerId: me._id, ownerId: tool.ownerId,
      startDate: args.startDate, endDate: args.endDate, status: "pending", createdAt: Date.now(),
    });
    await audit(ctx, me._id, "request.created", "borrowRequest", String(id));
    return id;
  },
});

async function decide(ctx: any, requestId: any, to: "approved" | "declined") {
  const me = await requireUser(ctx);
  const request = await ctx.db.get(requestId);
  if (!request) throw new Error("Request not found.");
  if (String(request.ownerId) !== String(me._id)) throw new Error("Only the tool owner can decide this request.");
  assertTransition(request.status, to);
  if (to === "approved") {
    // Recheck overlap inside the approval mutation: concurrent approvals cannot both win.
    const siblings = await ctx.db.query("borrowRequests").withIndex("by_tool", (q: any) => q.eq("toolId", request.toolId)).collect();
    const others = siblings.filter((r: any) => String(r._id) !== String(request._id));
    if (hasBookingConflict(request, others)) throw new Error("Approving this would double-book the tool.");
  }
  await ctx.db.patch(requestId, { status: to, decidedAt: Date.now() });
  if (to === "approved") await ctx.db.patch(request.toolId, { status: "on_loan", updatedAt: Date.now() });
  await audit(ctx, me._id, `request.${to}`, "borrowRequest", String(requestId));
  return { ok: true };
}

export const approve = mutationGeneric({
  args: { requestId: v.id("borrowRequests") },
  handler: async (ctx: any, args: any) => decide(ctx, args.requestId, "approved"),
});

export const decline = mutationGeneric({
  args: { requestId: v.id("borrowRequests") },
  handler: async (ctx: any, args: any) => decide(ctx, args.requestId, "declined"),
});

export const markReturned = mutationGeneric({
  args: { requestId: v.id("borrowRequests") },
  handler: async (ctx: any, args: any) => {
    const me = await requireUser(ctx);
    const request = await ctx.db.get(args.requestId);
    if (!request) throw new Error("Request not found.");
    if (String(request.ownerId) !== String(me._id) && String(request.borrowerId) !== String(me._id)) {
      throw new Error("Only the owner or borrower can mark this loan returned.");
    }
    assertTransition(request.status, "returned");
    await ctx.db.patch(args.requestId, { status: "returned", returnedAt: Date.now() });
    const siblings = await ctx.db.query("borrowRequests").withIndex("by_tool", (q: any) => q.eq("toolId", request.toolId)).collect();
    const stillOut = siblings.some((r: any) => String(r._id) !== String(request._id) && (r.status === "approved" || r.status === "overdue"));
    if (!stillOut) {
      const tool = await ctx.db.get(request.toolId);
      if (tool && tool.status === "on_loan") await ctx.db.patch(request.toolId, { status: "available", updatedAt: Date.now() });
    }
    await audit(ctx, me._id, "request.returned", "borrowRequest", String(args.requestId));
    return { ok: true };
  },
});

/** Internal-style overdue sweep callable by admin; n8n uses the signed HTTP endpoints instead. */
export const markOverdue = mutationGeneric({
  args: {},
  handler: async (ctx: any) => {
    const admin = await requireAdmin(ctx);
    const today = todayIso();
    const approved = await ctx.db.query("borrowRequests").withIndex("by_status", (q: any) => q.eq("status", "approved")).collect();
    let count = 0;
    for (const r of approved) {
      if (r.endDate < today) {
        assertTransition(r.status, "overdue");
        await ctx.db.patch(r._id, { status: "overdue" });
        await audit(ctx, admin._id, "request.overdue", "borrowRequest", String(r._id));
        count += 1;
      }
    }
    return { markedOverdue: count };
  },
});
