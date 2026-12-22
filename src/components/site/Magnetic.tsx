"use client";
import Link from "next/link";
import type { ComponentProps } from "react";

/** Leans up to 6px towards a mouse. Touch and reduced motion get a plain link. */
export function MagneticLink(props: ComponentProps<typeof Link>) {
  return (
    <Link
      {...props}
      onPointerMove={(e) => {
        if (e.pointerType !== "mouse" || !document.documentElement.classList.contains("motion")) return;
        const r = e.currentTarget.getBoundingClientRect();
        const x = ((e.clientX - r.left) / r.width - 0.5) * 12;
        const y = ((e.clientY - r.top) / r.height - 0.5) * 10;
        e.currentTarget.style.translate = `${x}px ${y}px`;
      }}
      onPointerLeave={(e) => { e.currentTarget.style.translate = ""; }}
      style={{ ...props.style, transitionProperty: "translate, background-color, color, border-color", transitionDuration: "0.45s", transitionTimingFunction: "var(--ease-arrive)" }}
    />
  );
}
