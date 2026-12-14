
/**
 * HMAC webhook signing shared by Convex actions, HTTP endpoints, and tests.
 * Signed payload: `${timestamp}.${rawBody}`. Receivers must verify the
 * signature, reject stale timestamps, and dedupe by event id.
 */
export async function signPayload(secret: string, timestamp: number, rawBody: string): Promise<string> {
  const key = await crypto.subtle.importKey(
    "raw", new TextEncoder().encode(secret),
    { name: "HMAC", hash: "SHA-256" }, false, ["sign"],
  );
  const sig = await crypto.subtle.sign("HMAC", key, new TextEncoder().encode(`${timestamp}.${rawBody}`));
  return Array.from(new Uint8Array(sig)).map((b) => b.toString(16).padStart(2, "0")).join("");
}

function timingSafeEqualHex(a: string, b: string): boolean {
  if (a.length !== b.length) return false;
  let diff = 0;
  for (let i = 0; i < a.length; i += 1) diff |= a.charCodeAt(i) ^ b.charCodeAt(i);
  return diff === 0;
}

export interface VerifyOptions { maxAgeSeconds?: number; nowSeconds?: number }

export async function verifySignature(
  secret: string,
  timestamp: number,
  rawBody: string,
  signature: string,
  options: VerifyOptions = {},
): Promise<{ ok: true } | { ok: false; reason: string }> {
  if (!secret) return { ok: false, reason: "webhook secret not configured" };
  if (!Number.isFinite(timestamp) || timestamp <= 0) return { ok: false, reason: "invalid timestamp" };
  const now = options.nowSeconds ?? Math.floor(Date.now() / 1000);
  const maxAge = options.maxAgeSeconds ?? 300;
  if (Math.abs(now - timestamp) > maxAge) return { ok: false, reason: "timestamp outside allowed window" };
  const expected = await signPayload(secret, timestamp, rawBody);
  if (!timingSafeEqualHex(expected, signature ?? "")) return { ok: false, reason: "signature mismatch" };
  return { ok: true };
}

export async function buildSignedHeaders(secret: string, eventId: string, rawBody: string, nowSeconds?: number) {
  const timestamp = nowSeconds ?? Math.floor(Date.now() / 1000);
  return {
    "content-type": "application/json",
    "x-lendloop-event-id": eventId,
    "x-lendloop-timestamp": String(timestamp),
    "x-lendloop-signature": await signPayload(secret, timestamp, rawBody),
  };
}

/** Minimal notification payload: IDs and status only, no contact details. */
export interface RequestEvent {
  eventId: string;
  type: "borrow_request.created" | "borrow_request.status_changed";
  requestId: string;
  toolName: string;
  status: string;
  recipientUserId: string;
  occurredAt: string;
}

export function reminderKey(requestId: string, dayIso: string): string {
  return `overdue-reminder:${requestId}:${dayIso}`;
}
