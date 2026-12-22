import { eachNight, nightsBetween, weekday, type ISODate } from "./dates";

/** All money is whole Indian rupees. */
export interface SeasonalRate {
  id: string;
  name: string;
  from: ISODate;
  /** Last night the rate applies to, inclusive. */
  to: ISODate;
  rate: number;
  weekendRate?: number | null;
  minNights?: number | null;
}

export interface RatePlan {
  baseRate?: number | null;
  weekendRate?: number | null;
  minNights?: number | null;
  seasons?: SeasonalRate[];
}

export type RateSource = "season_weekend" | "season" | "weekend" | "base";

export interface NightPrice {
  date: ISODate;
  rate: number;
  source: RateSource;
  label: string;
}

/** Shown to staff beside the rate editor. Order here is the order used in code. */
export const RATE_PRECEDENCE = [
  "Seasonal weekend rate",
  "Seasonal rate (shortest matching season wins)",
  "Weekend rate",
  "Base rate",
];

export function seasonFor(plan: RatePlan, date: ISODate): SeasonalRate | undefined {
  return (plan.seasons ?? [])
    .filter((s) => s.from <= date && date <= s.to)
    .sort((a, b) => nightsBetween(a.from, a.to) - nightsBetween(b.from, b.to) || a.id.localeCompare(b.id))[0];
}

export function nightRate(plan: RatePlan, date: ISODate, weekendDays: number[]): NightPrice | null {
  const isWeekend = weekendDays.includes(weekday(date));
  const season = seasonFor(plan, date);
  if (season) {
    if (isWeekend && season.weekendRate)
      return { date, rate: season.weekendRate, source: "season_weekend", label: `${season.name}, weekend` };
    return { date, rate: season.rate, source: "season", label: season.name };
  }
  if (isWeekend && plan.weekendRate) return { date, rate: plan.weekendRate, source: "weekend", label: "Weekend rate" };
  if (plan.baseRate) return { date, rate: plan.baseRate, source: "base", label: "Standard rate" };
  return null;
}

export function minimumNights(plan: RatePlan, arrival: ISODate): number {
  return Math.max(1, seasonFor(plan, arrival)?.minNights ?? plan.minNights ?? 1);
}

export interface Discount {
  id: string;
  title: string;
  code?: string | null;
  discountType: "percent" | "flat";
  value: number;
  /** Stay dates. The arrival must fall inside the window. */
  validFrom?: ISODate | null;
  validTo?: ISODate | null;
  roomIds?: string[];
  minNights?: number | null;
  minAdvanceDays?: number | null;
  minSubtotal?: number | null;
  maxDiscount?: number | null;
  weekendOnly?: boolean;
  usageLimit?: number | null;
  usageCount?: number;
  active: boolean;
}

export interface QuoteLine {
  roomId: string;
  name: string;
  count: number;
  plan: RatePlan;
}

export interface QuoteInput {
  lines: QuoteLine[];
  arrival: ISODate;
  departure: ISODate;
  today: ISODate;
  weekendDays: number[];
  taxPercent?: number | null;
  offers?: Discount[];
  coupon?: Discount | null;
}

export interface Quote {
  nights: number;
  lines: { roomId: string; name: string; count: number; nights: NightPrice[]; subtotal: number }[];
  subtotal: number;
  discounts: { id: string; kind: "offer" | "coupon"; title: string; code?: string; amount: number }[];
  discountTotal: number;
  taxPercent: number;
  tax: number;
  total: number;
}

export function discountRejection(
  d: Discount,
  ctx: { arrival: ISODate; departure: ISODate; today: ISODate; subtotal: number; roomIds: string[]; weekendDays: number[] },
): string | null {
  const nights = nightsBetween(ctx.arrival, ctx.departure);
  if (!d.active) return "This offer is not active.";
  if (d.validFrom && ctx.arrival < d.validFrom) return "This offer has not started for those dates.";
  if (d.validTo && ctx.arrival > d.validTo) return "This offer has ended for those dates.";
  if (d.roomIds?.length && !ctx.roomIds.some((id) => d.roomIds!.includes(id))) return "This offer does not cover the selected room.";
  if (d.minNights && nights < d.minNights) return `This offer needs a stay of at least ${d.minNights} nights.`;
  if (d.minAdvanceDays && nightsBetween(ctx.today, ctx.arrival) < d.minAdvanceDays)
    return `This offer must be booked at least ${d.minAdvanceDays} days ahead.`;
  if (d.minSubtotal && ctx.subtotal < d.minSubtotal) return "The stay is below this offer's minimum value.";
  if (d.weekendOnly && !eachNight(ctx.arrival, ctx.departure).every((n) => ctx.weekendDays.includes(weekday(n))))
    return "This offer is for weekend nights only.";
  if (d.usageLimit && (d.usageCount ?? 0) >= d.usageLimit) return "This offer has been fully used.";
  return null;
}

function discountAmount(d: Discount, eligible: number): number {
  const raw = d.discountType === "percent" ? Math.round((eligible * d.value) / 100) : d.value;
  return Math.max(0, Math.min(raw, d.maxDiscount || Infinity, eligible));
}

/**
 * Returns null when any requested night has no rate, so a guest never sees a
 * partial price. The best automatic offer applies first, then the coupon.
 */
export function buildQuote(input: QuoteInput): Quote | null {
  const dates = eachNight(input.arrival, input.departure);
  if (!dates.length || !input.lines.length) return null;
  const lines: Quote["lines"] = [];
  for (const line of input.lines) {
    const nights: NightPrice[] = [];
    for (const date of dates) {
      const price = nightRate(line.plan, date, input.weekendDays);
      if (!price) return null;
      nights.push(price);
    }
    lines.push({
      roomId: line.roomId,
      name: line.name,
      count: line.count,
      nights,
      subtotal: nights.reduce((sum, n) => sum + n.rate, 0) * line.count,
    });
  }
  const subtotal = lines.reduce((sum, l) => sum + l.subtotal, 0);
  const ctx = {
    arrival: input.arrival,
    departure: input.departure,
    today: input.today,
    subtotal,
    roomIds: lines.map((l) => l.roomId),
    weekendDays: input.weekendDays,
  };
  const eligibleFor = (d: Discount) =>
    d.roomIds?.length ? lines.filter((l) => d.roomIds!.includes(l.roomId)).reduce((s, l) => s + l.subtotal, 0) : subtotal;

  const discounts: Quote["discounts"] = [];
  let remaining = subtotal;
  const best = (input.offers ?? [])
    .filter((o) => !discountRejection(o, ctx))
    .map((o) => ({ o, amount: discountAmount(o, eligibleFor(o)) }))
    .sort((a, b) => b.amount - a.amount || a.o.id.localeCompare(b.o.id))[0];
  if (best && best.amount > 0) {
    discounts.push({ id: best.o.id, kind: "offer", title: best.o.title, amount: best.amount });
    remaining -= best.amount;
  }
  if (input.coupon && !discountRejection(input.coupon, ctx)) {
    const amount = discountAmount(input.coupon, Math.min(remaining, eligibleFor(input.coupon)));
    if (amount > 0) {
      discounts.push({
        id: input.coupon.id,
        kind: "coupon",
        title: input.coupon.title,
        code: input.coupon.code ?? undefined,
        amount,
      });
      remaining -= amount;
    }
  }
  const taxPercent = input.taxPercent ?? 0;
  const tax = Math.round((remaining * taxPercent) / 100);
  return {
    nights: dates.length,
    lines,
    subtotal,
    discounts,
    discountTotal: subtotal - remaining,
    taxPercent,
    tax,
    total: remaining + tax,
  };
}
