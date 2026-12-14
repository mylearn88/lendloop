import { describe, expect, it } from "vitest";
import {
  canDecideRequest, canEditTool, canMarkReturned, canRemoveTool, canTransition,
  hasBookingConflict, isAdmin, rangesOverlap, toPublicTool,
  validateDateRange, validateToolInput,
} from "@/lib/domain";

describe("date ranges and booking conflicts", () => {
  it("detects inclusive overlap", () => {
    expect(rangesOverlap("2026-12-20", "2026-12-22", "2026-12-22", "2026-12-24")).toBe(true);
    expect(rangesOverlap("2026-12-20", "2026-12-21", "2026-12-22", "2026-12-24")).toBe(false);
  });
  it("only approved/overdue loans block a new booking", () => {
    const candidate = { startDate: "2026-12-20", endDate: "2026-12-22" };
    expect(hasBookingConflict(candidate, [{ startDate: "2026-12-21", endDate: "2026-12-23", status: "approved" }])).toBe(true);
    expect(hasBookingConflict(candidate, [{ startDate: "2026-12-21", endDate: "2026-12-23", status: "overdue" }])).toBe(true);
    expect(hasBookingConflict(candidate, [{ startDate: "2026-12-21", endDate: "2026-12-23", status: "pending" }])).toBe(false);
    expect(hasBookingConflict(candidate, [{ startDate: "2026-12-21", endDate: "2026-12-23", status: "returned" }])).toBe(false);
  });
  it("validates date ranges", () => {
    expect(validateDateRange("2026-12-20", "2026-12-22", "2026-12-13")).toEqual([]);
    expect(validateDateRange("2026-12-22", "2026-12-20", "2026-12-13").join(" ")).toMatch(/on or after/);
    expect(validateDateRange("2026-12-01", "2026-12-20", "2026-12-13").join(" ")).toMatch(/past/);
    expect(validateDateRange("20-12-2026", "2026-12-22", "2026-12-13").length).toBeGreaterThan(0);
    expect(validateDateRange("2026-12-20", "2027-02-20", "2026-12-13").join(" ")).toMatch(/30 days/);
  });
});

describe("status state machine", () => {
  it("allows only valid transitions", () => {
    expect(canTransition("pending", "approved")).toBe(true);
    expect(canTransition("pending", "declined")).toBe(true);
    expect(canTransition("approved", "returned")).toBe(true);
    expect(canTransition("approved", "overdue")).toBe(true);
    expect(canTransition("overdue", "returned")).toBe(true);
    expect(canTransition("pending", "returned")).toBe(false);
    expect(canTransition("declined", "approved")).toBe(false);
    expect(canTransition("returned", "approved")).toBe(false);
  });
});

describe("validation and public projection", () => {
  it("validates tool input", () => {
    expect(validateToolInput({ name: "Drill", category: "power tools", condition: "good", description: "" })).toEqual([]);
    expect(validateToolInput({ name: "x", category: "vehicles", condition: "shiny", description: "y".repeat(501) }).length).toBe(4);
  });
  it("public tool exposes no owner or description", () => {
    const pub = toPublicTool({ name: "Drill", category: "power tools", status: "available", ownerId: "u1", description: "secret" } as never);
    expect(pub).toEqual({ name: "Drill", category: "power tools", availability: "available" });
    expect(Object.keys(pub)).not.toContain("ownerId");
  });
});

describe("RBAC predicates (mirrored server-side in Convex)", () => {
  const owner = { id: "owner", role: "user" as const };
  const other = { id: "other", role: "user" as const };
  const admin = { id: "admin", role: "admin" as const };
  it("only owners edit; owners or admins remove", () => {
    expect(canEditTool(owner, { ownerId: "owner" })).toBe(true);
    expect(canEditTool(other, { ownerId: "owner" })).toBe(false);
    expect(canEditTool(admin, { ownerId: "owner" })).toBe(false);
    expect(canRemoveTool(admin, { ownerId: "owner" })).toBe(true);
    expect(canRemoveTool(other, { ownerId: "owner" })).toBe(false);
  });
  it("only the owner decides; owner or borrower marks returned", () => {
    expect(canDecideRequest(owner, { ownerId: "owner" })).toBe(true);
    expect(canDecideRequest(other, { ownerId: "owner" })).toBe(false);
    expect(canMarkReturned(other, { ownerId: "owner", borrowerId: "other" })).toBe(true);
    expect(canMarkReturned(admin, { ownerId: "owner", borrowerId: "other" })).toBe(false);
    expect(isAdmin(admin)).toBe(true);
    expect(isAdmin(owner)).toBe(false);
  });
});
