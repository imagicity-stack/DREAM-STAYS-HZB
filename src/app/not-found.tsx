import Link from "next/link";

export const metadata = { title: "Page not found | Dream Stays", robots: { index: false } };
export default function NotFound() {
  return <main className="gutter grid min-h-svh place-content-center gap-8 text-center"><h1 className="title text-forest">This page has <em>checked out.</em></h1><p className="lead">The link may be old, or the page may have moved.</p><p><Link href="/" className="btn btn-solid">Go to the homepage</Link></p></main>;
}
