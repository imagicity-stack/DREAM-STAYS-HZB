"use client";
import { usePathname } from "next/navigation";
import { useEffect } from "react";

const TARGETS = "[data-reveal],[data-reveal-clip],[data-reveal-lines],[data-draw],[data-icon]";

/**
 * Site-wide motion. IntersectionObserver owns entrances, GSAP owns anything
 * tied to scroll position, and Lenis smooths the wheel on desktop only.
 * Everything is torn down when the route changes.
 */
export function Motion() {
  const pathname = usePathname();

  useEffect(() => {
    if (!document.documentElement.classList.contains("motion")) return;
    const io = new IntersectionObserver((entries) => {
      for (const e of entries) {
        if (!e.isIntersecting) continue;
        const d = (e.target as HTMLElement).dataset;
        for (const key of ["reveal", "revealClip", "revealLines", "draw", "icon"]) if (key in d) d[key] = "in";
        io.unobserve(e.target);
      }
    }, { rootMargin: "0px 0px -9% 0px" });
    const watch = (root: ParentNode) => root.querySelectorAll(TARGETS).forEach((el) => io.observe(el));
    watch(document);
    const mo = new MutationObserver((list) => list.forEach((m) => m.addedNodes.forEach((n) => {
      if (!(n instanceof HTMLElement)) return;
      if (n.matches(TARGETS)) io.observe(n);
      watch(n);
    })));
    mo.observe(document.body, { childList: true, subtree: true });
    return () => { io.disconnect(); mo.disconnect(); };
  }, [pathname]);

  useEffect(() => {
    if (!document.documentElement.classList.contains("motion")) return;
    let cancelled = false;
    let stop = () => {};
    (async () => {
      const [{ gsap }, { ScrollTrigger }] = await Promise.all([import("gsap"), import("gsap/ScrollTrigger")]);
      if (cancelled) return;
      gsap.registerPlugin(ScrollTrigger);
      let lenis: import("lenis").default | undefined;
      let tick: ((time: number) => void) | undefined;
      if (matchMedia("(hover: hover) and (pointer: fine) and (min-width: 1024px)").matches) {
        const { default: Lenis } = await import("lenis");
        if (cancelled) return;
        lenis = new Lenis({ lerp: 0.12, anchors: { offset: -80 }, prevent: (node) => Boolean(node.closest("dialog,[data-lenis-prevent]")) });
        lenis.on("scroll", ScrollTrigger.update);
        tick = (time) => lenis!.raf(time * 1000);
        gsap.ticker.add(tick);
        gsap.ticker.lagSmoothing(0);
      }
      const ctx = gsap.context(() => {
        gsap.utils.toArray<HTMLElement>("[data-drift]").forEach((el) => {
          const amount = Number(el.dataset.drift);
          gsap.fromTo(el, { yPercent: amount }, { yPercent: -amount, ease: "none", scrollTrigger: { trigger: el.parentElement, start: "top bottom", end: "bottom top", scrub: true } });
        });
        gsap.to("[data-progress]", { scaleX: 1, ease: "none", scrollTrigger: { start: 0, end: "max", scrub: 0.3 } });
      });
      stop = () => {
        ctx.revert();
        if (tick) gsap.ticker.remove(tick);
        lenis?.destroy();
      };
    })();
    return () => { cancelled = true; stop(); };
  }, [pathname]);

  return <div data-progress aria-hidden="true" className="fixed inset-x-0 top-0 z-[60] h-[2px] origin-left scale-x-0 bg-gold" />;
}
