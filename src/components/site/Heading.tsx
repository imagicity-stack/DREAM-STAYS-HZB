import type { JSX } from "react";

function inline(text: string) {
  return text.split(/(\*[^*]+\*)/).map((part, i) => (part.startsWith("*") && part.endsWith("*") && part.length > 2 ? <em key={i}>{part.slice(1, -1)}</em> : part));
}

/** Editors break lines with Enter and mark italics with *stars*. */
export function Heading({ text, as: Tag = "h2", className, hero }: { text: string; as?: "h1" | "h2" | "h3"; className?: string; hero?: boolean }) {
  const lines = text.split("\n").filter(Boolean);
  const T = Tag as keyof JSX.IntrinsicElements;
  return (
    <T className={className} {...(hero ? {} : { "data-reveal-lines": "" })}>
      {lines.map((line, i) => (
        <span key={i} className={hero ? "line hero-line" : "line"} style={{ "--i": i } as React.CSSProperties}>
          <span>{inline(line)}{i < lines.length - 1 ? " " : ""}</span>
        </span>
      ))}
    </T>
  );
}
