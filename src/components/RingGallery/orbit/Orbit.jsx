// Purpose: HUD header for the Services 3D orbit (light sweep/track animation removed for 120fps smoothness).
import { useRef } from "react";
import "./orbit.css";

const HEADER = {
  eyebrow: "360° AI-powered services",
  title: "One orbit.",
  titleMuted: "Ten AI-driven capabilities.",
  sub: "The system behind the results: analytics, AI SEO, paid media and conversion design feed each other in real time, all the way around your brand.",
};

const clamp01 = (v) => Math.min(1, Math.max(0, v));
const easeOut = (t) => 1 - Math.pow(1 - t, 3);

export function useOrbitRefs() {
  return {
    hud: useRef(null),
    header: useRef(null),
    lines: useRef([]),
    state: useRef({ card: 0, lastHudO: "", lastCover: false, lastLines: ["", "", ""] }),
  };
}

export function OrbitScene() {
  return null;
}

export function OrbitHud({ refs }) {
  const line = (i, className, children) => (
    <span className="rg-hl-mask">
      <span ref={(el) => (refs.lines.current[i] = el)} className={`rg-hl-line ${className}`}>
        {children}
      </span>
    </span>
  );
  return (
    <div ref={refs.hud} className="rg-hud" aria-hidden="true">
      <div className="rg-hud-left">
        <div ref={refs.header} className="rg-hud-title">
          {line(0, "rg-hud-eyebrow", <>{HEADER.eyebrow}</>)}
          {line(1, "rg-hud-h", (
            <>
              {HEADER.title} <em>{HEADER.titleMuted}</em>
            </>
          ))}
          {line(2, "rg-hud-sub", HEADER.sub)}
        </div>
      </div>
    </div>
  );
}

/** Bottom of the header lines, in px from the frame's top (measured only on resize, never per frame). */
export function orbitHeaderBottom(refs) {
  const h = refs.header.current;
  if (!h) return 0;
  let top = h.offsetTop;
  for (let p = h.offsetParent; p && !p.classList.contains("rg-hud"); p = p.offsetParent) top += p.offsetTop;
  return top + h.offsetHeight;
}

/** Lightweight per-frame HUD update (only writes DOM when values actually change). */
export function updateOrbit(refs, f) {
  const st = refs.state.current;
  const hud = refs.hud.current;
  if (!hud) return;

  const hudO = 1 - clamp01(f.cover / 0.5);
  const hudOStr = hudO.toFixed(3);
  if (st.lastHudO !== hudOStr) {
    st.lastHudO = hudOStr;
    hud.style.visibility = hudO > 0.01 ? "visible" : "hidden";
    hud.style.opacity = hudOStr;
  }

  for (let i = 0; i < 3; i++) {
    const el = refs.lines.current[i];
    if (!el) continue;
    const tin = f.reduced ? 1 : easeOut(clamp01((f.formation - 0.22 - i * 0.09) / 0.34));
    const tout = f.reduced ? 0 : easeOut(clamp01((f.expansion - 0.2 - i * 0.05) / 0.3));
    const yStr = ((1 - tin) * 108 - tout * 108).toFixed(2);
    if (st.lastLines[i] !== yStr) {
      st.lastLines[i] = yStr;
      el.style.transform = `translate3d(0,${yStr}%,0)`;
    }
  }

  const conv = f.cover > 0.12;
  if (st.lastCover !== conv) {
    st.lastCover = conv;
    f.stage.classList.toggle("rg-converge", conv);
  }
}
