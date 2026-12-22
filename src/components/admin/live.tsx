"use client";
import { onAuthStateChanged } from "firebase/auth";
import { useEffect, useState } from "react";
import { clientConfigured } from "@/lib/firebase-client";

/**
 * Counts up when bookings, enquiries or payments change. Firestore pushes a
 * timestamp to signed-in staff, and a 45 second poll covers a lost connection.
 */
export function useLive(): number {
  const [tick, setTick] = useState(0);
  useEffect(() => {
    const bump = () => { if (!document.hidden) setTick((n) => n + 1); };
    const poll = setInterval(bump, 45_000);
    let stopAuth = () => {};
    let stopDoc = () => {};
    let gone = false;
    if (clientConfigured)
      (async () => {
        const [{ clientAuth, clientDb }, { doc, onSnapshot }] = await Promise.all([import("@/lib/firebase-staff"), import("firebase/firestore")]);
        if (gone) return;
        stopAuth = onAuthStateChanged(clientAuth(), (user) => {
          stopDoc();
          if (!user) return;
          let first = true;
          stopDoc = onSnapshot(doc(clientDb(), "signals/operations"), () => { if (first) first = false; else bump(); }, () => {});
        });
      })();
    return () => { gone = true; clearInterval(poll); stopAuth(); stopDoc(); };
  }, []);
  return tick;
}
