"use client";
import { Pause, Play } from "lucide-react";
import { useState } from "react";

export function Marquee({ words }: { words: string[] }) {
  const [paused, setPaused] = useState(false);
  if (!words.length) return null;
  const run = [...words, ...words, ...words];
  return (
    <div className="marquee-wrap relative overflow-hidden border-0 py-6 text-forest" data-paused={paused}>
      <div className="rule absolute inset-x-0 top-0 text-earth" /><div className="rule absolute inset-x-0 bottom-0 text-earth" />
      <p className="sr-only">{words.join(", ")}</p>
      <div className="marquee" aria-hidden="true">
        {[0, 1].map((half) => <span key={half} className="flex shrink-0">{run.map((w, i) => <span key={i} className="heading flex items-center whitespace-nowrap">{w}<i className="mx-7 size-[7px] rounded-full bg-earth" /></span>)}</span>)}
      </div>
      <button type="button" onClick={() => setPaused(!paused)} aria-label={paused ? "Play the moving words" : "Pause the moving words"} className="absolute right-3 top-1/2 grid size-11 -translate-y-1/2 place-items-center bg-ivory motion-reduce:hidden">{paused ? <Play size={15} aria-hidden /> : <Pause size={15} aria-hidden />}</button>
    </div>
  );
}
