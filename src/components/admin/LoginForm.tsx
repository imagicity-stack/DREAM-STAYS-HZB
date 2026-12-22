"use client";
import { GoogleAuthProvider, sendPasswordResetEmail, signInWithEmailAndPassword, signInWithPopup, signOut, type UserCredential } from "firebase/auth";
import { useState } from "react";
import { api } from "@/lib/api";
import { clientConfigured } from "@/lib/firebase-client";
import { clientAuth } from "@/lib/firebase-staff";

const MESSAGES: Record<string, string> = {
  "auth/invalid-credential": "The email or password is not right.", "auth/wrong-password": "The email or password is not right.", "auth/user-not-found": "The email or password is not right.",
  "auth/invalid-email": "Enter a valid email address.", "auth/user-disabled": "This account has been turned off.", "auth/too-many-requests": "Too many attempts. Wait a few minutes or reset your password.",
  "auth/network-request-failed": "We could not connect. Check your internet and try again.", "auth/popup-blocked": "Your browser blocked the Google window. Allow pop-ups and try again.",
  "auth/admin-restricted-operation": "This account does not have staff access. Ask a Super Admin to add you.", "auth/operation-not-allowed": "This way of signing in is not turned on.",
};

export function LoginForm({ ready }: { ready: boolean }) {
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [info, setInfo] = useState("");
  if (!ready || !clientConfigured) return <p className="mt-6 bg-[#f6e3dc] p-4 text-[#6f2115]" role="alert">Firebase is not connected yet. Add the environment variables listed in FIREBASE_SETUP.md, then reload this page.</p>;

  const attempt = async (work: () => Promise<UserCredential>) => {
    setBusy(true); setError(""); setInfo("");
    try {
      const { user } = await work();
      try {
        await api("/api/auth/session", { body: { idToken: await user.getIdToken(true) } });
      } catch (e) { await signOut(clientAuth()); throw e; }
      location.assign("/admin");
    } catch (e) {
      const code = (e as { code?: string }).code ?? "";
      if (code !== "auth/popup-closed-by-user" && code !== "auth/cancelled-popup-request") setError(MESSAGES[code] ?? (code.startsWith("auth/") ? "We could not sign you in. Please try again." : (e as Error).message));
      setBusy(false);
    }
  };
  const reset = async () => {
    setError(""); setInfo("");
    if (!email) return setError("Enter your email first, then choose this again.");
    try {
      await sendPasswordResetEmail(clientAuth(), email);
    } catch (e) {
      const code = (e as { code?: string }).code ?? "";
      if (code !== "auth/user-not-found") return setError(MESSAGES[code] ?? "We could not send the email. Please try again.");
    }
    setInfo("If this address belongs to a staff account, a reset link is on its way.");
  };
  return (
    <form className="mt-7 space-y-5" onSubmit={(e) => { e.preventDefault(); void attempt(() => signInWithEmailAndPassword(clientAuth(), email, password)); }}>
      <div><label className="field-label" htmlFor="email">Email</label><input id="email" type="email" required autoComplete="username" className="field" value={email} onChange={(e) => setEmail(e.target.value)} /></div>
      <div><label className="field-label" htmlFor="password">Password</label><input id="password" type="password" required autoComplete="current-password" className="field" value={password} onChange={(e) => setPassword(e.target.value)} /></div>
      <div aria-live="polite">{error ? <p role="alert" className="bg-[#f6e3dc] p-3 text-[#6f2115]">{error}</p> : info ? <p className="bg-sage-pale p-3">{info}</p> : null}</div>
      <button className="abtn abtn-main w-full" disabled={busy}>{busy ? "Signing in" : "Sign In"}</button>
      <button type="button" className="abtn w-full" disabled={busy} onClick={() => void attempt(() => signInWithPopup(clientAuth(), new GoogleAuthProvider()))}>Sign in with Google</button>
      <button type="button" className="link" onClick={() => void reset()}>Forgot your password?</button>
      <p className="text-[0.9rem] text-charcoal/80">Only people added by a Super Admin can sign in.</p>
    </form>
  );
}
