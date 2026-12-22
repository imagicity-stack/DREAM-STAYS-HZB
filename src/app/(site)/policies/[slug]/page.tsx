import { notFound } from "next/navigation";
import { POLICY_IDS } from "@/content/collections";
import { pageMetadata } from "@/server/seo";
import { getSite } from "@/server/site";

type Props = { params: Promise<{ slug: string }> };
export const generateStaticParams = () => POLICY_IDS.map((slug) => ({ slug }));

export async function generateMetadata({ params }: Props) {
  const { slug } = await params;
  const policy = (await getSite()).policies[slug];
  if (!policy) return { title: "Page not found | Dream Stays" };
  return pageMetadata("home", `/policies/${slug}`, { title: `${policy.title} | Dream Stays Hazaribagh`, description: `${policy.title} for guests of Dream Stays, Hazaribagh.`, noindex: !policy.ownerApproved });
}

export default async function PolicyPage({ params }: Props) {
  const { slug } = await params;
  const policy = (await getSite()).policies[slug];
  if (!policy) notFound();
  return (
    <article className="gutter max-w-5xl pb-28 pt-[calc(var(--header)+5rem)]">
      <h1 className="title text-forest">{policy.title}</h1>
      {policy.ownerApproved ? null : <p className="mt-8 bg-sage-pale p-5">This page is a draft and is waiting for the owner&apos;s review.</p>}
      <div className="mt-10 max-w-2xl space-y-5">
        {policy.body.split(/\n{2,}/).map((b, i) => (b.startsWith("## ") ? <h2 key={i} className="heading pt-6 text-forest">{b.slice(3)}</h2> : <p key={i} className="whitespace-pre-line">{b}</p>))}
      </div>
    </article>
  );
}
