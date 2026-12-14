import { httpRouter, httpActionGeneric, internalMutationGeneric, internalQueryGeneric, makeFunctionReference } from "convex/server";
import { v } from "convex/values";
import { verifySignature, reminderKey } from "../lib/webhook";
import { todayIso, audit } from "./helpers";

/**
 * Signed HTTP endpoints for n8n.
 * Every request must carry x-lendloop-timestamp and x-lendloop-signature
 * (HMAC-SHA256 of `${timestamp}.${rawBody}` with WEBHOOK_HMAC_SECRET).
 * Responses contain minimal fields only.
 */
const http = httpRouter();

async function readVerified(request: Request): Promise<{ ok: true; body: any } | { ok: false; response: Response }> {
  const secret = process.env.WEBHOOK_HMAC_SECRET ?? "";
  const timestamp = Number(request.headers.get("x-lendloop-timestamp") ?? "0");
  const signature = request.headers.get("x-lendloop-signature") ?? "";
  const rawBody = await request.text();
  const result = await verifySignature(secret, timestamp, rawBody, signature);
  if (!result.ok) {
    return { ok: false, response: new Response(JSON.stringify({ error: result.reason }), { status: 401, headers: { "content-type": "application/json" } }) };
  }
  let body: any = {};
  try { body = rawBody ? JSON.parse(rawBody) : {}; } catch {
    return { ok: false, response: new Response(JSON.stringify({ error: "invalid JSON" }), { status: 400, headers: { "content-type": "application/json" } }) };
  }
  return { ok: true, body };
}

export const listOverdueInternal = internalQueryGeneric({
  args: {},
  handler: async (ctx: any) => {
    const today = todayIso();
    const approved = await ctx.db.query("borrowRequests").withIndex("by_status", (q: any) => q.eq("status", "approved")).collect();
    const overdue = await ctx.db.query("borrowRequests").withIndex("by_status", (q: any) => q.eq("status", "overdue")).collect();
    const rows = [...approved.filter((r: any) => r.endDate < today), ...overdue];
    const out = [];
    for (const r of rows) {
      const tool = await ctx.db.get(r.toolId);
      out.push({
        requestId: String(r._id), toolName: tool?.name ?? "Tool",
        borrowerUserId: String(r.borrowerId), endDate: r.endDate,
        reminderKey: reminderKey(String(r._id), today),
      });
    }
    return out;
  },
});

export const recordReminderInternal = internalMutationGeneric({
  args: { requestId: v.id("borrowRequests"), eventKey: v.string() },
  handler: async (ctx: any, args: any) => {
    const seen = await ctx.db.query("processedEvents").withIndex("by_event_key", (q: any) => q.eq("eventKey", args.eventKey)).unique();
    if (seen) return { ok: true, duplicate: true };
    const request = await ctx.db.get(args.requestId);
    if (!request) throw new Error("Request not found.");
    await ctx.db.insert("processedEvents", { eventKey: args.eventKey, kind: "overdue-reminder", processedAt: Date.now() });
    await ctx.db.patch(args.requestId, {
      reminderSentAt: Date.now(), lastEventKey: args.eventKey,
      ...(request.status === "approved" ? { status: "overdue" as const } : {}),
    });
    await audit(ctx, undefined, "request.reminder_sent", "borrowRequest", String(args.requestId), args.eventKey);
    return { ok: true, duplicate: false };
  },
});

http.route({
  path: "/n8n/overdue",
  method: "POST",
  handler: httpActionGeneric(async (ctx: any, request: Request) => {
    const verified = await readVerified(request);
    if (!verified.ok) return verified.response;
    const loans = await ctx.runQuery(makeFunctionReference("http:listOverdueInternal"), {});
    return new Response(JSON.stringify({ loans }), { status: 200, headers: { "content-type": "application/json" } });
  }),
});

http.route({
  path: "/n8n/reminder-sent",
  method: "POST",
  handler: httpActionGeneric(async (ctx: any, request: Request) => {
    const verified = await readVerified(request);
    if (!verified.ok) return verified.response;
    const { requestId, reminderKey: key } = verified.body ?? {};
    if (!requestId || !key) {
      return new Response(JSON.stringify({ error: "requestId and reminderKey are required" }), { status: 400, headers: { "content-type": "application/json" } });
    }
    const result = await ctx.runMutation(makeFunctionReference("http:recordReminderInternal"), { requestId, eventKey: key });
    return new Response(JSON.stringify(result), { status: 200, headers: { "content-type": "application/json" } });
  }),
});

export default http;
