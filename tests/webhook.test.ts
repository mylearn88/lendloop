import { describe, expect, it } from "vitest";
import { buildSignedHeaders, reminderKey, signPayload, verifySignature } from "@/lib/webhook";

const SECRET = "test-secret-not-a-real-credential";
const NOW = 1_797_000_000;

describe("webhook HMAC signing", () => {
  it("accepts a valid signature inside the time window", async () => {
    const body = JSON.stringify({ eventId: "evt-1", status: "approved" });
    const sig = await signPayload(SECRET, NOW, body);
    expect(await verifySignature(SECRET, NOW, body, sig, { nowSeconds: NOW + 60 })).toEqual({ ok: true });
  });
  it("rejects tampered bodies and wrong secrets", async () => {
    const body = JSON.stringify({ eventId: "evt-1" });
    const sig = await signPayload(SECRET, NOW, body);
    expect((await verifySignature(SECRET, NOW, body + "x", sig, { nowSeconds: NOW })).ok).toBe(false);
    expect((await verifySignature("other", NOW, body, sig, { nowSeconds: NOW })).ok).toBe(false);
  });
  it("rejects stale timestamps (replay protection)", async () => {
    const body = "{}";
    const sig = await signPayload(SECRET, NOW, body);
    const result = await verifySignature(SECRET, NOW, body, sig, { nowSeconds: NOW + 3600 });
    expect(result.ok).toBe(false);
    if (!result.ok) expect(result.reason).toMatch(/timestamp/);
  });
  it("builds signed headers with the event id", async () => {
    const headers = await buildSignedHeaders(SECRET, "evt-9", "{}", NOW);
    expect(headers["x-lendloop-event-id"]).toBe("evt-9");
    expect(headers["x-lendloop-timestamp"]).toBe(String(NOW));
    expect((await verifySignature(SECRET, NOW, "{}", headers["x-lendloop-signature"], { nowSeconds: NOW })).ok).toBe(true);
  });
  it("reminder keys are stable per request per day (idempotency)", () => {
    expect(reminderKey("req1", "2026-12-14")).toBe(reminderKey("req1", "2026-12-14"));
    expect(reminderKey("req1", "2026-12-14")).not.toBe(reminderKey("req1", "2026-12-15"));
  });
});
