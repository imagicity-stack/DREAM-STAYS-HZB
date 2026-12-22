"use client";
import { X } from "lucide-react";
import { useCallback, useEffect, useRef, useState } from "react";
import { api, ApiError } from "@/lib/api";
import { cx } from "@/lib/format";

/** Fetches through the staff API and refetches when `tick` changes. Keeps old data on screen while it reloads. */
export function useApi<T>(url: string | null, tick = 0) {
  const [data, setData] = useState<T | null>(null);
  const [error, setError] = useState("");
  const [again, setAgain] = useState(0);
  const [settled, setSettled] = useState("");
  const key = `${url} ${tick} ${again}`;
  useEffect(() => {
    if (!url) return;
    const stop = new AbortController();
    api<T>(url, { signal: stop.signal })
      .then((d) => { setData(d); setError(""); setSettled(key); })
      .catch((e: Error) => {
        if (e.name === "AbortError") return;
        if ((e as ApiError).status === 401) { location.assign("/admin/login"); return; }
        setError(e.message);
        setSettled(key);
      });
    return () => stop.abort();
  }, [url, key]);
  const reload = useCallback(() => setAgain((n) => n + 1), []);
  return { data, error, loading: Boolean(url) && settled !== key, reload };
}

/** Runs one change at a time and holds its error. */
export function useAction() {
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [fields, setFields] = useState<Record<string, string>>({});
  const [done, setDone] = useState("");
  const running = useRef(false);
  const run = useCallback(async (work: () => Promise<unknown>, success = "") => {
    if (running.current) return false;
    running.current = true;
    setBusy(true); setError(""); setFields({}); setDone("");
    try {
      await work();
      setDone(success);
      return true;
    } catch (e) {
      const err = e as ApiError;
      setError(err.message);
      const found = err.details?.fields ?? {};
      // Bookings are sent as { booking: {...} }, so drop that prefix from field names.
      setFields(Object.fromEntries(Object.entries(found).map(([k, v]) => [k.replace(/^(booking|data)\./, ""), v])));
      return false;
    } finally {
      running.current = false;
      setBusy(false);
    }
  }, []);
  return { busy, error, fields, done, run, setError };
}

export function Page({ title, intro, actions, children }: { title: string; intro?: string; actions?: React.ReactNode; children: React.ReactNode }) {
  return (
    <>
      <header className="mb-7 flex flex-wrap items-end justify-between gap-4"><div><h1 className="font-serif text-[2.4rem] leading-tight text-forest">{title}</h1>{intro ? <p className="mt-1 max-w-2xl text-charcoal/80">{intro}</p> : null}</div>{actions ? <div className="flex flex-wrap gap-2">{actions}</div> : null}</header>
      {children}
    </>
  );
}

export function State({ loading, error, empty, retry }: { loading?: boolean; error?: string; empty?: string | false; retry?: () => void }) {
  if (error) return <div role="alert" className="my-4 flex flex-wrap items-center justify-between gap-3 bg-[#f6e3dc] p-4 text-[#6f2115]"><p>{error}</p>{retry ? <button type="button" className="abtn" onClick={retry}>Try again</button> : null}</div>;
  if (loading) return <p role="status" className="my-6 text-charcoal/75">Loading</p>;
  if (empty) return <p className="my-6 bg-white p-6 text-charcoal/80">{empty}</p>;
  return null;
}
export function Notice({ done, error }: { done?: string; error?: string }) {
  return <div aria-live="polite">{error ? <p role="alert" className="my-3 bg-[#f6e3dc] p-3 text-[#6f2115]">{error}</p> : done ? <p className="my-3 bg-sage-pale p-3 text-forest">{done}</p> : null}</div>;
}

export function Label({ text, error, help, children, className }: { text: string; error?: string; help?: string; children: React.ReactNode; className?: string }) {
  return <label className={cx("block", className)}><span className="mb-1 block text-[0.92rem] font-medium">{text}</span>{children}{help ? <span className="mt-1 block text-[0.85rem] text-charcoal/75">{help}</span> : null}{error ? <span role="alert" className="field-error block">{error}</span> : null}</label>;
}

export function Modal({ title, onClose, children, wide }: { title: string; onClose: () => void; children: React.ReactNode; wide?: boolean }) {
  const ref = useRef<HTMLDialogElement>(null);
  useEffect(() => {
    const el = ref.current;
    if (el && !el.open) el.showModal();
  }, []);
  return (
    <dialog ref={ref} aria-label={title} onClose={onClose} onClick={(e) => { if (e.target === e.currentTarget) e.currentTarget.close(); }} className={cx("locks m-auto max-h-[92dvh] w-[calc(100%-1.5rem)] overflow-y-auto bg-ivory p-6 backdrop:bg-forest-deep/60", wide ? "max-w-5xl" : "max-w-xl")}>
      <div className="mb-4 flex items-start justify-between gap-4"><h2 className="font-serif text-[1.8rem] leading-tight text-forest">{title}</h2><button type="button" className="grid size-10 shrink-0 place-items-center" aria-label="Close" onClick={() => ref.current?.close()}><X size={20} aria-hidden /></button></div>
      {children}
    </dialog>
  );
}

const TONES: Record<string, string> = {
  new_enquiry: "bg-[#fbeeb8] text-[#5c4700]", pending_confirmation: "bg-[#fbeeb8] text-[#5c4700]", confirmed: "bg-[#d5e4f7] text-[#173f6d]", checked_in: "bg-[#e6daf3] text-[#4b2478]",
  checked_out: "bg-[#e4e4e0] text-[#3d3d3a]", cancelled: "bg-[#f6dcd6] text-[#7c2315]", no_show: "bg-[#f6dcd6] text-[#7c2315]", converted: "bg-[#d5e4f7] text-[#173f6d]",
  paid: "bg-[#d6e9d9] text-[#1d4d2a]", partial: "bg-[#fbeeb8] text-[#5c4700]", unpaid: "bg-[#f6dcd6] text-[#7c2315]", published: "bg-[#d6e9d9] text-[#1d4d2a]", draft: "bg-[#fbeeb8] text-[#5c4700]",
};
export const Tag = ({ tone, children }: { tone: string; children: React.ReactNode }) => <span className={cx("inline-block whitespace-nowrap px-2 py-0.5 text-[0.82rem]", TONES[tone] ?? "bg-[#e4e4e0] text-[#3d3d3a]")}>{children}</span>;

export function Table({ head, children, label }: { head: string[]; children: React.ReactNode; label: string }) {
  return <div className="overflow-x-auto bg-white" tabIndex={0} role="region" aria-label={label}><table className="atable w-full min-w-[44rem] text-left"><thead><tr>{head.map((h) => <th key={h} scope="col">{h}</th>)}</tr></thead><tbody>{children}</tbody></table></div>;
}

/** A plain link, because the browser downloads the file. */
export const ExportLink = ({ kind }: { kind: "bookings" | "enquiries" | "guests" | "payments" }) => <a className="abtn self-end" download href={`/api/admin/export/${kind}`}>Export CSV</a>;
