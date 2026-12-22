import { cx } from "@/lib/format";

/** The dashed grid from the reference. `x` and `y` are percentages of the parent. */
export function Guides({ x, y, className, draw = true, nodes = true }: { x: number[]; y: number[]; className?: string; draw?: boolean; nodes?: boolean }) {
  return (
    <div className={cx("guides", className)} aria-hidden="true" {...(draw ? { "data-draw": "" } : {})}>
      {x.map((v, i) => <i key={`v${i}`} className="v" style={{ transform: `translateX(${v}%)` }} />)}
      {y.map((v, i) => <i key={`h${i}`} className="h" style={{ transform: `translateY(${v}%)` }} />)}
      {nodes ? x.flatMap((a, i) => y.map((b, j) => <i key={`n${i}${j}`} className="n" style={{ transform: `translate(${a}%, ${b}%)` }} />)) : null}
    </div>
  );
}
