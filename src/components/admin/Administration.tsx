"use client";
import { EmailAuthProvider, reauthenticateWithCredential, updatePassword } from "firebase/auth";
import Link from "next/link";
import { useState } from "react";
import { api } from "@/lib/api";
import { formatDateTime } from "@/lib/dates";
import { clientAuth } from "@/lib/firebase-staff";
import { ROLE_LABELS, ROLES, type Role } from "@/lib/permissions";
import type { StaffSession } from "@/lib/types";
import { actionText } from "./Dashboard";
import { useLive } from "./live";
import { signOutStaff } from "./sign-out";
import { Label, Notice, Page, State, Table, Tag, useAction, useApi } from "./ui";

interface User { uid: string; name: string; email: string; role: Role; active: boolean; lastLoginAt: string }
export function Users({ me }: { me: string }) {
  const { data, error, loading, reload } = useApi<{ items: User[] }>("/api/admin/users");
  const [f, setF] = useState({ name: "", email: "", role: "receptionist" });
  const [link, setLink] = useState("");
  const add = useAction();
  const edit = useAction();
  const change = async (uid: string, body: object) => { if (await edit.run(() => api("/api/admin/users", { method: "PATCH", body: { uid, ...body } }), "Saved. Their open sessions have ended.")) reload(); };
  return (
    <Page title="Users" intro="Only people on this list can sign in.">
      <State loading={loading && !data} error={error} retry={reload} />
      <Notice error={edit.error} done={edit.done} />
      {data ? <Table label="Users" head={["Name", "Email", "Role", "Last sign in", "Access"]}>{data.items.map((u) => <tr key={u.uid}><td>{u.name}{u.uid === me ? " (you)" : ""}</td><td>{u.email}</td><td>{u.uid === me ? ROLE_LABELS[u.role] : <select aria-label={`Role for ${u.name}`} className="field" value={u.role} disabled={edit.busy} onChange={(e) => void change(u.uid, { role: e.target.value })}>{ROLES.map((r) => <option key={r} value={r}>{ROLE_LABELS[r]}</option>)}</select>}</td><td>{formatDateTime(u.lastLoginAt) || "Never"}</td><td className="whitespace-nowrap"><Tag tone={u.active ? "published" : "cancelled"}>{u.active ? "Active" : "Turned off"}</Tag>{u.uid === me ? null : <button type="button" className="abtn ml-3" disabled={edit.busy} onClick={() => void change(u.uid, { active: !u.active })}>{u.active ? "Turn off" : "Turn on"}</button>}</td></tr>)}</Table> : null}
      <form className="mt-8 grid max-w-3xl gap-4 bg-white p-6 sm:grid-cols-3" onSubmit={(e) => { e.preventDefault(); setLink(""); void add.run(async () => { const made = await api<{ setupLink: string }>("/api/admin/users", { body: f }); setLink(made.setupLink); setF({ name: "", email: "", role: "receptionist" }); reload(); }, "Added."); }}>
        <h2 className="font-serif text-[1.6rem] text-forest sm:col-span-3">Add someone</h2>
        <Label text="Name" error={add.fields.name}><input className="field" required value={f.name} onChange={(e) => setF({ ...f, name: e.target.value })} /></Label>
        <Label text="Email" error={add.fields.email}><input className="field" type="email" required value={f.email} onChange={(e) => setF({ ...f, email: e.target.value })} /></Label>
        <Label text="Role"><select className="field" value={f.role} onChange={(e) => setF({ ...f, role: e.target.value })}>{ROLES.map((r) => <option key={r} value={r}>{ROLE_LABELS[r]}</option>)}</select></Label>
        <div className="sm:col-span-3"><Notice error={add.error} done={add.done} /><button className="abtn abtn-main" disabled={add.busy}>Add person</button></div>
        {link ? <Label text="Password setup link" help="Send this to the person privately. It works once and expires. They can also sign in with Google using the same email." className="sm:col-span-3"><input className="field" readOnly value={link} onFocus={(e) => e.target.select()} /></Label> : null}
      </form>
    </Page>
  );
}

interface Entry { id: string; actorName: string; action: string; target: string; detail: string; at: string }
export function ActivityLog() {
  const [before, setBefore] = useState<string[]>([]);
  const at = before.at(-1);
  const { data, error, loading, reload } = useApi<{ items: Entry[]; more: boolean }>(`/api/admin/activity${at ? `?before=${encodeURIComponent(at)}` : ""}`);
  return (
    <Page title="Activity log" intro="Who changed what. Guest details, passwords and tokens are never recorded here.">
      <State loading={loading && !data} error={error} retry={reload} empty={data && !data.items.length ? "Nothing recorded yet." : false} />
      {data?.items.length ? <Table label="Activity" head={["When", "Who", "What", "Record", "Detail"]}>{data.items.map((a) => <tr key={a.id}><td className="whitespace-nowrap">{formatDateTime(a.at)}</td><td>{a.actorName}</td><td>{actionText(a.action)}</td><td className="break-all">{a.target}</td><td>{a.detail}</td></tr>)}</Table> : null}
      <div className="mt-4 flex gap-2">{before.length ? <button type="button" className="abtn" onClick={() => setBefore((v) => v.slice(0, -1))}>Newer</button> : null}{data?.more ? <button type="button" className="abtn" onClick={() => setBefore((v) => [...v, data.items.at(-1)!.at])}>Older</button> : null}</div>
    </Page>
  );
}

interface Alert { id: string; title: string; link: string; createdAt: string; read: boolean }
export function Alerts() {
  const { data, error, loading, reload } = useApi<{ items: Alert[] }>("/api/admin/notifications", useLive());
  const { busy, error: actionError, run } = useAction();
  const unread = data?.items.filter((n) => !n.read).map((n) => n.id) ?? [];
  const mark = async (ids: string[]) => { if (await run(() => api("/api/admin/notifications", { method: "PATCH", body: { ids } }))) reload(); };
  return (
    <Page title="Alerts" actions={unread.length ? <button type="button" className="abtn" disabled={busy} onClick={() => void mark(unread)}>Mark all as read</button> : null}>
      <Notice error={actionError} />
      <State loading={loading && !data} error={error} retry={reload} empty={data && !data.items.length ? "No alerts yet." : false} />
      {data?.items.length ? <ul className="bg-white">{data.items.map((n) => <li key={n.id} className="border-b border-[#ebe5d9] last:border-0"><Link href={n.link} onClick={() => { if (!n.read) void mark([n.id]); }} className="flex flex-wrap justify-between gap-3 p-4 hover:bg-sage-pale"><span className={n.read ? "" : "font-medium"}>{n.title}{n.read ? "" : " (unread)"}</span><span className="text-charcoal/75">{formatDateTime(n.createdAt)}</span></Link></li>)}</ul> : null}
    </Page>
  );
}

export function Account({ staff }: { staff: StaffSession }) {
  const [f, setF] = useState({ now: "", next: "" });
  const { busy, error, done, run } = useAction();
  const save = () => run(async () => {
    const user = clientAuth().currentUser;
    if (!user?.email) throw new Error("Sign out, sign in again and then change your password.");
    if (!user.providerData.some((p) => p.providerId === "password")) throw new Error("You sign in with Google, so there is no password to change here.");
    try {
      await reauthenticateWithCredential(user, EmailAuthProvider.credential(user.email, f.now));
      await updatePassword(user, f.next);
    } catch (e) {
      const code = (e as { code?: string }).code ?? "";
      throw new Error(code.includes("credential") || code.includes("wrong-password") ? "The current password is not right." : code.includes("weak") || code.includes("password-does-not-meet") ? "Choose a stronger password." : "We could not change the password. Please try again.");
    }
    // Firebase ends every session after a password change, so sign in again cleanly.
    setTimeout(() => void signOutStaff(), 1500);
  }, "Password changed. Taking you to sign in.");
  return (
    <Page title="My account">
      <dl className="mb-6 max-w-md bg-white p-6"><dt className="text-charcoal/75">Name</dt><dd className="mb-3">{staff.name}</dd><dt className="text-charcoal/75">Email</dt><dd className="mb-3">{staff.email}</dd><dt className="text-charcoal/75">Role</dt><dd>{ROLE_LABELS[staff.role]}</dd></dl>
      <form className="max-w-md space-y-4 bg-white p-6" onSubmit={(e) => { e.preventDefault(); void save(); }}>
        <h2 className="font-serif text-[1.6rem] text-forest">Change password</h2>
        <Label text="Current password"><input className="field" type="password" required autoComplete="current-password" value={f.now} onChange={(e) => setF({ ...f, now: e.target.value })} /></Label>
        <Label text="New password" help="At least 12 characters"><input className="field" type="password" required minLength={12} autoComplete="new-password" value={f.next} onChange={(e) => setF({ ...f, next: e.target.value })} /></Label>
        <Notice error={error} done={done} /><button className="abtn abtn-main" disabled={busy}>Change password</button>
      </form>
      <button type="button" className="abtn mt-6" onClick={() => void signOutStaff()}>Sign out</button>
    </Page>
  );
}
