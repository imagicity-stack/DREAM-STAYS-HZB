import { inr, plural } from "@/lib/format";
import type { Quote } from "@/lib/pricing";

export function PriceBreakdown({ quote, staff }: { quote: Quote; staff?: boolean }) {
  const groups = new Map<string, { label: string; rate: number; nights: number; count: number }>();
  for (const l of quote.lines) for (const n of l.nights) {
    const key = `${l.roomId}|${n.label}|${n.rate}`;
    const g = groups.get(key) ?? { label: n.label, rate: n.rate, nights: 0, count: l.count };
    g.nights++;
    groups.set(key, g);
  }
  return (
    <dl className="space-y-1.5">
      {[...groups.values()].map((g) => <div key={g.label + g.rate} className="flex justify-between gap-6"><dt>{g.label}: {inr(g.rate)} for {plural(g.nights, "night")}{g.count > 1 ? `, ${g.count} rooms` : ""}</dt><dd className="tabular-nums">{inr(g.rate * g.nights * g.count)}</dd></div>)}
      {quote.discounts.map((d) => <div key={d.id} className="flex justify-between gap-6 text-forest"><dt>{d.title}</dt><dd className="tabular-nums">- {inr(d.amount)}</dd></div>)}
      {quote.tax ? <div className="flex justify-between gap-6"><dt>Tax at {quote.taxPercent}%</dt><dd className="tabular-nums">{inr(quote.tax)}</dd></div> : null}
      <div className="flex justify-between gap-6 pt-2 text-[1.1rem] font-medium"><dt>{staff ? "Total" : "Estimated total"}</dt><dd className="tabular-nums">{inr(quote.total)}</dd></div>
      {quote.tax || staff ? null : <p className="small text-charcoal/80">Taxes, if any, are confirmed by the property.</p>}
    </dl>
  );
}
