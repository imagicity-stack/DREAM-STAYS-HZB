"use client";
import Link from "next/link";
import { useState } from "react";
import { api } from "@/lib/api";
import { inr } from "@/lib/format";
import type { Entry } from "./Editor";
import { STATE_LABELS } from "./Editor";
import { Notice, Page, State, Table, Tag, useAction, useApi } from "./ui";

function extra(collection: string, e: Entry): string {
  const d = e.data;
  if (collection === "rooms") return d.baseRate ? `${inr(Number(d.baseRate))} a night` : "Rate on request";
  if (collection === "offers" || collection === "coupons") return `${d.discountType === "percent" ? `${d.value ?? 0}%` : inr(Number(d.value ?? 0))} off${d.active ? "" : ", turned off"}`;
  if (collection === "amenities") return d.confirmed ? "Confirmed" : "Not confirmed by the owner";
  if (collection === "destinations") return d.verified ? "Verified" : "Details not verified";
  if (collection === "testimonials") return `${d.rating ?? "No"} rating. ${e.moderation?.stayVerified ? "Stay verified" : "Stay not verified"}, ${e.moderation?.decision ?? "pending"}`;
  return String(d.category ?? d.moment ?? "");
}
export function ContentList({ collection, label, singular, description, titleField, canManage }: { collection: string; label: string; singular: string; description: string; titleField: string; canManage: boolean }) {
  const { data, error, loading, reload } = useApi<{ items: Entry[] }>(`/api/admin/content/${collection}`);
  const [archived, setArchived] = useState(false);
  const { busy, error: orderError, run } = useAction();
  const items = data?.items.filter((e) => (e.status === "archived") === archived) ?? [];
  const move = async (i: number, by: number) => {
    const ids = items.map((e) => e.id);
    const [x] = ids.splice(i, 1);
    ids.splice(i + by, 0, x!);
    if (await run(() => api(`/api/admin/content/${collection}`, { body: { order: ids } }))) reload();
  };
  return (
    <Page title={label} intro={description} actions={<><button type="button" className="abtn" aria-pressed={archived} onClick={() => setArchived(!archived)}>{archived ? "Show current" : "Show archived"}</button>{canManage ? <Link className="abtn abtn-main" href={`/admin/content/${collection}/new`}>Add {singular.toLowerCase()}</Link> : null}</>}>
      <Notice error={orderError} />
      <State loading={loading && !data} error={error} retry={reload} empty={data && !items.length ? (archived ? "Nothing archived." : `Nothing here yet. Add the first ${singular.toLowerCase()}.`) : false} />
      {items.length ? <Table label={label} head={[singular, "Details", "Status", ...(canManage ? ["Order"] : [])]}>{items.map((e, i) => <tr key={e.id}><td><Link className="underline" href={`/admin/content/${collection}/${e.id}`}>{String(e.data[titleField] || "Untitled")}</Link></td><td>{extra(collection, e)}</td><td className="space-x-1"><Tag tone={e.status}>{STATE_LABELS[e.status]}</Tag>{e.hasDraft && e.live ? <Tag tone="draft">Has a draft</Tag> : null}</td>{canManage ? <td className="whitespace-nowrap"><button type="button" className="abtn !px-3" aria-label="Move up" disabled={busy || !i} onClick={() => void move(i, -1)}>↑</button> <button type="button" className="abtn !px-3" aria-label="Move down" disabled={busy || i === items.length - 1} onClick={() => void move(i, 1)}>↓</button></td> : null}</tr>)}</Table> : null}
    </Page>
  );
}

export function PagesIndex({ title, groups }: { title: string; groups: { collection: string; items: { id: string; label: string; description: string }[] }[] }) {
  return (
    <Page title={title} intro="Edit, preview privately, then publish. Changes reach visitors without a new deployment.">
      <div className="space-y-8">{groups.map((g) => <PageGroup key={g.collection} {...g} />)}</div>
    </Page>
  );
}
function PageGroup({ collection, items }: { collection: string; items: { id: string; label: string; description: string }[] }) {
  const { data, error, loading, reload } = useApi<{ items: { id: string; status: string; hasDraft: boolean }[] }>(`/api/admin/content/${collection}`);
  return <><State loading={loading && !data} error={error} retry={reload} /><ul className="bg-white">{items.map((s) => { const e = data?.items.find((x) => x.id === s.id); return <li key={s.id} className="border-b border-[#ebe5d9] last:border-0"><Link href={`/admin/pages/${collection}/${s.id}`} className="flex flex-wrap items-center justify-between gap-3 p-4 hover:bg-sage-pale"><span>{s.label}<span className="block text-[0.9rem] text-charcoal/75">{s.description}</span></span><span className="space-x-1">{e ? <Tag tone={e.status}>{e.status === "draft" ? "Starter text" : STATE_LABELS[e.status]}</Tag> : null}{e?.hasDraft ? <Tag tone="draft">Has a draft</Tag> : null}</span></Link></li>; })}</ul></>;
}
