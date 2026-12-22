import { redirect } from "next/navigation";
import { LoginForm } from "@/components/admin/LoginForm";
import { firebaseConfigured } from "@/server/env";
import { getStaff } from "@/server/session";

export const metadata = { title: "Sign in" };
export default async function LoginPage() {
  const ready = firebaseConfigured();
  if (ready && (await getStaff().catch(() => null))) redirect("/admin");
  return (
    <main className="admin grid min-h-svh bg-ivory lg:grid-cols-[5fr_7fr]">
      <div className="relative hidden overflow-hidden bg-forest text-ivory lg:block"><div className="slot tone-forest" /><p className="title absolute bottom-14 left-14">Dream<br /><em>Stays</em></p></div>
      <div className="grid place-content-center px-5 py-14"><div className="w-[min(24rem,88vw)]"><h1 className="font-serif text-[2.6rem] leading-tight text-forest">Staff sign in</h1><LoginForm ready={ready} /></div></div>
    </main>
  );
}
