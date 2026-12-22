"use client";
import { ArrowLeft, ArrowRight } from "lucide-react";
import { useRef } from "react";
import type { ResolvedMedia } from "@/lib/types";
import { Frame } from "./Frame";

export function RoomGallery({ images, name }: { images: ResolvedMedia[]; name: string }) {
  const track = useRef<HTMLUListElement>(null);
  const move = (by: number) => track.current?.scrollBy({ left: by * track.current.clientWidth * 0.7, behavior: document.documentElement.classList.contains("motion") ? "smooth" : "auto" });
  return (
    <div className="relative">
      <ul ref={track} tabIndex={0} aria-label={`Photos of ${name}`} className="flex snap-x snap-mandatory gap-2 overflow-x-auto [scrollbar-width:none]">
        {images.map((m, i) => <li key={m.id} className="h-[min(72svh,46rem)] shrink-0 snap-start" style={{ width: images.length === 1 ? "100%" : i % 3 === 1 ? "min(80vw, 34rem)" : "min(92vw, 62rem)" }}><Frame slot="room" media={m} fill priority={i === 0} sizes="(min-width: 1024px) 62rem, 92vw" /></li>)}
      </ul>
      {images.length > 1 ? <div className="absolute bottom-4 right-4 flex gap-2"><button type="button" className="btn btn-light !min-h-12 w-12 !px-0" aria-label="Previous photo" onClick={() => move(-1)}><ArrowLeft size={19} aria-hidden /></button><button type="button" className="btn btn-light !min-h-12 w-12 !px-0" aria-label="Next photo" onClick={() => move(1)}><ArrowRight size={19} aria-hidden /></button></div> : null}
    </div>
  );
}
