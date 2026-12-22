import { Guides } from "./Guides";

/** Runs before paint: turns motion on, and marks a first visit once per browser. */
export const BOOT = `(function(){var d=document.documentElement;try{if(matchMedia("(prefers-reduced-motion: reduce)").matches)return;d.classList.add("motion");if(location.pathname==="/"&&!localStorage.getItem("ds-arrived")){d.classList.add("first-visit");localStorage.setItem("ds-arrived","1");setTimeout(function(){d.classList.remove("first-visit")},2400)}}catch(e){}})()`;

export function Intro() {
  return (
    <div className="intro" aria-hidden="true">
      <div className="curtain">
        <Guides x={[26, 74]} y={[30, 70]} draw={false} />
        <div className="absolute inset-0 grid place-content-center text-center text-forest">
          <p className="title word">
            <span className="line"><span style={{ "--i": 0 } as React.CSSProperties}>Dream</span></span>
            <span className="line"><span style={{ "--i": 1 } as React.CSSProperties}><em>Stays</em></span></span>
          </p>
          <div className="bar mx-auto mt-6 h-px w-32 bg-earth" />
        </div>
      </div>
    </div>
  );
}
