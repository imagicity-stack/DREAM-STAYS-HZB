"use client";
import { useEffect, useRef, useState } from "react";
import { api, ApiError } from "@/lib/api";
import { cx } from "@/lib/format";
import { MEDIA_FOLDERS } from "@/lib/media-folders";
import type { MediaRecord } from "@/lib/types";
import { Label, Modal, Notice, Page, State, Tag, useAction, useApi } from "./ui";
import { ACCEPT, rejectFile, uploadMedia } from "./upload";

export const thumb = (m: Pick<MediaRecord, "id" | "version">, w = 320) => `/api/admin/media/${m.id}/file?w=${w}&v=${m.version}`;

export function Thumb({ media: m, className, all }: { media: MediaRecord; className?: string; all?: MediaRecord[] }) {
  const poster = m.kind === "video" ? all?.find((x) => x.id === m.posterId) : m;
  // Private staff files need the session cookie, so the image optimiser cannot fetch them.
  // eslint-disable-next-line @next/next/no-img-element
  return poster ? <img src={thumb(poster)} alt={m.alt || m.title} loading="lazy" className={cx("size-full object-cover", className)} style={{ objectPosition: `${m.focalX}% ${m.focalY}%` }} /> : <span className={cx("grid size-full place-items-center bg-sage-pale text-[0.85rem]", className)}>Video</span>;
}

// ------------------------------------------------------------------- uploads

interface Job { key: string; file: File; progress: number; state: "waiting" | "sending" | "processing" | "done" | "failed"; error?: string; preview?: string }
export function Uploader({ folder, onUploaded }: { folder: string; onUploaded: (m: MediaRecord) => void }) {
  const [jobs, setJobs] = useState<Job[]>([]);
  const [over, setOver] = useState(false);
  const input = useRef<HTMLInputElement>(null);
  const urls = useRef<string[]>([]);
  useEffect(() => () => urls.current.forEach((u) => URL.revokeObjectURL(u)), []);
  const set = (key: string, change: Partial<Job>) => setJobs((v) => v.map((j) => (j.key === key ? { ...j, ...change } : j)));
  const start = async (job: Job) => {
    set(job.key, { state: "sending", progress: 0, error: undefined });
    try {
      onUploaded(await uploadMedia(job.file, { folder }, (n) => set(job.key, { progress: n, state: n >= 1 ? "processing" : "sending" })));
      set(job.key, { state: "done", progress: 1 });
    } catch (e) { set(job.key, { state: "failed", error: (e as Error).message }); }
  };
  const add = async (files: FileList | null) => {
    const list = [...(files ?? [])].map((file): Job => {
      const error = rejectFile(file);
      const preview = file.type.startsWith("image/") ? URL.createObjectURL(file) : undefined;
      if (preview) urls.current.push(preview);
      return { key: crypto.randomUUID(), file, progress: 0, preview, state: error ? "failed" : "waiting", error: error ?? undefined };
    });
    setJobs((v) => [...list, ...v]);
    const queue = list.filter((j) => !j.error);
    // Two at a time keeps slow connections usable.
    await Promise.all([0, 1].map(async () => { for (let j = queue.shift(); j; j = queue.shift()) await start(j); }));
  };
  return (
    <div className="mb-6">
      <div onDragOver={(e) => { e.preventDefault(); setOver(true); }} onDragLeave={() => setOver(false)} onDrop={(e) => { e.preventDefault(); setOver(false); void add(e.dataTransfer.files); }} className={cx("border border-dashed border-[#8d8371] bg-white p-6 text-center", over && "bg-sage-pale")}>
        <p className="mb-3">Drop photos or videos here. They go into {folder}.</p>
        <button type="button" className="abtn" onClick={() => input.current?.click()}>Choose files</button>
        <input ref={input} type="file" multiple accept={ACCEPT} className="sr-only" tabIndex={-1} aria-label="Choose files to upload" onChange={(e) => { void add(e.target.files); e.target.value = ""; }} />
        <p className="mt-3 text-[0.88rem] text-charcoal/75">Photos up to 25 MB, videos up to 200 MB. Uploads stay private until something using them is published.</p>
      </div>
      {jobs.length ? <ul className="mt-3 space-y-2" aria-label="Uploads">{jobs.map((j) => (
        <li key={j.key} className="flex flex-wrap items-center gap-3 bg-white p-3">
          {/* eslint-disable-next-line @next/next/no-img-element */}
          {j.preview ? <img src={j.preview} alt="" className="size-12 object-cover" /> : <span className="grid size-12 place-items-center bg-sage-pale text-[0.8rem]">Video</span>}
          <span className="min-w-0 grow"><span className="block truncate">{j.file.name}</span>
            {j.state === "failed" ? <span role="alert" className="text-[#8f2c1e]">{j.error}</span> : <><progress className="h-2 w-full accent-forest" max={1} value={j.progress} aria-label={`Upload of ${j.file.name}`} /><span className="text-[0.85rem]" aria-live="polite">{j.state === "done" ? "Ready" : j.state === "processing" ? "Making smaller versions" : j.state === "sending" ? `${Math.round(j.progress * 100)}%` : "Waiting"}</span></>}</span>
          {j.state === "failed" && !rejectFile(j.file) ? <button type="button" className="abtn" onClick={() => void start(j)}>Try again</button> : null}
          {j.state === "done" || j.state === "failed" ? <button type="button" className="abtn" onClick={() => setJobs((v) => v.filter((x) => x.key !== j.key))}>Clear</button> : null}
        </li>))}</ul> : null}
    </div>
  );
}

// ---------------------------------------------------------------------- editor

type Box = { x: number; y: number; width: number; height: number };
const FULL: Box = { x: 0, y: 0, width: 1, height: 1 };
const RATIOS: [string, number | null][] = [["Free", null], ["16:9", 16 / 9], ["9:16", 9 / 16], ["4:3", 4 / 3], ["3:4", 3 / 4], ["4:5", 4 / 5], ["3:2", 1.5], ["1:1", 1], ["21:9", 21 / 9]];

function Cropper({ media, onSaved }: { media: MediaRecord; onSaved: () => void }) {
  const [box, setBox] = useState<Box>(media.crop ?? FULL);
  const [size, setSize] = useState({ w: 1, h: 1 });
  const start = useRef<{ x: number; y: number } | null>(null);
  const frame = useRef<HTMLDivElement>(null);
  const { busy, error, done, run } = useAction();
  const at = (e: React.PointerEvent) => { const r = frame.current!.getBoundingClientRect(); return { x: Math.min(1, Math.max(0, (e.clientX - r.left) / r.width)), y: Math.min(1, Math.max(0, (e.clientY - r.top) / r.height)) }; };
  const ratio = (r: number | null) => {
    if (!r) return setBox(FULL);
    const own = size.w / size.h;
    const width = own > r ? r / own : 1;
    const height = own > r ? 1 : own / r;
    setBox({ x: (1 - width) / 2, y: (1 - height) / 2, width, height });
  };
  const save = async (crop: Box | null) => { if (await run(() => api(`/api/admin/media/${media.id}`, { method: "PATCH", body: { crop } }), crop ? "Cropped." : "Back to the full photo.")) onSaved(); };
  const edge = (k: keyof Box, label: string, max: number) => <Label text={label}><input type="number" className="field" min={k === "width" || k === "height" ? 5 : 0} max={Math.round(max * 100)} value={Math.round(box[k] * 100)} onChange={(e) => { const v = Math.min(max, Math.max(k === "width" || k === "height" ? 0.05 : 0, Number(e.target.value) / 100)); setBox((b) => ({ ...b, [k]: v })); }} /></Label>;
  return (
    <div className="space-y-4">
      <div className="flex flex-wrap gap-2">{RATIOS.map(([label, r]) => <button key={label} type="button" className="abtn" onClick={() => ratio(r)}>{label}</button>)}</div>
      <div ref={frame} className="relative inline-block max-w-full cursor-crosshair touch-none select-none overflow-hidden" onPointerDown={(e) => { e.currentTarget.setPointerCapture(e.pointerId); start.current = at(e); }}
        onPointerMove={(e) => { if (!start.current) return; const a = start.current, b = at(e); const x = Math.min(a.x, b.x), y = Math.min(a.y, b.y); setBox({ x, y, width: Math.min(1 - x, Math.max(0.05, Math.abs(a.x - b.x))), height: Math.min(1 - y, Math.max(0.05, Math.abs(a.y - b.y))) }); }} onPointerUp={() => { start.current = null; }}>
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img src={`/api/admin/media/${media.id}/file?v=${media.version}`} alt={media.alt || media.title} draggable={false} className="max-h-[50vh] max-w-full" onLoad={(e) => setSize({ w: e.currentTarget.naturalWidth, h: e.currentTarget.naturalHeight })} />
        <div aria-hidden className="pointer-events-none absolute border-2 border-ivory shadow-[0_0_0_9999px_rgb(0_0_0/0.55)]" style={{ left: `${box.x * 100}%`, top: `${box.y * 100}%`, width: `${box.width * 100}%`, height: `${box.height * 100}%` }} />
      </div>
      <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">{edge("x", "Left %", 1 - box.width)}{edge("y", "Top %", 1 - box.height)}{edge("width", "Width %", 1 - box.x)}{edge("height", "Height %", 1 - box.y)}</div>
      <Notice error={error} done={done} />
      <div className="flex gap-2"><button type="button" className="abtn abtn-main" disabled={busy} onClick={() => void save(box)}>{busy ? "Working" : "Save crop"}</button>{media.crop ? <button type="button" className="abtn" disabled={busy} onClick={() => void save(null)}>Use full photo</button> : null}</div>
    </div>
  );
}

function MediaEditor({ id, all, folders, onChange, onGone }: { id: string; all: MediaRecord[]; folders: string[]; onChange: () => void; onGone: () => void }) {
  const { data, error: loadError, loading, reload } = useApi<{ media: MediaRecord; usedIn: string[] }>(`/api/admin/media/${id}`);
  const m = data?.media;
  const [draft, setDraft] = useState<Partial<MediaRecord>>({});
  const [tab, setTab] = useState<"details" | "crop">("details");
  const [confirming, setConfirming] = useState(false);
  const [progress, setProgress] = useState<number | null>(null);
  const file = useRef<HTMLInputElement>(null);
  const { busy, error, fields, done, run, setError } = useAction();
  if (!m) return <State loading={loading} error={loadError} retry={reload} />;
  const v = { ...m, ...draft };
  const refresh = () => { setDraft({}); reload(); onChange(); };
  const save = async (body: Partial<MediaRecord>, message: string) => { if (await run(() => api(`/api/admin/media/${id}`, { method: "PATCH", body }), message)) refresh(); };
  const replace = async (f?: File) => {
    if (!f) return;
    const bad = rejectFile(f);
    if (bad) return setError(bad);
    setProgress(0);
    if (await run(() => uploadMedia(f, { folder: m.folder, replaceId: m.id }, setProgress), "Replaced everywhere it is used.")) refresh();
    setProgress(null);
  };
  const remove = async () => {
    if (await run(async () => {
      try { await api(`/api/admin/media/${id}`, { method: "DELETE" }); } catch (e) {
        const used = (e as ApiError).details?.usedIn as string[] | undefined;
        throw used ? new Error(`${(e as Error).message} ${used.join("; ")}.`) : e;
      }
    })) onGone();
  };
  return (
    <div>
      {m.kind === "image" ? <div className="mb-4 flex gap-2"><button type="button" aria-pressed={tab === "details"} className={cx("abtn", tab === "details" && "abtn-main")} onClick={() => setTab("details")}>Details and focal point</button><button type="button" aria-pressed={tab === "crop"} className={cx("abtn", tab === "crop" && "abtn-main")} onClick={() => setTab("crop")}>Crop</button></div> : null}
      {tab === "crop" ? <Cropper key={m.version} media={m} onSaved={refresh} /> : (
        <div className="grid gap-6 md:grid-cols-2">
          <div>
            {m.kind === "video" ? <video controls muted playsInline preload="metadata" className="w-full" src={`/api/admin/media/${m.id}/file?v=${m.version}`} poster={m.posterId ? `/api/admin/media/${m.posterId}/file?w=640` : undefined} /> : (
              <div className="relative cursor-crosshair" onClick={(e) => { const r = e.currentTarget.getBoundingClientRect(); setDraft((d) => ({ ...d, focalX: Math.round(((e.clientX - r.left) / r.width) * 100), focalY: Math.round(((e.clientY - r.top) / r.height) * 100) })); }}>
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img src={thumb(m, 1080)} alt={m.alt || m.title} className="w-full" />
                <span aria-hidden className="pointer-events-none absolute size-7 -translate-x-1/2 -translate-y-1/2 rounded-full border-2 border-ivory bg-forest/70" style={{ left: `${v.focalX}%`, top: `${v.focalY}%` }} />
              </div>)}
            {m.kind === "image" ? <div className="mt-3 grid grid-cols-2 gap-3"><Label text="Focal point, across %"><input type="number" min={0} max={100} className="field" value={v.focalX} onChange={(e) => setDraft({ ...draft, focalX: Number(e.target.value) })} /></Label><Label text="Focal point, down %"><input type="number" min={0} max={100} className="field" value={v.focalY} onChange={(e) => setDraft({ ...draft, focalY: Number(e.target.value) })} /></Label></div> : null}
            <p className="mt-3 text-[0.88rem] text-charcoal/75">{m.width} by {m.height}. {(m.size / 1048576).toFixed(1)} MB original. {m.variants.length ? `WebP widths: ${m.variants.map((x) => x.width).join(", ")}.` : ""}</p>
          </div>
          <form className="space-y-4" onSubmit={(e) => { e.preventDefault(); void save({ title: v.title, alt: v.alt, folder: v.folder, focalX: v.focalX, focalY: v.focalY, ...(m.kind === "video" ? { posterId: v.posterId || null } : {}) }, "Saved."); }}>
            <p><Tag tone={m.status}>{m.status === "published" ? "Live" : "Private"}</Tag></p>
            <Label text="Title" error={fields.title}><input className="field" required value={v.title} onChange={(e) => setDraft({ ...draft, title: e.target.value })} /></Label>
            <Label text="Alt text" help="Say what the photo shows. Needed before it goes live." error={fields.alt}><textarea className="field" rows={2} value={v.alt} onChange={(e) => setDraft({ ...draft, alt: e.target.value })} /></Label>
            <Label text="Folder"><select className="field" value={v.folder} onChange={(e) => setDraft({ ...draft, folder: e.target.value })}>{folders.map((f) => <option key={f}>{f}</option>)}</select></Label>
            {m.kind === "video" ? <Label text="Poster photo"><select className="field" value={v.posterId ?? ""} onChange={(e) => setDraft({ ...draft, posterId: e.target.value })}><option value="">None</option>{all.filter((x) => x.kind === "image").map((x) => <option key={x.id} value={x.id}>{x.title}</option>)}</select></Label> : null}
            <p className="text-[0.9rem]">{data.usedIn.length ? `Used in: ${data.usedIn.join("; ")}.` : "Not used anywhere yet."}</p>
            {progress !== null ? <progress className="w-full accent-forest" max={1} value={progress} aria-label="Replacement upload" /> : null}
            <Notice error={error} done={done} />
            <div className="flex flex-wrap gap-2">
              <button className="abtn abtn-main" disabled={busy}>Save</button>
              <button type="button" className="abtn" disabled={busy} onClick={() => file.current?.click()}>Replace file</button>
              <input ref={file} type="file" accept={m.kind === "video" ? "video/mp4,video/webm" : "image/jpeg,image/png,image/webp,image/avif"} className="sr-only" tabIndex={-1} aria-label="Choose a replacement file" onChange={(e) => { void replace(e.target.files?.[0]); e.target.value = ""; }} />
              {m.status === "published" && !data.usedIn.length ? <button type="button" className="abtn" disabled={busy} onClick={() => void save({ status: "draft" }, "This file is private again.")}>Make private</button> : null}
              {confirming ? <><button type="button" className="abtn abtn-danger" disabled={busy} onClick={() => void remove()}>Yes, delete for good</button><button type="button" className="abtn" onClick={() => setConfirming(false)}>Keep it</button></> : <button type="button" className="abtn abtn-danger" disabled={busy} onClick={() => setConfirming(true)}>Delete</button>}
            </div>
          </form>
        </div>)}
    </div>
  );
}

// --------------------------------------------------------------------- library

const allFolders = (items: MediaRecord[], rooms: string[]) => [...new Set([...MEDIA_FOLDERS, ...rooms, ...items.map((m) => m.folder)])];

export function MediaLibrary({ roomFolders }: { roomFolders: string[] }) {
  const { data, error, loading, reload } = useApi<{ items: MediaRecord[] }>("/api/admin/media");
  const [folder, setFolder] = useState("");
  const [q, setQ] = useState("");
  const [open, setOpen] = useState("");
  const [drag, setDrag] = useState("");
  const { error: orderError, run } = useAction();
  const items = data?.items ?? [];
  const folders = allFolders(items, roomFolders);
  const shown = items.filter((m) => (!folder || m.folder === folder) && (!q || `${m.title} ${m.alt}`.toLowerCase().includes(q.toLowerCase())));
  const move = async (id: string, before: string) => {
    if (id === before) return;
    const ids = items.map((m) => m.id).filter((x) => x !== id);
    const target = ids.indexOf(before) + (items.findIndex((m) => m.id === id) < items.findIndex((m) => m.id === before) ? 1 : 0);
    ids.splice(target, 0, id);
    if (await run(() => api("/api/admin/media", { method: "PATCH", body: { order: ids.slice(0, 500) } }))) reload();
  };
  return (
    <Page title="Media library">
      <Uploader folder={folder || "gallery"} onUploaded={reload} />
      <div className="mb-5 flex flex-wrap gap-4"><Label text="Folder" className="w-64"><select className="field" value={folder} onChange={(e) => setFolder(e.target.value)}><option value="">All folders</option>{folders.map((f) => <option key={f}>{f}</option>)}</select></Label><Label text="Search" className="w-64"><input type="search" className="field" value={q} onChange={(e) => setQ(e.target.value)} /></Label></div>
      <Notice error={orderError} />
      <State loading={loading && !data} error={error} retry={reload} empty={data && !shown.length ? (items.length ? "Nothing matches." : "No photos yet. Drop the first ones above.") : false} />
      <ul className="grid grid-cols-2 gap-4 sm:grid-cols-3 xl:grid-cols-5">{shown.map((m, i) => (
        <li key={m.id} draggable onDragStart={() => setDrag(m.id)} onDragOver={(e) => e.preventDefault()} onDrop={() => { if (drag) void move(drag, m.id); setDrag(""); }} className={cx("bg-white", drag === m.id && "opacity-50")}>
          <button type="button" className="block w-full text-left" onClick={() => setOpen(m.id)}><span className="block aspect-[4/3] overflow-hidden"><Thumb media={m} all={items} /></span><span className="block truncate px-3 pt-2">{m.title}</span></button>
          <div className="flex items-center justify-between gap-1 px-3 pb-2"><Tag tone={m.status}>{m.status === "published" ? "Live" : "Private"}</Tag><span><button type="button" aria-label={`Move ${m.title} earlier`} disabled={!i} className="px-2 py-1 disabled:opacity-30" onClick={() => void move(m.id, shown[i - 1]!.id)}>←</button><button type="button" aria-label={`Move ${m.title} later`} disabled={i === shown.length - 1} className="px-2 py-1 disabled:opacity-30" onClick={() => void move(m.id, shown[i + 1]!.id)}>→</button></span></div>
          {!m.alt && m.kind === "image" ? <p className="px-3 pb-2 text-[0.85rem] text-[#8f2c1e]">Needs alt text</p> : null}
        </li>))}</ul>
      {open ? <Modal wide title={items.find((m) => m.id === open)?.title ?? "File"} onClose={() => setOpen("")}><MediaEditor key={open} id={open} all={items} folders={folders} onChange={reload} onGone={() => { setOpen(""); reload(); }} /></Modal> : null}
    </Page>
  );
}

/** Choose from the library, or upload straight into it. */
export function MediaPicker({ kind, multiple, folder, onPick, onClose }: { kind: "image" | "video"; multiple?: boolean; folder: string; onPick: (items: MediaRecord[]) => void; onClose: () => void }) {
  const { data, error, loading, reload } = useApi<{ items: MediaRecord[] }>("/api/admin/media");
  const [picked, setPicked] = useState<string[]>([]);
  const items = data?.items.filter((m) => m.kind === kind) ?? [];
  const choose = (m: MediaRecord) => (multiple ? setPicked((v) => (v.includes(m.id) ? v.filter((x) => x !== m.id) : [...v, m.id])) : onPick([m]));
  return (
    <Modal wide title={kind === "video" ? "Choose a video" : multiple ? "Choose photos" : "Choose a photo"} onClose={onClose}>
      <Uploader folder={folder} onUploaded={(m) => { reload(); if (multiple && m.kind === kind) setPicked((v) => [...v, m.id]); }} />
      <State loading={loading && !data} error={error} retry={reload} empty={data && !items.length ? "Nothing here yet. Upload one above." : false} />
      <ul className="grid grid-cols-3 gap-3 sm:grid-cols-5">{items.map((m) => <li key={m.id}><button type="button" aria-pressed={multiple ? picked.includes(m.id) : undefined} className={cx("block w-full bg-white text-left", picked.includes(m.id) && "outline-3 outline-forest")} onClick={() => choose(m)}><span className="block aspect-[4/3] overflow-hidden"><Thumb media={m} all={data?.items} /></span><span className="block truncate p-2 text-[0.88rem]">{m.title}</span></button></li>)}</ul>
      {multiple ? <button type="button" className="abtn abtn-main mt-5" disabled={!picked.length} onClick={() => onPick(picked.map((id) => items.find((m) => m.id === id)!).filter(Boolean))}>Add {picked.length || ""}</button> : null}
    </Modal>
  );
}
