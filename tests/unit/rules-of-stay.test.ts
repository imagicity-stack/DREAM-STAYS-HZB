import { describe, expect, it } from "vitest";
import { canTransition, holdsInventory, paymentStatus } from "@/lib/booking-status";
import { addDays, addMonths, eachNight, isISODate, nightsBetween, todayAtProperty } from "@/lib/dates";
import { normalisePhone, slugify } from "@/lib/format";
import { can, CAPABILITIES, isRole, MATRIX, ROLES } from "@/lib/permissions";
import { buildQuote, discountRejection, minimumNights, nightRate, type Discount, type RatePlan } from "@/lib/pricing";
import { guestMessage, whatsappText, whatsappUrl } from "@/lib/whatsapp";
import { ADMIN_NAV } from "@/components/admin/nav";
import { toCsv } from "@/server/csv";
import { conversion, occupancy } from "@/server/dashboard";

describe("dates", () => {
  it("counts arrival and leaves out departure", () => {
    expect(eachNight("2026-03-10", "2026-03-12")).toEqual(["2026-03-10", "2026-03-11"]);
    expect(eachNight("2026-03-10", "2026-03-10")).toEqual([]);
    expect(nightsBetween("2026-02-27", "2026-03-02")).toBe(3);
  });
  it("uses the property's day, not the server's", () => {
    expect(todayAtProperty(new Date("2026-03-10T18:29:00Z"))).toBe("2026-03-10");
    expect(todayAtProperty(new Date("2026-03-10T18:31:00Z"))).toBe("2026-03-11");
  });
  it("handles leap days, month ends and nonsense", () => {
    expect(addDays("2028-02-28", 1)).toBe("2028-02-29");
    expect(addMonths("2026-12-15", 1)).toBe("2027-01-01");
    expect(isISODate("2026-02-30")).toBe(false);
    expect(isISODate("10/03/2026")).toBe(false);
  });
});

const plan: RatePlan = {
  baseRate: 2000, weekendRate: 2600, minNights: 1,
  seasons: [
    { id: "a", name: "Winter", from: "2026-12-01", to: "2027-01-31", rate: 3000, weekendRate: 3500 },
    { id: "b", name: "New Year", from: "2026-12-30", to: "2027-01-01", rate: 5000, minNights: 2 },
  ],
};
const weekendDays = [5, 6];
const stay = { arrival: "2026-03-05", departure: "2026-03-07", today: "2026-02-01", weekendDays };
const line = { roomId: "r1", name: "Garden", count: 1, plan };
const offer = (o: Partial<Discount>): Discount => ({ id: "o", title: "Offer", discountType: "percent", value: 10, active: true, ...o });

describe("rates", () => {
  it("follows the published precedence", () => {
    expect(nightRate(plan, "2026-03-05", weekendDays)).toMatchObject({ rate: 2000, source: "base" });
    expect(nightRate(plan, "2026-03-06", weekendDays)).toMatchObject({ rate: 2600, source: "weekend" });
    expect(nightRate(plan, "2026-12-07", weekendDays)).toMatchObject({ rate: 3000, source: "season" });
    expect(nightRate(plan, "2026-12-11", weekendDays)).toMatchObject({ rate: 3500, source: "season_weekend" });
    expect(nightRate(plan, "2027-01-01", weekendDays)).toMatchObject({ rate: 5000, source: "season", label: "New Year" });
  });
  it("uses the season's minimum stay", () => {
    expect(minimumNights(plan, "2026-12-31")).toBe(2);
    expect(minimumNights(plan, "2026-03-05")).toBe(1);
  });
  it("adds up nights, rooms, one offer, a coupon and tax", () => {
    const q = buildQuote({ ...stay, lines: [{ ...line, count: 2 }], taxPercent: 12, offers: [offer({ id: "small", value: 5 }), offer({ id: "big", value: 10 })], coupon: offer({ id: "c", code: "HI", discountType: "flat", value: 280 }) })!;
    expect(q.subtotal).toBe(9200);
    expect(q.discounts.map((d) => [d.id, d.amount])).toEqual([["big", 920], ["c", 280]]);
    expect(q.tax).toBe(960);
    expect(q.total).toBe(8960);
  });
  it("gives no price when a night has no rate", () => {
    expect(buildQuote({ ...stay, lines: [{ ...line, plan: { baseRate: null } }] })).toBeNull();
  });
  it("never discounts below zero", () => {
    const q = buildQuote({ ...stay, lines: [line], coupon: offer({ discountType: "flat", value: 999999 }) })!;
    expect(q.total).toBe(0);
  });
  it("rejects discounts that do not apply", () => {
    const ctx = { ...stay, subtotal: 4600, roomIds: ["r1"] };
    expect(discountRejection(offer({}), ctx)).toBeNull();
    for (const bad of [{ active: false }, { validFrom: "2026-04-01" }, { validTo: "2026-03-01" }, { roomIds: ["r2"] }, { minNights: 3 }, { minAdvanceDays: 60 }, { minSubtotal: 5000 }, { weekendOnly: true }, { usageLimit: 2, usageCount: 2 }])
      expect(discountRejection(offer(bad), ctx), JSON.stringify(bad)).toBeTruthy();
  });
});

describe("permissions", () => {
  it("matches the brief's role matrix", () => {
    const row = (c: keyof typeof MATRIX) => ROLES.map((r) => MATRIX[c][r]);
    expect(row("dashboard")).toEqual(["manage", "manage", "limited", "limited"]);
    expect(row("rooms")).toEqual(["manage", "manage", "view", "none"]);
    expect(row("bookings")).toEqual(["manage", "manage", "manage", "none"]);
    expect(row("content")).toEqual(["manage", "manage", "none", "manage"]);
    expect(row("revenue")).toEqual(["view", "view", "none", "none"]);
    expect(row("users")).toEqual(["manage", "none", "none", "none"]);
    expect(row("settings")).toEqual(["manage", "limited", "none", "none"]);
  });
  it("denies unknown roles", () => {
    for (const c of CAPABILITIES) { expect(can(undefined, c, "limited")).toBe(false); expect(can("owner" as never, c, "limited")).toBe(false); }
    expect(isRole("super_admin")).toBe(true);
    expect(isRole("constructor")).toBe(false);
  });
  it("gives a content editor no guest or money links", () => {
    const links = ADMIN_NAV.flatMap((g) => g.items).filter((i) => can("content_editor", i.capability, i.level)).map((i) => i.href);
    expect(links).toContain("/admin/media");
    for (const l of links) expect(l).not.toMatch(/bookings|guests|payments|reports|users|enquiries/);
  });
});

describe("statuses and money", () => {
  it("allows only sensible moves", () => {
    expect(canTransition("pending_confirmation", "confirmed")).toBe(true);
    expect(canTransition("checked_out", "confirmed")).toBe(false);
    expect(canTransition("cancelled", "confirmed")).toBe(false);
    expect(holdsInventory("pending_confirmation")).toBe(false);
  });
  it("names the payment state", () => {
    expect(paymentStatus(1000, 0, 0)).toBe("unpaid");
    expect(paymentStatus(1000, 400, 0)).toBe("partial");
    expect(paymentStatus(1000, 1000, 0)).toBe("paid");
    expect(paymentStatus(1000, 1000, 1000)).toBe("refunded");
  });
});

describe("reports", () => {
  const rooms = [{ id: "r", unitLabels: ["1", "2"] }];
  const doc = (date: string, units: Record<string, { type: "booking" | "blocked" | "maintenance" }>) => [`r_${date}`, { roomId: "r", date, units }] as const;
  it("leaves blocked nights out of occupancy", () => {
    const inv = new Map([doc("2026-03-01", { 1: { type: "booking" }, 2: { type: "blocked" } })]);
    expect(occupancy(rooms, ["2026-03-01", "2026-03-02"], inv)).toEqual({ occupied: 1, sellable: 3, rate: 1 / 3 });
  });
  it("does not divide by zero", () => {
    expect(occupancy([], ["2026-03-01"], new Map()).rate).toBeNull();
    expect(conversion([], () => true).rate).toBeNull();
  });
  it("counts a repeated enquiry once and ignores spam and messages", () => {
    const e = (o: object) => ({ kind: "stay" as const, status: "new_enquiry" as const, guestId: "g", arrival: "a", departure: "d", bookingId: null, ...o });
    expect(conversion([e({}), e({ bookingId: "B" }), e({ guestId: "h" }), e({ guestId: "i", status: "spam" }), e({ guestId: "j", kind: "message" })], (id) => id === "B")).toEqual({ unique: 2, converted: 1, rate: 0.5 });
  });
  it("defuses spreadsheet formulas in CSV", () => {
    const csv = toCsv([{ name: '=HYPERLINK("x")', note: 'say "hi", ok' }], [["name", "Name"], ["note", "Note"]]);
    expect(csv).not.toMatch(/(^|,|")=/m);
    expect(csv).toContain('"say ""hi"", ok"');
  });
});

describe("text", () => {
  it("prepares WhatsApp drafts without claiming a booking", () => {
    const text = whatsappText({ roomName: "Garden", arrival: "2026-03-10", departure: "2026-03-12", adults: 2, children: 1, roomCount: 1, name: "Asha", reference: "ENQ-1" });
    expect(text).toContain("Room: Garden");
    expect(text).toContain("2 nights");
    expect(text).toContain("Please confirm availability");
    expect(text).not.toMatch(/is confirmed/);
    expect(whatsappUrl("098765 43210", "a & b")).toBe("https://wa.me/919876543210?text=a%20%26%20b");
    expect(guestMessage("confirmed", { name: "Asha", arrival: "2026-03-10", departure: "2026-03-12", id: "DS-1" })).toContain("DS-1");
  });
  it("cleans phone numbers and web addresses", () => {
    expect(normalisePhone("+91 98765-43210")).toBe("919876543210");
    expect(slugify("The Garden Room!")).toBe("the-garden-room");
  });
});
