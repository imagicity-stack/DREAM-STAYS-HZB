import { api } from "@/lib/api";
import { clientConfigured } from "@/lib/firebase-client";

export async function signOutStaff() {
  try {
    await api("/api/auth/session", { method: "DELETE" });
    if (clientConfigured) await (await import("@/lib/firebase-staff")).clientAuth().signOut();
  } finally {
    location.assign("/admin/login");
  }
}
