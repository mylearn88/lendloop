import { actionGeneric, internalQueryGeneric } from "convex/server";
import { v } from "convex/values";
import { buildSignedHeaders, type RequestEvent } from "../lib/webhook";

/**
 * Sends a minimal, HMAC-signed event to the n8n request-notification webhook.
 * Call this after create/approve/decline/return mutations (scheduler or client
 * trigger). Failures are returned, never thrown into the user flow, and the
 * eventId makes receiver-side dedupe possible on retry.
 */
export const notifyRequestEvent = actionGeneric({
  args: {
    eventId: v.string(), type: v.string(), requestId: v.string(),
    toolName: v.string(), status: v.string(), recipientUserId: v.string(),
  },
  handler: async (_ctx: any, args: any) => {
    const secret = process.env.WEBHOOK_HMAC_SECRET ?? "";
    const base = process.env.N8N_WEBHOOK_BASE_URL ?? "";
    if (!secret || !base) return { ok: false, skipped: true, reason: "webhook not configured" };
    const event: RequestEvent = {
      eventId: args.eventId,
      type: args.type as RequestEvent["type"],
      requestId: args.requestId, toolName: args.toolName, status: args.status,
      recipientUserId: args.recipientUserId, occurredAt: new Date().toISOString(),
    };
    const rawBody = JSON.stringify(event);
    let lastError = "";
    for (let attempt = 1; attempt <= 3; attempt += 1) {
      try {
        const response = await fetch(`${base.replace(/\/$/, "")}/webhook/lendloop-request-event`, {
          method: "POST",
          headers: await buildSignedHeaders(secret, args.eventId, rawBody),
          body: rawBody,
        });
        if (response.ok) return { ok: true, attempt };
        lastError = `n8n responded ${response.status}`;
      } catch (error) {
        lastError = error instanceof Error ? error.message : "network error";
      }
      if (attempt < 3) await new Promise((resolve) => setTimeout(resolve, attempt * 500));
    }
    return { ok: false, skipped: false, reason: lastError };
  },
});

export const health = internalQueryGeneric({
  args: {},
  handler: async () => ({ ok: true }),
});
