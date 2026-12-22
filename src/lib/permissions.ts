/** One permission table for navigation, pages and API routes. Anything not listed is denied. */
export const ROLES = ["super_admin", "manager", "receptionist", "content_editor"] as const;
export type Role = (typeof ROLES)[number];

export const ROLE_LABELS: Record<Role, string> = {
  super_admin: "Super Admin",
  manager: "Manager",
  receptionist: "Receptionist",
  content_editor: "Content Editor",
};

export type Level = "none" | "limited" | "view" | "manage";
const RANK: Record<Level, number> = { none: 0, limited: 1, view: 2, manage: 3 };

export const CAPABILITIES = [
  "dashboard",
  "rooms",
  "bookings",
  "content",
  "revenue",
  "users",
  "settings",
  "promotions",
  "exports",
  "activity",
] as const;
export type Capability = (typeof CAPABILITIES)[number];

/**
 * The first seven rows are the brief's role matrix. "limited" means:
 *  - dashboard, receptionist: enquiries, stays and availability, no revenue totals
 *  - dashboard, content editor: publishing activity only, no guest records
 *  - settings, manager: contact channels, timings and pricing days, not tax or notifications
 * The last three rows were not in the matrix, so they are given only to the
 * roles that already manage rooms and revenue.
 */
export const MATRIX: Record<Capability, Record<Role, Level>> = {
  dashboard: { super_admin: "manage", manager: "manage", receptionist: "limited", content_editor: "limited" },
  rooms: { super_admin: "manage", manager: "manage", receptionist: "view", content_editor: "none" },
  bookings: { super_admin: "manage", manager: "manage", receptionist: "manage", content_editor: "none" },
  content: { super_admin: "manage", manager: "manage", receptionist: "none", content_editor: "manage" },
  revenue: { super_admin: "view", manager: "view", receptionist: "none", content_editor: "none" },
  users: { super_admin: "manage", manager: "none", receptionist: "none", content_editor: "none" },
  settings: { super_admin: "manage", manager: "limited", receptionist: "none", content_editor: "none" },
  promotions: { super_admin: "manage", manager: "manage", receptionist: "none", content_editor: "none" },
  exports: { super_admin: "manage", manager: "manage", receptionist: "none", content_editor: "none" },
  activity: { super_admin: "manage", manager: "view", receptionist: "none", content_editor: "none" },
};

export function isRole(value: unknown): value is Role {
  return typeof value === "string" && (ROLES as readonly string[]).includes(value);
}

export function can(role: Role | undefined | null, capability: Capability, level: Exclude<Level, "none">): boolean {
  if (!role) return false;
  const granted = MATRIX[capability]?.[role] ?? "none";
  return RANK[granted] >= RANK[level];
}
