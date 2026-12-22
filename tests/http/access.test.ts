import { randomUUID } from "node:crypto";
import { beforeAll, describe, expect, it } from "vitest";
import { addDays, todayAtProperty } from "@/lib/dates";
import { ROLES, type Role } from "@/lib/permissions";
import { BASE, Client, db, makeStaff } from "./client";

const staff = {} as Record<Role, Client>;
const today = todayAtProperty();
const range = `from=${today}&to=${addDays(today, 5)}`;

beforeAll(async () => {
  await db.collection("rateLimits").get().then((s) => Promise.all(s.docs.map((d) => d.ref.delete())));
  for (const r of ROLES) { staff[r] = new Client(); expect((await staff[r].signIn((await makeStaff(r)).email)).status).toBe(200); }
}, 30_000);

const [S, M, R, C] = ROLES;
/** Method, path, body, and the roles that may pass. Everyone else must get 403. */
const TABLE: [string, string, unknown, Role[]][] = [
  ["GET", `/api/admin/dashboard?${range}`, undefined, [S, M, R, C]],
  ["GET", "/api/admin/notifications", undefined, [S, M, R, C]],
  ["GET", "/api/admin/bookings", undefined, [S, M, R]],
  ["POST", "/api/admin/bookings", {}, [S, M, R]],
  ["GET", "/api/admin/bookings/none", undefined, [S, M, R]],
  ["PATCH", "/api/admin/bookings/none", {}, [S, M, R]],
  ["POST", "/api/admin/bookings/none/status", {}, [S, M, R]],
  ["POST", "/api/admin/bookings/none/payments", {}, [S, M, R]],
  ["GET", "/api/admin/enquiries", undefined, [S, M, R]],
  ["PATCH", "/api/admin/enquiries/none", {}, [S, M, R]],
  ["GET", `/api/admin/calendar?${range}`, undefined, [S, M, R]],
  ["POST", "/api/admin/calendar", { action: "block", roomId: "none", units: ["1"], from: today, to: today, type: "blocked" }, [S, M]],
  ["GET", "/api/admin/guests", undefined, [S, M, R]],
  ["GET", "/api/admin/guests/none", undefined, [S, M, R]],
  ["GET", "/api/admin/followups", undefined, [S, M, R]],
  ["GET", `/api/admin/payments?${range}`, undefined, [S, M]],
  ["GET", `/api/admin/reports?${range}`, undefined, [S, M]],
  ["GET", "/api/admin/export/guests", undefined, [S, M]],
  ["GET", "/api/admin/content/rooms", undefined, [S, M, R]],
  ["POST", "/api/admin/content/rooms", { data: { slug: 1 } }, [S, M]],
  ["GET", "/api/admin/content/gallery", undefined, [S, M, C]],
  ["GET", "/api/admin/content/websiteContent/hero", undefined, [S, M, C]],
  ["GET", "/api/admin/content/settings/contact", undefined, [S, M]],
  ["GET", "/api/admin/content/settings/operations", undefined, [S]],
  ["PUT", "/api/admin/content/settings/operations", {}, [S]],
  ["GET", "/api/admin/content/coupons", undefined, [S, M]],
  ["GET", "/api/admin/media", undefined, [S, M, C]],
  ["POST", "/api/admin/media", {}, [S, M, C]],
  ["DELETE", "/api/admin/media/none", undefined, [S, M, C]],
  ["GET", "/api/admin/users", undefined, [S]],
  ["POST", "/api/admin/users", {}, [S]],
  ["PATCH", "/api/admin/users", {}, [S]],
  ["GET", "/api/admin/activity", undefined, [S]],
];

describe("staff routes", () => {
  it("turns away visitors everywhere", async () => {
    for (const [method, path, body] of TABLE) expect((await new Client().fetch(path, { method, body })).status, `${method} ${path}`).toBe(401);
  });
  for (const role of ROLES)
    it(`gives a ${role} exactly their permissions`, async () => {
      for (const [method, path, body, allowed] of TABLE) {
        const { status } = await staff[role].fetch(path, { method, body });
        if (allowed.includes(role)) expect([200, 404, 409, 422], `${method} ${path} gave ${status}`).toContain(status);
        else expect(status, `${method} ${path}`).toBe(403);
      }
    });
  it("sends the wrong role away from admin pages", async () => {
    const go = async (c: Client, path: string) => (await c.fetch(path)).headers.get("location") ?? "";
    expect(await go(new Client(), "/admin/users")).toContain("/admin/login");
    expect(await go(staff.receptionist, "/admin/reports")).toContain("/admin/no-access");
    expect(await go(staff.content_editor, "/admin/bookings")).toContain("/admin/no-access");
    expect((await staff.super_admin.fetch("/admin/users")).status).toBe(200);
  });
});

describe("sessions", () => {
  it("needs the CSRF token and the same origin for every change", async () => {
    const body = { name: "X", email: "x@example.test", role: "manager" };
    expect((await staff.super_admin.fetch("/api/admin/users", { body, csrf: false })).status).toBe(403);
    expect((await staff.super_admin.fetch("/api/admin/users", { body, origin: "https://evil.example" })).status).toBe(403);
    expect((await staff.super_admin.fetch("/api/admin/users", { body, origin: null })).status).toBe(403);
  });
  it("refuses accounts that were not added, and accounts that were turned off", async () => {
    expect((await new Client().signIn((await makeStaff(null)).email)).status).toBe(403);
    expect((await new Client().signIn((await makeStaff("manager", false, "-off")).email)).status).toBe(403);
  });
  it("cuts off a person on their next request", async () => {
    const { email, uid } = await makeStaff("manager", true, "-leaver");
    const c = new Client();
    await c.signIn(email);
    expect((await c.fetch("/api/admin/bookings")).status).toBe(200);
    expect((await staff.super_admin.fetch("/api/admin/users", { method: "PATCH", body: { uid, active: false } })).status).toBe(200);
    expect((await c.fetch("/api/admin/bookings")).status).toBe(401);
  });
  it("ends the session on sign out", async () => {
    const c = new Client();
    await c.signIn((await makeStaff("manager", true, "-out")).email);
    const old = new Map(c.cookies);
    // Firebase revokes by whole seconds, so step past the second of the sign-in.
    await new Promise((r) => setTimeout(r, 1100));
    await c.fetch("/api/auth/session", { method: "DELETE" });
    expect((await c.fetch("/api/admin/bookings")).status).toBe(401);
    c.cookies = old;
    expect((await c.fetch("/api/admin/bookings")).status).toBe(401);
  });
  it("uses a protected cookie", async () => {
    const res = await new Client().signIn((await makeStaff("manager", true, "-cookie")).email);
    const session = res.headers.getSetCookie().find((c) => c.startsWith("ds_session="))!;
    expect(session).toMatch(/HttpOnly/i);
    expect(session).toMatch(/SameSite=strict/i);
  });
});

describe("publishing", () => {
  it("keeps drafts private, shows published text at once, and restores an old version", async () => {
    const visitor = new Client();
    const editor = staff.content_editor;
    const url = "/api/admin/content/websiteContent/story";
    const entry = (await editor.fetch(url)).json as unknown as { data: Record<string, unknown> };
    const write = async (line: string, publish: boolean) => {
      expect((await editor.fetch(url, { method: "PUT", body: { data: { ...entry.data, body: line } } })).status).toBe(200);
      if (publish) expect((await editor.fetch(url, { body: { action: "publish" } })).status).toBe(200);
    };
    const [one, two] = [`First ${randomUUID()}`, `Second ${randomUUID()}`];
    const page = async () => (await visitor.fetch("/our-story")).text;
    await write(one, true);
    expect(await page()).toContain(one);
    await write(two, false);
    expect(await page()).not.toContain(two);
    const preview = new Client();
    preview.cookies = new Map(editor.cookies);
    expect((await preview.fetch("/api/preview?path=/our-story")).status).toBe(307);
    expect((await preview.fetch("/our-story")).text).toContain(two);
    expect((await visitor.fetch("/api/preview?path=/our-story")).status).toBe(401);
    await editor.fetch(url, { body: { action: "publish" } });
    expect(await page()).toContain(two);
    const versions = (await editor.fetch(`${url}/versions`)).json.items as unknown as { id: string }[];
    expect((await editor.fetch(url, { body: { action: "restore", versionId: versions[1]!.id } })).status).toBe(200);
    expect(await page()).toContain(two);
    await editor.fetch(url, { body: { action: "publish" } });
    expect(await page()).toContain(one);
    expect(await page()).not.toContain(two);
  });
  it("does not publish an unverified review", async () => {
    const { id } = (await staff.content_editor.fetch("/api/admin/content/testimonials", { body: { data: { guestName: "A", stayDate: "March 2026", text: "Good", rating: 4, source: "Direct" } } })).json as unknown as { id: string };
    const url = `/api/admin/content/testimonials/${id}`;
    expect((await staff.content_editor.fetch(url, { body: { action: "publish" } })).status).toBe(422);
    expect((await staff.content_editor.fetch(`/api/admin/reviews/${id}`, { body: { action: "verify", bookingId: "", evidence: "Remembered them" } })).status).toBe(403);
    expect((await staff.content_editor.fetch(url, { method: "PUT", body: { data: { guestName: "A", stayDate: "March 2026", text: "Good", rating: 5, source: "Direct" } } })).status).toBe(422);
    expect((await staff.manager.fetch(`/api/admin/reviews/${id}`, { body: { action: "verify", bookingId: "", evidence: "Checked the register" } })).status).toBe(200);
    expect((await staff.manager.fetch(`/api/admin/reviews/${id}`, { body: { action: "decide", decision: "approved" } })).status).toBe(200);
    expect((await staff.manager.fetch(url, { body: { action: "publish" } })).status).toBe(200);
    expect((await staff.manager.fetch(url, { method: "DELETE" })).status).toBe(200);
  });
  it("will not redirect a preview to another site", async () => {
    for (const path of ["//evil.example", "https://evil.example", "/\\evil.example"]) expect((await staff.manager.fetch(`/api/preview?path=${encodeURIComponent(path)}`)).headers.get("location")).toBe("/");
  });
});

describe("public forms", () => {
  const message = (o = {}) => ({ kind: "message", name: "Guest", phone: "9876501234", email: "guest@example.test", message: "Is there parking?", idempotencyKey: randomUUID(), ...o });
  it("saves a message once, refuses bots and other sites, then slows a flood", async () => {
    const c = new Client();
    const headers = { "x-forwarded-for": "203.0.113.9" };
    const body = message();
    const first = await c.fetch("/api/enquiries", { body, headers });
    expect(first.status).toBe(200);
    const again = await c.fetch("/api/enquiries", { body, headers });
    expect(again.json.reference).toBe(first.json.reference);
    expect((await c.fetch("/api/enquiries", { body: message({ website: "http://spam" }), headers })).status).toBe(422);
    expect((await c.fetch("/api/enquiries", { body: message(), origin: "https://evil.example", headers })).status).toBe(403);
    expect((await c.fetch("/api/enquiries", { body: message({ phone: "12" }), headers })).status).toBe(422);
    let last = 0;
    for (let i = 0; i < 10; i++) last = (await c.fetch("/api/enquiries", { body: message(), headers })).status;
    expect(last).toBe(429);
  });
  it("adds security headers", async () => {
    const res = await fetch(BASE);
    expect(res.headers.get("content-security-policy")).toContain("default-src 'self'");
    expect(res.headers.get("x-content-type-options")).toBe("nosniff");
  });
});
