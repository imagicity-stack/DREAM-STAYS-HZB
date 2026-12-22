import Link from "next/link";

export const metadata = { title: "No access" };
export default function Page() {
  return <div className="max-w-lg bg-white p-8"><h1 className="font-serif text-[2.2rem] text-forest">Your role does not include this page</h1><p className="my-4">Ask a Super Admin if you need it for your work.</p><Link className="abtn abtn-main" href="/admin">Back to the dashboard</Link></div>;
}
