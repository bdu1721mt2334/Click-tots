// Purpose: A short "drawn line" cursor trail (matches the reference site). A thin, smooth, bright-blue stroke is laid
//   exactly under the pointer; it is thickest and most opaque at the pointer and thins / fades linearly toward the
//   tail. The tail is kept short on purpose: a point disappears after LIFE ms *or* once it is more than MAX_LEN px
//   (along the path) behind the pointer, whichever comes first – so fast flicks never leave a long streak. When the
//   mouse stops, the line shrinks into a tiny dot at the pointer and is gone.
//   Not drawn over elements marked data-no-trail (the navbar's glass tab bar).
//   Otherwise always visible: the canvas is portalled straight into <body> at the highest possible z-index (so no page,
//   modal, menu or button can cover it), listens in the capture phase (so nothing can swallow the mouse events) and
//   is never switched off by pointer-type / reduced-motion checks – touch screens simply never send mouse moves.
//   pointer-events: none, drawn only while there is something to show and asleep otherwise.
import { useEffect, useRef } from "react";
import { createPortal } from "react-dom";

const LIFE = 720; // ms before a point of the line has faded out completely
const MAX_LEN = 230; // px – the longest the visible tail can ever be (measured along the path)
const HEAD_W = 3.2; // line width at the pointer (px)
const TAIL_W = 0.6; // line width where it fades out (px)
const HEAD_ALPHA = 0.88;
const MIN_STEP = 1.5; // px – ignore moves smaller than this
const MAX_POINTS = 120;

export default function CursorTrail() {
  const ref = useRef(null);

  useEffect(() => {
    const canvas = ref.current;
    if (!canvas) return undefined;

    const ctx = canvas.getContext("2d");
    let dpr = 1;
    const resize = () => {
      dpr = Math.min(2, window.devicePixelRatio || 1);
      canvas.width = Math.round(window.innerWidth * dpr);
      canvas.height = Math.round(window.innerHeight * dpr);
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    };
    resize();

    let pts = []; // { x, y, t } oldest → newest (newest = pointer)
    let raf = 0;

    // One round of corner-cutting so coarse mouse samples still draw as a smooth curve.
    const smooth = (src) => {
      if (src.length < 3) return src;
      const out = [src[0]];
      for (let i = 0; i < src.length - 1; i++) {
        const a = src[i];
        const b = src[i + 1];
        out.push({ x: a.x * 0.75 + b.x * 0.25, y: a.y * 0.75 + b.y * 0.25, t: a.t * 0.75 + b.t * 0.25 });
        out.push({ x: a.x * 0.25 + b.x * 0.75, y: a.y * 0.25 + b.y * 0.75, t: a.t * 0.25 + b.t * 0.75 });
      }
      out.push(src[src.length - 1]);
      return out;
    };

    const draw = (now) => {
      raf = 0;
      ctx.clearRect(0, 0, window.innerWidth, window.innerHeight);

      // life of each point: min(age fade, distance-from-pointer fade); walk from the pointer backwards
      const n0 = pts.length;
      const life = new Array(n0);
      let dist = 0;
      for (let i = n0 - 1; i >= 0; i--) {
        if (i < n0 - 1) dist += Math.hypot(pts[i + 1].x - pts[i].x, pts[i + 1].y - pts[i].y);
        life[i] = Math.min(1 - (now - pts[i].t) / LIFE, 1 - dist / MAX_LEN);
      }
      let first = 0;
      while (first < n0 && life[first] <= 0) first++;
      pts = pts.slice(first);
      const lf = life.slice(first);
      if (pts.length < 1) return; // nothing left: sleep until the mouse moves again

      const dark = document.documentElement.getAttribute("data-site-theme") === "dark";
      const rgb = dark ? "100,176,255" : "56,160,255";

      // build the smoothed list together with each point's life (interpolated the same way as the positions)
      const withLife = pts.map((p, i) => ({ x: p.x, y: p.y, t: lf[i] }));
      const line = smooth(withLife);
      const n = line.length;

      if (n >= 2) {
        const L = new Array(n);
        const R = new Array(n);
        const K = new Array(n);
        for (let i = 0; i < n; i++) {
          const p = line[i];
          const prev = line[Math.max(0, i - 1)];
          const next = line[Math.min(n - 1, i + 1)];
          let dx = next.x - prev.x;
          let dy = next.y - prev.y;
          const len = Math.hypot(dx, dy) || 1;
          dx /= len;
          dy /= len;
          const k = Math.max(0, Math.min(1, p.t)); // 1 at the pointer → 0 at the tail
          K[i] = k;
          const half = (TAIL_W + (HEAD_W - TAIL_W) * Math.pow(k, 0.8)) / 2;
          L[i] = { x: p.x - dy * half, y: p.y + dx * half, hx: p.x - dy * half * 2.2, hy: p.y + dx * half * 2.2 };
          R[i] = { x: p.x + dy * half, y: p.y - dx * half, hx: p.x + dy * half * 2.2, hy: p.y - dx * half * 2.2 };
        }
        // quads that share edge vertices (no overlapping round caps, so the fade never beads);
        // first a faint wider pass for the soft edge, then the line itself
        for (let pass = 0; pass < 2; pass++) {
          for (let i = 0; i < n - 1; i++) {
            const k = (K[i] + K[i + 1]) / 2;
            if (k <= 0.01) continue;
            const ka = Math.pow(k, 0.6); // gentle fade so a long tail stays visible
            const a = pass === 0 ? 0.16 * ka : HEAD_ALPHA * ka;
            ctx.fillStyle = `rgba(${rgb},${a.toFixed(3)})`;
            ctx.beginPath();
            if (pass === 0) {
              ctx.moveTo(L[i].hx, L[i].hy);
              ctx.lineTo(L[i + 1].hx, L[i + 1].hy);
              ctx.lineTo(R[i + 1].hx, R[i + 1].hy);
              ctx.lineTo(R[i].hx, R[i].hy);
            } else {
              ctx.moveTo(L[i].x, L[i].y);
              ctx.lineTo(L[i + 1].x, L[i + 1].y);
              ctx.lineTo(R[i + 1].x, R[i + 1].y);
              ctx.lineTo(R[i].x, R[i].y);
            }
            ctx.closePath();
            ctx.fill();
          }
        }
      }

      // rounded tip at the pointer – this is the little dot that remains when the mouse stops
      const head = line[n - 1];
      const hk = Math.max(0, Math.min(1, head.t));
      if (hk > 0.02) {
        const r = (TAIL_W + (HEAD_W - TAIL_W) * Math.pow(hk, 0.8)) / 2;
        ctx.fillStyle = `rgba(${rgb},${(HEAD_ALPHA * hk).toFixed(3)})`;
        ctx.beginPath();
        ctx.arc(head.x, head.y, Math.max(0.7, r), 0, Math.PI * 2);
        ctx.fill();
      }
      raf = requestAnimationFrame(draw);
    };

    const addPoint = (x, y, t) => {
      const last = pts[pts.length - 1];
      if (last && Math.hypot(x - last.x, y - last.y) < MIN_STEP) return;
      pts.push({ x, y, t });
      if (pts.length > MAX_POINTS) pts.shift();
    };
    const onMove = (e) => {
      if (e.pointerType === "touch") return; // fingers don't draw; mouse, trackpad and pen do
      // no trail over the navbar's glass tab bar / its dropdown (marked data-no-trail): the line disappears there
      if (e.target?.closest?.("[data-no-trail]")) {
        if (pts.length) onLeave();
        return;
      }
      const now = performance.now();
      const batch = e.getCoalescedEvents ? e.getCoalescedEvents() : null;
      if (batch && batch.length > 1) batch.forEach((ev, i) => addPoint(ev.clientX, ev.clientY, now - (batch.length - 1 - i)));
      else addPoint(e.clientX, e.clientY, now);
      if (!raf) raf = requestAnimationFrame(draw);
    };
    const onLeave = () => {
      pts = [];
      if (!raf) raf = requestAnimationFrame(draw);
    };

    // capture phase on window: runs before any element can stop the event, on every page and over every layer
    const opts = { passive: true, capture: true };
    window.addEventListener("pointermove", onMove, opts);
    window.addEventListener("resize", resize, { passive: true });
    window.addEventListener("blur", onLeave);
    document.addEventListener("mouseleave", onLeave);
    const vv = window.visualViewport;
    if (vv) vv.addEventListener("resize", resize);
    return () => {
      window.removeEventListener("pointermove", onMove, opts);
      window.removeEventListener("resize", resize);
      window.removeEventListener("blur", onLeave);
      document.removeEventListener("mouseleave", onLeave);
      if (vv) vv.removeEventListener("resize", resize);
      if (raf) cancelAnimationFrame(raf);
    };
  }, []);

  if (typeof document === "undefined") return null;
  return createPortal(
    <canvas
      ref={ref}
      aria-hidden="true"
      style={{
        position: "fixed",
        top: 0,
        left: 0,
        width: "100vw",
        height: "100vh",
        pointerEvents: "none",
        zIndex: 2147483647, // the maximum: above every menu, modal, button and page
      }}
    />,
    document.body
  );
}
