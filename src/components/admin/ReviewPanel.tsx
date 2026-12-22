"use client";
import { useState } from "react";
import { api } from "@/lib/api";
import { formatDateTime } from "@/lib/dates";
import { Label, Notice, State, useAction, useApi } from "./ui";

export interface Moderation { stayVerified?: boolean; bookingId?: string; evidence?: string; decision?: string; history?: { at: string; by: string; detail: string }[] }

/** A review can be published only after both steps here are done. */
export function ReviewPanel({ id, rating, canVerify, onChange }: { id: string; rating: number; canVerify: boolean; onChange: () => void }) {
  const list = useApi<{ items: { id: string; moderation?: Moderation }[] }>("/api/admin/content/testimonials");
  const m = list.data?.items.find((i) => i.id === id)?.moderation;
  const [f, setF] = useState({ bookingId: "", evidence: "", reason: "", rating: String(rating || 5), ratingReason: "" });
  const { busy, error, fields, done, run } = useAction();
  const send = async (body: object, message: string) => { if (await run(() => api(`/api/admin/reviews/${id}`, { body }), message)) { list.reload(); onChange(); } };
  const input = (k: keyof typeof f) => ({ className: "field", value: f[k], onChange: (e: React.ChangeEvent<HTMLInputElement>) => setF({ ...f, [k]: e.target.value }) });
  return (
    <section className="space-y-4 bg-white p-5"><h2 className="font-serif text-[1.4rem] text-forest">Check this review</h2>
      <State loading={list.loading && !m} error={list.error} retry={list.reload} />
      {m ? <>
        <p>1. {m.stayVerified ? `Stay verified${m.bookingId ? ` with ${m.bookingId}` : m.evidence ? `: ${m.evidence}` : ""}.` : "Stay not verified yet."}</p>
        {!m.stayVerified ? (canVerify ? <><Label text="Booking ID" error={fields.bookingId}><input {...input("bookingId")} /></Label><Label text="Or how you checked" error={fields.evidence}><input {...input("evidence")} /></Label><button type="button" className="abtn" disabled={busy} onClick={() => void send({ action: "verify", bookingId: f.bookingId, evidence: f.evidence }, "Stay verified.")}>Verify stay</button></> : <p className="text-[0.9rem]">A manager needs to verify the stay, because that uses guest records.</p>) : null}
        <p>2. {m.decision === "approved" ? "Approved." : m.decision === "rejected" ? "Rejected." : "Waiting for a decision."}</p>
        <Label text="Note (optional)"><input {...input("reason")} /></Label>
        <div className="flex gap-2">{m.decision !== "approved" ? <button type="button" className="abtn" disabled={busy} onClick={() => void send({ action: "decide", decision: "approved", reason: f.reason }, "Approved. Publish it to show it.")}>Approve</button> : null}{m.decision !== "rejected" ? <button type="button" className="abtn abtn-danger" disabled={busy} onClick={() => void send({ action: "decide", decision: "rejected", reason: f.reason }, "Rejected, and hidden from the site.")}>Reject</button> : null}</div>
        <details><summary className="cursor-pointer py-1 underline">Change rating</summary><div className="space-y-3 pt-2"><Label text="Rating" error={fields.rating}><input type="number" min={1} max={5} {...input("rating")} /></Label><Label text="Reason" error={fields.reason}><input {...input("ratingReason")} /></Label><button type="button" className="abtn" disabled={busy} onClick={() => void send({ action: "rating", rating: Number(f.rating), reason: f.ratingReason }, "Rating changed in the draft.")}>Change rating</button></div></details>
        <Notice error={error} done={done} />
        {m.history?.length ? <ul className="text-[0.88rem]">{m.history.map((h) => <li key={h.at + h.detail} className="border-t border-[#ebe5d9] py-1.5">{h.detail}<span className="block text-charcoal/75">{formatDateTime(h.at)} by {h.by}</span></li>)}</ul> : null}
      </> : null}
    </section>
  );
}
