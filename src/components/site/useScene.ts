"use client";
import { useEffect, type RefObject } from "react";

type Gsap = typeof import("gsap").gsap;
type Trigger = typeof import("gsap/ScrollTrigger").ScrollTrigger;

/** Loads GSAP only for a scene that matches `query`, and reverts it on resize or unmount. */
export function useScene(ref: RefObject<HTMLElement | null>, query: string, build: (g: Gsap, st: Trigger, root: HTMLElement) => void | (() => void), deps: unknown[] = []) {
  useEffect(() => {
    const root = ref.current;
    if (!root || !document.documentElement.classList.contains("motion")) return;
    let cancelled = false;
    let revert = () => {};
    const mq = matchMedia(query);
    const load = () => { if (!mq.matches) return; mq.removeEventListener("change", load); void Promise.all([import("gsap"), import("gsap/ScrollTrigger")]).then(([{ gsap }, { ScrollTrigger }]) => {
      if (cancelled) return;
      gsap.registerPlugin(ScrollTrigger);
      const mm = gsap.matchMedia(root);
      mm.add(query, () => build(gsap, ScrollTrigger, root));
      revert = () => mm.revert();
    }); };
    mq.addEventListener("change", load);
    load();
    return () => { cancelled = true; mq.removeEventListener("change", load); revert(); };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, deps);
}
