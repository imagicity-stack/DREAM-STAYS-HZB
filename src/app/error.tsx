"use client";
export default function ErrorPage({ reset }: { reset: () => void }) {
  return <main className="gutter grid min-h-svh place-content-center gap-8 text-center"><h1 className="title text-forest">We could not load this page</h1><p className="lead">Our system did not respond. Please try again in a moment.</p><p><button type="button" onClick={reset} className="btn btn-solid">Try Again</button></p></main>;
}
