"use client";
import { zodResolver } from "@hookform/resolvers/zod";
import { useRef, useState } from "react";
import { useForm } from "react-hook-form";
import { api, ApiError } from "@/lib/api";
import { messageSchema } from "@/lib/contact-schema";
import { appCheckHeaders } from "@/lib/firebase-client";
import type { z } from "zod";

type Message = z.infer<typeof messageSchema>;

export function MessageForm() {
  const form = useForm<Message>({ resolver: zodResolver(messageSchema), defaultValues: { name: "", phone: "", email: "", message: "", website: "" }, mode: "onTouched" });
  const [error, setError] = useState("");
  const [reference, setReference] = useState("");
  const key = useRef("");
  const { errors, isSubmitting } = form.formState;
  if (reference) return <div role="status" className="bg-sage-pale p-8"><h3 className="heading text-forest">Message received</h3><p className="mt-3">Your reference is <strong className="font-medium">{reference}</strong>. The property will reply using the details you gave.</p></div>;
  const send = form.handleSubmit(async (values) => {
    setError("");
    key.current ||= crypto.randomUUID();
    try {
      setReference((await api<{ reference: string }>("/api/enquiries", { headers: await appCheckHeaders(), body: { kind: "message", ...values, idempotencyKey: key.current } })).reference);
    } catch (e) { setError((e as ApiError).message); }
  });
  const input = (name: "name" | "phone" | "email", label: string, type: string, auto: string) => (
    <div><label className="field-label" htmlFor={`m-${name}`}>{label}</label><input id={`m-${name}`} type={type} autoComplete={auto} className="field" aria-invalid={Boolean(errors[name])} aria-describedby={errors[name] ? `m-${name}-e` : undefined} {...form.register(name)} />{errors[name] ? <p id={`m-${name}-e`} className="field-error">{errors[name]?.message}</p> : null}</div>
  );
  return (
    <form noValidate onSubmit={send} className="relative grid gap-5">
      {input("name", "Full name", "text", "name")}{input("phone", "Phone", "tel", "tel")}{input("email", "Email", "email", "email")}
      <div><label className="field-label" htmlFor="m-message">Message</label><textarea id="m-message" rows={5} className="field" aria-invalid={Boolean(errors.message)} aria-describedby={errors.message ? "m-message-e" : undefined} {...form.register("message")} />{errors.message ? <p id="m-message-e" className="field-error">{errors.message.message}</p> : null}</div>
      <div className="absolute left-[-9999px]" aria-hidden="true"><label htmlFor="m-website">Leave this empty</label><input id="m-website" tabIndex={-1} autoComplete="off" {...form.register("website")} /></div>
      {error ? <p role="alert" className="bg-[#f6e3dc] p-4 text-[#6f2115]">{error}</p> : null}
      <button className="btn btn-solid justify-self-start" disabled={isSubmitting}>{isSubmitting ? "Sending" : error ? "Try Again" : "Send Message"}</button>
    </form>
  );
}

export function ReviewForm() {
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [error, setError] = useState("");
  const [state, setState] = useState<"idle" | "busy" | "done">("idle");
  if (state === "done") return <div role="status" className="bg-sage-pale p-8"><h2 className="heading text-forest">Thank you</h2><p className="mt-3">The team will check your stay before anything is published.</p></div>;
  const submit = async (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    const f = new FormData(e.currentTarget);
    setState("busy"); setError(""); setErrors({});
    try {
      await api("/api/reviews", { body: { guestName: f.get("guestName"), stayDate: f.get("stayDate"), bookingId: f.get("bookingId"), rating: Number(f.get("rating")), text: f.get("text"), consent: f.get("consent") === "on", website: f.get("website") } });
      setState("done");
    } catch (err) { setErrors((err as ApiError).details?.fields ?? {}); setError((err as Error).message); setState("idle"); }
  };
  const E = ({ n }: { n: string }) => (errors[n] ? <p id={`r-${n}-e`} className="field-error">{errors[n]}</p> : null);
  const a11y = (n: string) => ({ "aria-invalid": Boolean(errors[n]), "aria-describedby": errors[n] ? `r-${n}-e` : undefined });
  return (
    <form noValidate onSubmit={submit} className="relative grid gap-5">
      <div><label className="field-label" htmlFor="r-name">Your name</label><input id="r-name" name="guestName" autoComplete="name" className="field" {...a11y("guestName")} />{E({ n: "guestName" })}</div>
      <div><label className="field-label" htmlFor="r-date">Month of your stay</label><input id="r-date" name="stayDate" className="field" {...a11y("stayDate")} />{E({ n: "stayDate" })}</div>
      <div><label className="field-label" htmlFor="r-booking">Booking ID (optional)</label><input id="r-booking" name="bookingId" className="field uppercase" /></div>
      <div><label className="field-label" htmlFor="r-rating">Rating</label><select id="r-rating" name="rating" className="field" defaultValue="" {...a11y("rating")}><option value="" disabled>Choose</option>{[5, 4, 3, 2, 1].map((n) => <option key={n} value={n}>{n} out of 5</option>)}</select>{E({ n: "rating" })}</div>
      <div><label className="field-label" htmlFor="r-text">Your review</label><textarea id="r-text" name="text" rows={6} className="field" {...a11y("text")} />{E({ n: "text" })}</div>
      <label className="flex items-start gap-3"><input type="checkbox" name="consent" className="mt-1.5 size-4 accent-forest" {...a11y("consent")} /><span>Dream Stays may publish my first name, words and month of stay.</span></label>{E({ n: "consent" })}
      <div className="absolute left-[-9999px]" aria-hidden="true"><label htmlFor="r-website">Leave this empty</label><input id="r-website" name="website" tabIndex={-1} autoComplete="off" /></div>
      {error ? <p role="alert" className="bg-[#f6e3dc] p-4 text-[#6f2115]">{error}</p> : null}
      <button className="btn btn-solid justify-self-start" disabled={state === "busy"}>{state === "busy" ? "Sending" : "Send Review"}</button>
    </form>
  );
}
