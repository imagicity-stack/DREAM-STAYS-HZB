"use client";
import Image, { type ImageLoaderProps } from "next/image";
import { useEffect, useRef } from "react";
import { MEDIA_SLOTS, type SlotName } from "@/content/media-config";
import type { ResolvedMedia } from "@/lib/types";
import { cx } from "@/lib/format";

export type Tone = "forest" | "sage" | "sand" | "clay" | "dusk";
const VIEWS = ["30% 55%", "74% 34%", "52% 88%", "12% 20%", "60% 50%"];

interface Props {
  slot: SlotName;
  media?: ResolvedMedia | null;
  tone?: Tone;
  /** Moves the placeholder pattern, so neighbouring empty frames differ. */
  view?: number;
  label?: string | false;
  priority?: boolean;
  className?: string;
  /** Fill the parent instead of reserving the slot's own ratio. */
  fill?: boolean;
  sizes?: string;
  decorative?: boolean;
}

/** One media slot: a published record, then a file in /public, then a quiet texture. */
export function Frame({ slot, media, tone = "sage", view = 0, label, priority, className, fill, sizes, decorative }: Props) {
  const config = MEDIA_SLOTS[slot];
  const srcs = media?.srcs ?? [];
  const biggest = srcs.at(-1);
  const loader = ({ width }: ImageLoaderProps) => (srcs.find((s) => s.w >= width) ?? biggest)!.url;
  const image = biggest ? (
    <Image
      loader={loader} src={biggest.url} alt={decorative ? "" : (media?.alt ?? "")} fill sizes={sizes ?? config.sizes} preload={priority}
      loading={priority ? undefined : "lazy"} className="object-cover" style={{ objectPosition: `${media!.focalX}% ${media!.focalY}%` }}
    />
  ) : config.fallback ? (
    <Image src={config.fallback} alt="" fill sizes={sizes ?? config.sizes} preload={priority} className="object-cover" style={{ objectPosition: `${config.focal[0]}% ${config.focal[1]}%` }} />
  ) : (
    <div className={cx("slot", `tone-${tone}`)} style={{ "--at": VIEWS[view % VIEWS.length], "--zoom": `${170 + (view % 3) * 45}%` } as React.CSSProperties}>
      {label ? <span className="absolute bottom-3 left-4 right-4 z-10 text-[0.82rem] leading-snug opacity-90">{label}</span> : null}
    </div>
  );
  return (
    <div className={cx("relative overflow-hidden", fill && "h-full w-full", className)} style={fill ? undefined : { aspectRatio: config.ratio }}>
      {image}
      {media?.kind === "video" && media.videoUrl ? <LazyVideo media={media} /> : null}
    </div>
  );
}

/** Loads near the viewport, stays muted and never plays for reduced motion. The poster stays if it fails. */
export function LazyVideo({ media, paused = false }: { media: ResolvedMedia; paused?: boolean }) {
  const ref = useRef<HTMLVideoElement>(null);
  useEffect(() => {
    const video = ref.current;
    if (!video || matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    const io = new IntersectionObserver(([entry]) => {
      if (entry?.isIntersecting && !paused) {
        if (!video.src) video.src = media.videoUrl!;
        video.play().catch(() => {});
      } else video.pause();
    }, { rootMargin: "200px" });
    io.observe(video);
    return () => io.disconnect();
  }, [media.videoUrl, paused]);
  return <video ref={ref} muted loop playsInline preload="none" poster={media.posterUrl} aria-label={media.alt || undefined} className="absolute inset-0 h-full w-full object-cover" style={{ objectPosition: `${media.focalX}% ${media.focalY}%` }} />;
}
