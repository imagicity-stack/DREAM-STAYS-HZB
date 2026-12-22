"use client";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import type { Field } from "@/content/fields";
import { api } from "@/lib/api";
import { formatDateTime } from "@/lib/dates";
import { RATE_PRECEDENCE } from "@/lib/pricing";
import type { MediaRecord } from "@/lib/types";
import { emptyFor, Fields } from "./FieldEditor";
import { ReviewPanel, type Moderation } from "./ReviewPanel";
import { Modal, Notice, Page, State, Tag, useAction, useApi } from "./ui";

type Doc = Record<string, unknown>;
export interface Entry { id: string; status: string; hasDraft: boolean; data: Doc; live: Doc | null; updatedAt: string; publishedAt?: string; moderation?: Moderation }
export const STATE_LABELS: Record<string, string> = { draft: "Draft", published: "Live", unpublished: "Hidden", archived: "Archived", default: "Starter text" };

export interface EditorProps {
  collection: string; id: string; label: string; description: string; fields: Field[]; titleField?: string; previewPath: string; backHref: string;
  singleton: boolean; readOnly: boolean; folder: string; canVerify?: boolean; canMedia: boolean;
}

function Versions({ base, onRestored, onClose }: { base: string; onRestored: () => void; onClose: () => void }) {
  const { data, error, loading, reload } = useApi<{ items: { id: string; createdAt: string; byName: string }[] }>(`${base}/versions`);
  const act = useAction();
  return (
    <Modal title="Earlier versions" onClose={onClose}>
      <p className="mb-3">Restoring makes a draft from that version. Visitors see it once you publish.</p>
      <State loading={loading} error={error} retry={reload} empty={data && !data.items.length ? "Nothing has been published yet." : false} />
      <Notice error={act.error} />
      <ul>{data?.items.map((v, i) => <li key={v.id} className="flex items-center justify-between gap-4 border-b border-[#cfc6b6] py-2"><span>{formatDateTime(v.createdAt)}<span className="block text-[0.88rem] text-charcoal/75">{v.byName}{i ? "" : ", latest published"}</span></span><button type="button" className="abtn" disabled={act.busy} onClick={async () => { if (await act.run(() => api(base, { body: { action: "restore", versionId: v.id } }))) onRestored(); }}>Restore as draft</button></li>)}</ul>
    </Modal>
  );
}

export function Editor(p: EditorProps) {
  const router = useRouter();
  const isNew = p.id === "new";
  const base = `/api/admin/content/${p.collection}/${p.id}`;
  const { data: entry, error, loading, reload } = useApi<Entry>(isNew ? null : base);
  const media = useApi<{ items: MediaRecord[] }>(p.canMedia ? "/api/admin/media" : null);
  const [data, setData] = useState<Doc | null>(isNew ? emptyFor(p.fields) : null);
  const [dirty, setDirty] = useState(false);
  const [seen, setSeen] = useState<Entry | null>(null);
  const [versions, setVersions] = useState(false);
  const [confirm, setConfirm] = useState("");
  const { busy, error: actionError, fields: errors, done, run } = useAction();
  // Take the server's copy when it changes, unless there is unsaved typing.
  if (entry && entry !== seen && !dirty) { setSeen(entry); setData({ ...emptyFor(p.fields), ...entry.data }); }

  useEffect(() => {
    if (!dirty) return;
    const warn = (e: BeforeUnloadEvent) => e.preventDefault();
    addEventListener("beforeunload", warn);
    return () => removeEventListener("beforeunload", warn);
  }, [dirty]);

  const store = async () => {
    if (isNew) return (await api<{ id: string }>(`/api/admin/content/${p.collection}`, { body: { data } })).id;
    if (dirty) await api(base, { method: "PUT", body: { data } });
    return p.id;
  };
  const after = (id: string) => { setDirty(false); if (isNew) router.replace(`/admin/content/${p.collection}/${id}`); else reload(); };
  const save = async () => { let id = ""; if (await run(async () => { id = await store(); }, "Draft saved. Visitors do not see it yet.")) after(id); };
  const publish = async () => {
    let id = "";
    const ok = await run(async () => { id = await store(); await api(`/api/admin/content/${p.collection}/${id}`, { body: { action: "publish" } }); }, "Published. Visitors can see it now.");
    if (ok || id) after(id || p.id);
  };
  const act = async (action: string, message: string) => { if (await run(() => api(base, { body: { action } }), message)) { setDirty(false); setConfirm(""); reload(); } };
  const preview = async () => {
    // Open the tab during the click, so the browser does not block it.
    const tab = window.open("about:blank", "_blank");
    let id = "";
    if (await run(async () => { id = await store(); })) {
      if (tab) tab.location.href = `/api/preview?path=${encodeURIComponent(p.collection === "rooms" ? `/stay/${data?.slug ?? ""}` : p.previewPath)}`;
      after(id);
    } else tab?.close();
  };
  const remove = async () => { if (await run(() => api(base, { method: "DELETE" }))) { setDirty(false); router.replace(p.backHref); } };

  const title = isNew ? `New ${p.label.toLowerCase()}` : p.singleton ? p.label : String(data?.[p.titleField ?? ""] || p.label);
  return (
    <Page title={title} intro={p.description} actions={<Link className="abtn" href={p.backHref}>Back</Link>}>
      <State loading={!data && loading} error={error} retry={reload} />
      {data ? (
        <div className="grid items-start gap-8 xl:grid-cols-[minmax(0,1fr)_19rem]">
          <form onSubmit={(e) => { e.preventDefault(); void save(); }} className={p.fields.some((f) => f.group) ? "" : "bg-white p-6"} id="editor">
            <Fields fields={p.fields} data={data} onChange={(d) => { setData(d); setDirty(true); }} ctx={{ media: media.data?.items ?? [], folder: p.folder, errors, reloadMedia: media.reload, readOnly: p.readOnly, locked: p.collection === "testimonials" && !isNew && seen?.data.rating ? ["rating"] : undefined }} />
          </form>
          <aside className="space-y-5 xl:sticky xl:top-6">
            <div className="space-y-3 bg-white p-5">
              <p className="flex flex-wrap gap-2">{isNew ? <Tag tone="draft">Not saved</Tag> : <Tag tone={entry?.status ?? ""}>{p.singleton && !entry?.live ? "Starter text" : STATE_LABELS[entry?.status ?? ""]}</Tag>}{entry?.hasDraft && entry.live ? <Tag tone="draft">Has unpublished changes</Tag> : null}{dirty ? <Tag tone="draft">Unsaved</Tag> : null}</p>
              {entry?.publishedAt ? <p className="text-[0.88rem] text-charcoal/75">Published {formatDateTime(entry.publishedAt)}</p> : null}
              <Notice error={actionError} done={done} />
              {Object.keys(errors).length ? <ul className="list-disc pl-5 text-[0.9rem] text-[#8f2c1e]">{Object.entries(errors).map(([k, v]) => <li key={k}>{v}</li>)}</ul> : null}
              {p.readOnly ? <p>You can view this, but not change it.</p> : <>
                <button form="editor" className="abtn w-full" disabled={busy || (!dirty && !isNew)}>Save draft</button>
                {p.collection === "coupons" ? null : <button type="button" className="abtn w-full" disabled={busy} onClick={() => void preview()}>Preview privately</button>}
                <button type="button" className="abtn abtn-main w-full" disabled={busy} onClick={() => void publish()}>Publish</button>
              </>}
            </div>
            {!p.readOnly && !isNew ? <div className="flex flex-wrap gap-2 bg-white p-5">
              <button type="button" className="abtn" onClick={() => setVersions(true)}>Earlier versions</button>
              {entry?.hasDraft && (entry.live || p.singleton) ? <button type="button" className="abtn" disabled={busy} onClick={() => void act("discard", "Draft thrown away.")}>Discard draft</button> : null}
              {entry?.status === "published" && !p.singleton ? <button type="button" className="abtn" disabled={busy} onClick={() => void act("unpublish", "Hidden from visitors.")}>Hide from site</button> : null}
              {entry?.live && entry.status !== "archived" && !p.singleton ? <button type="button" className="abtn" disabled={busy} onClick={() => void act("archive", "Archived.")}>Archive</button> : null}
              {entry?.status === "archived" ? <button type="button" className="abtn" disabled={busy} onClick={() => void act("unarchive", "Back in the list. Publish it to show it.")}>Bring back</button> : null}
              {p.singleton ? null : confirm ? <><button type="button" className="abtn abtn-danger" disabled={busy} onClick={() => void remove()}>Yes, delete for good</button><button type="button" className="abtn" onClick={() => setConfirm("")}>Keep it</button></> : <button type="button" className="abtn abtn-danger" onClick={() => setConfirm("delete")}>Delete</button>}
            </div> : null}
            {p.collection === "rooms" ? <div className="bg-white p-5"><h2 className="font-serif text-[1.4rem] text-forest">Which rate applies</h2><ol className="mt-2 list-decimal pl-5">{RATE_PRECEDENCE.map((r) => <li key={r}>{r}</li>)}</ol><p className="mt-3 text-[0.9rem]">The first one that is set wins, night by night. A confirmed stay keeps the price it was confirmed at.</p>{p.readOnly ? null : <p className="mt-3"><Link className="underline" href="/admin/availability">Close this room for some dates</Link></p>}</div> : null}
            {p.collection === "offers" || p.collection === "coupons" ? <div className="bg-white p-5 text-[0.95rem]"><h2 className="font-serif text-[1.4rem] text-forest">How discounts combine</h2><p className="mt-2">The best matching offer applies first, one at a time. A coupon then comes off what is left. The server checks both again when a stay is confirmed.</p></div> : null}
            {p.collection === "testimonials" && !isNew ? <ReviewPanel id={p.id} rating={Number(seen?.data.rating ?? 0)} canVerify={Boolean(p.canVerify)} onChange={() => { setDirty(false); reload(); }} /> : null}
          </aside>
        </div>
      ) : null}
      {versions ? <Versions base={base} onClose={() => setVersions(false)} onRestored={() => { setVersions(false); setDirty(false); reload(); }} /> : null}
    </Page>
  );
}
