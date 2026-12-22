"use client";
import { useState } from "react";
import type { Field } from "@/content/fields";
import { cx, slugify } from "@/lib/format";
import type { MediaRecord } from "@/lib/types";
import { MediaPicker, Thumb } from "./Media";
import { Label, useApi } from "./ui";

type Doc = Record<string, unknown>;
export interface EditorContext { media: MediaRecord[]; folder: string; errors: Record<string, string>; reloadMedia: () => void; readOnly: boolean; locked?: string[] }

export function emptyFor(fields: Field[]): Doc {
  return Object.fromEntries(fields.map((f) => [f.name, f.type === "toggle" ? false : ["number", "money", "media"].includes(f.type) ? null : ["multiselect", "tags", "refs", "mediaList", "list"].includes(f.type) ? [] : ""]));
}
const moved = <T,>(list: T[], i: number, by: number) => { const next = [...list]; const [x] = next.splice(i, 1); next.splice(i + by, 0, x!); return next; };

function Order({ i, n, label, onMove, onRemove }: { i: number; n: number; label: string; onMove: (by: number) => void; onRemove: () => void }) {
  return <span className="flex gap-1"><button type="button" className="abtn !px-3" aria-label={`Move ${label} up`} disabled={!i} onClick={() => onMove(-1)}>↑</button><button type="button" className="abtn !px-3" aria-label={`Move ${label} down`} disabled={i === n - 1} onClick={() => onMove(1)}>↓</button><button type="button" className="abtn" aria-label={`Remove ${label}`} onClick={onRemove}>Remove</button></span>;
}

function MediaField({ f, value, onChange, ctx }: { f: Field; value: unknown; onChange: (v: unknown) => void; ctx: EditorContext }) {
  const [open, setOpen] = useState(false);
  const many = f.type === "mediaList";
  const ids = many ? ((value as string[]) ?? []) : value ? [value as string] : [];
  return (
    <div>
      {ids.length ? <ul className={cx("mb-2 grid gap-3", many ? "sm:grid-cols-2" : "")}>{ids.map((id, i) => { const m = ctx.media.find((x) => x.id === id); return (
        <li key={id} className="flex items-center gap-3 bg-ivory p-2"><span className="h-16 w-20 shrink-0 overflow-hidden">{m ? <Thumb media={m} all={ctx.media} /> : <span className="grid size-full place-items-center bg-[#f6dcd6] text-[0.8rem]">Missing</span>}</span><span className="min-w-0 grow"><span className="block truncate">{m?.title ?? "File not found"}</span>{m && !m.alt && m.kind === "image" ? <span className="text-[0.85rem] text-[#8f2c1e]">Add alt text in the library before publishing</span> : null}
          {many ? <Order i={i} n={ids.length} label={m?.title ?? "photo"} onMove={(by) => onChange(moved(ids, i, by))} onRemove={() => onChange(ids.filter((x) => x !== id))} /> : <button type="button" className="link block" onClick={() => onChange(null)}>Remove</button>}</span></li>); })}</ul> : null}
      <button type="button" className="abtn" onClick={() => setOpen(true)}>{many ? "Add photos" : ids.length ? "Change" : `Choose a ${f.mediaKind === "video" ? "video" : "photo"}`}</button>
      {open ? <MediaPicker kind={f.mediaKind ?? "image"} multiple={many} folder={f.mediaKind === "video" ? "videos" : ctx.folder} onClose={() => setOpen(false)} onPick={(items) => { ctx.reloadMedia(); onChange(many ? [...new Set([...ids, ...items.map((m) => m.id)])] : items[0]!.id); setOpen(false); }} /> : null}
    </div>
  );
}

function RefsField({ f, value, onChange }: { f: Field; value: string[]; onChange: (v: string[]) => void }) {
  const { data, error } = useApi<{ items: { id: string; status: string; data: Doc }[] }>(`/api/admin/content/${f.source}`);
  if (error) return <p className="text-[#8f2c1e]">{error}</p>;
  const options = data?.items.filter((i) => i.status !== "archived") ?? [];
  if (data && !options.length) return <p className="text-charcoal/75">Nothing to choose from yet.</p>;
  return <div className="flex flex-wrap gap-x-6">{options.map((o) => <label key={o.id} className="flex items-center gap-2 py-1.5"><input type="checkbox" className="size-5" checked={value.includes(o.id)} onChange={(e) => onChange(e.target.checked ? [...value, o.id] : value.filter((x) => x !== o.id))} />{String(o.data.name ?? o.data.label ?? o.id)}{o.status === "published" ? "" : " (not published)"}</label>)}</div>;
}

function TagsField({ label, value, onChange }: { label: string; value: string[]; onChange: (v: string[]) => void }) {
  const [text, setText] = useState("");
  const add = () => { const v = text.trim(); if (v && !value.includes(v)) onChange([...value, v]); setText(""); };
  return (
    <div>
      {value.length ? <ul className="mb-2 flex flex-wrap gap-2">{value.map((t) => <li key={t} className="flex items-center gap-1 bg-sage-pale pl-3">{t}<button type="button" className="px-2 py-1" aria-label={`Remove ${t}`} onClick={() => onChange(value.filter((x) => x !== t))}>×</button></li>)}</ul> : null}
      <div className="flex gap-2"><input className="field" aria-label={`Add to ${label}`} value={text} maxLength={80} onChange={(e) => setText(e.target.value)} onBlur={add} onKeyDown={(e) => { if (e.key === "Enter") { e.preventDefault(); add(); } }} /><button type="button" className="abtn" onClick={add}>Add</button></div>
    </div>
  );
}

function One({ f, path, data, set, ctx }: { f: Field; path: string; data: Doc; set: (v: unknown) => void; ctx: EditorContext }) {
  const value = data[f.name];
  const error = ctx.errors[path];
  const label = `${f.label}${f.required ? "" : " (optional)"}`;
  const disabled = ctx.locked?.includes(f.name);
  const block = (children: React.ReactNode) => <div role="group" aria-label={f.label}><p className="mb-1 text-[0.92rem] font-medium">{f.label}</p>{f.help ? <p className="mb-2 text-[0.85rem] text-charcoal/75">{f.help}</p> : null}{children}{error ? <p role="alert" className="field-error">{error}</p> : null}</div>;
  switch (f.type) {
    case "toggle": return <div><label className="flex items-center gap-3 py-2"><input type="checkbox" className="size-5" checked={Boolean(value)} onChange={(e) => set(e.target.checked)} />{f.label}</label>{f.help ? <p className="text-[0.85rem] text-charcoal/75">{f.help}</p> : null}{error ? <p role="alert" className="field-error">{error}</p> : null}</div>;
    case "textarea": return <Label text={label} help={f.help} error={error}><textarea className="field" rows={(f.max ?? 20000) > 2000 ? 12 : 3} value={String(value ?? "")} onChange={(e) => set(e.target.value)} /></Label>;
    case "select": return <Label text={label} help={f.help} error={error}><select className="field" value={String(value ?? "")} onChange={(e) => set(e.target.value)}><option value="">Choose</option>{f.options?.map((o) => <option key={o.value} value={o.value}>{o.label}</option>)}</select></Label>;
    case "multiselect": { const v = (value as string[]) ?? []; return block(<div className="flex flex-wrap gap-x-6">{f.options?.map((o) => <label key={o.value} className="flex items-center gap-2 py-1.5"><input type="checkbox" className="size-5" checked={v.includes(o.value)} onChange={(e) => set(e.target.checked ? [...v, o.value] : v.filter((x) => x !== o.value))} />{o.label}</label>)}</div>); }
    case "number": case "money": return <Label text={f.type === "money" ? `${label}, in rupees` : label} help={disabled ? "Use the review panel to change this with a reason" : f.help} error={error}><input type="number" className="field" disabled={disabled} min={f.min} max={f.max} step={f.type === "money" ? 1 : "any"} value={value === null || value === undefined ? "" : String(value)} onChange={(e) => set(e.target.value === "" ? null : Number(e.target.value))} /></Label>;
    case "slug": return <Label text={label} help={f.help ?? "Lowercase letters, numbers and hyphens"} error={error}><input className="field" value={String(value ?? "")} onChange={(e) => set(e.target.value.toLowerCase())} onFocus={() => { if (!value && data.name) set(slugify(String(data.name))); }} /></Label>;
    case "tags": return block(<TagsField label={f.label} value={(value as string[]) ?? []} onChange={set} />);
    case "refs": return block(<RefsField f={f} value={(value as string[]) ?? []} onChange={set} />);
    case "media": case "mediaList": return block(<MediaField f={f} value={value} onChange={set} ctx={ctx} />);
    case "list": {
      const rows = (value as Doc[]) ?? [];
      return block(<div className="space-y-4">
        {rows.map((row, i) => <div key={String(row.id || i)} className="border border-[#cfc6b6] p-4"><div className="mb-3 flex flex-wrap items-center justify-between gap-2"><p className="font-medium">{f.itemLabel} {i + 1}</p><Order i={i} n={rows.length} label={`${f.itemLabel} ${i + 1}`} onMove={(by) => set(moved(rows, i, by))} onRemove={() => set(rows.filter((_, j) => j !== i))} /></div><Fields fields={f.fields ?? []} data={row} prefix={`${path}.${i}.`} onChange={(next) => set(rows.map((r, j) => (j === i ? next : r)))} ctx={ctx} /></div>)}
        {rows.length < (f.max ?? 40) ? <button type="button" className="abtn" onClick={() => set([...rows, { id: crypto.randomUUID().slice(0, 8), ...emptyFor(f.fields ?? []) }])}>Add {f.itemLabel?.toLowerCase() ?? "item"}</button> : null}
      </div>);
    }
    default: return <Label text={label} help={f.help} error={error}><input className="field" type={f.type === "url" ? "text" : f.type} inputMode={f.type === "url" ? "url" : undefined} maxLength={f.type === "text" ? (f.max ?? 300) : undefined} value={String(value ?? "")} onChange={(e) => set(e.target.value)} /></Label>;
  }
}

export function Fields({ fields, data, prefix = "", onChange, ctx }: { fields: Field[]; data: Doc; prefix?: string; onChange: (d: Doc) => void; ctx: EditorContext }) {
  const groups = [...new Set(fields.map((f) => f.group ?? ""))];
  return (
    <>{groups.map((g) => (
      <fieldset key={g} disabled={ctx.readOnly} className={g ? "mb-6 min-w-0 bg-white p-6" : "min-w-0"}>
        {g ? <legend className="float-left mb-4 w-full font-serif text-[1.6rem] text-forest">{g}</legend> : null}
        <div className="clear-both grid gap-5 sm:grid-cols-2">{fields.filter((f) => (f.group ?? "") === g).map((f) => <div key={f.name} className={cx("min-w-0", !f.half && "sm:col-span-2")}><One f={f} path={`${prefix}${f.name}`} data={data} set={(v) => onChange({ ...data, [f.name]: v })} ctx={ctx} /></div>)}</div>
      </fieldset>))}</>
  );
}
