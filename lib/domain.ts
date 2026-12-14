export const CATEGORIES = ["power tools", "garden", "kitchen", "camping", "cleaning", "other"] as const;
export type Category = (typeof CATEGORIES)[number];
export const CONDITIONS = ["excellent", "good", "fair", "needs repair"] as const;
export type Condition = (typeof CONDITIONS)[number];
export type Role = "admin" | "user";
export type ToolStatus = "available" | "on_loan" | "removed";
export type RequestStatus = "pending" | "approved" | "declined" | "returned" | "overdue";

export const TRANSITIONS: Record<RequestStatus, RequestStatus[]> = {
  pending: ["approved", "declined"],
  approved: ["returned", "overdue"],
  declined: [],
  returned: [],
  overdue: ["returned"],
};

export function canTransition(from: RequestStatus, to: RequestStatus): boolean {
  return TRANSITIONS[from].includes(to);
}

export function assertTransition(from: RequestStatus, to: RequestStatus): void {
  if (!canTransition(from, to)) throw new Error(`Invalid status transition: ${from} -> ${to}`);
}

/** Inclusive date-range overlap. Dates are ISO yyyy-mm-dd strings, compared lexicographically. */
export function rangesOverlap(aStart: string, aEnd: string, bStart: string, bEnd: string): boolean {
  return aStart <= bEnd && bStart <= aEnd;
}

export interface LoanWindow { startDate: string; endDate: string; status: RequestStatus }

export function hasBookingConflict(
  candidate: { startDate: string; endDate: string },
  existing: LoanWindow[],
): boolean {
  return existing.some(
    (r) =>
      (r.status === "approved" || r.status === "overdue") &&
      rangesOverlap(candidate.startDate, candidate.endDate, r.startDate, r.endDate),
  );
}

const ISO_DATE = /^\d{4}-\d{2}-\d{2}$/;

export function validateDateRange(startDate: string, endDate: string, today: string): string[] {
  const errors: string[] = [];
  if (!ISO_DATE.test(startDate)) errors.push("Start date must be yyyy-mm-dd.");
  if (!ISO_DATE.test(endDate)) errors.push("End date must be yyyy-mm-dd.");
  if (errors.length) return errors;
  if (endDate < startDate) errors.push("End date must be on or after the start date.");
  if (startDate < today) errors.push("Start date cannot be in the past.");
  const days = (Date.parse(endDate) - Date.parse(startDate)) / 86_400_000;
  if (days > 30) errors.push("Borrow period cannot exceed 30 days.");
  return errors;
}

export interface ToolInput { name: string; category: string; condition: string; description: string }

export function validateToolInput(input: ToolInput): string[] {
  const errors: string[] = [];
  if (input.name.trim().length < 2 || input.name.trim().length > 80) errors.push("Tool name must be 2-80 characters.");
  if (!(CATEGORIES as readonly string[]).includes(input.category)) errors.push("Choose a valid category.");
  if (!(CONDITIONS as readonly string[]).includes(input.condition)) errors.push("Choose a valid condition.");
  if (input.description.trim().length > 500) errors.push("Description must be 500 characters or fewer.");
  return errors;
}

export interface Actor { id: string; role: Role }
export interface OwnedResource { ownerId: string }

export function canEditTool(actor: Actor, tool: OwnedResource): boolean {
  return actor.id === tool.ownerId;
}
export function canRemoveTool(actor: Actor, tool: OwnedResource): boolean {
  return actor.id === tool.ownerId || actor.role === "admin";
}
export function canDecideRequest(actor: Actor, request: OwnedResource): boolean {
  return actor.id === request.ownerId;
}
export function canMarkReturned(actor: Actor, request: { ownerId: string; borrowerId: string }): boolean {
  return actor.id === request.ownerId || actor.id === request.borrowerId;
}
export function isAdmin(actor: Actor): boolean { return actor.role === "admin"; }

/** Public catalogue projection: deliberately drops owner identity and description. */
export function toPublicTool<T extends { name: string; category: string; status: ToolStatus }>(tool: T) {
  return { name: tool.name, category: tool.category, availability: tool.status === "available" ? "available" : "unavailable" } as const;
}
