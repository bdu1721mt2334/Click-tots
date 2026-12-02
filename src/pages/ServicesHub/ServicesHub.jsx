// Purpose: /services – the "Our valuable services" page.
//   1. Hero (pinned while you scroll): the title in the middle, a sticky note and three folders around it
//      (Digital Marketing, Creative & Branding, Development). Scrolling lifts the title away and moves all
//      three folders at the same time – crossing over – into one row at the bottom. Hovering a folder
//      lifts the pictures inside it.
//   2. Clicking a folder (/services/<folder>): the folders slide off to the left, the folder's pictures fly
//      to the right and become a strip of cards (picture-top / text-top, alternating). Scrolling moves the
//      strip sideways in one continuous line – 4 cards in view (1-2-3-4 → 2-3-4-5). Clicking a card opens
//      that service's page and its picture flies into the page's hero (the same flight as the home ring).
import { useCallback, useEffect, useLayoutEffect, useRef, useState } from "react";
import { ArrowDown, ArrowRight, ArrowUpRight, Check, Code2, Lock, Megaphone, Palette, Timer } from "lucide-react";
import { navigate } from "@/lib/router";
import SpaceBackdrop from "@/components/SpaceBackdrop/SpaceBackdrop";
import useSiteTheme from "@/hooks/useSiteTheme";
import { HUB_CATEGORIES } from "./servicesHubData";
import "./servicesHub.css";

const ICONS = { megaphone: Megaphone, palette: Palette, code: Code2 };
const clamp = (v, a = 0, b = 1) => Math.min(b, Math.max(a, v));
const range = (v, a, b) => clamp((v - a) / (b - a));
const lerp = (a, b, t) => a + (b - a) * t;
const easeInOut = (t) => (t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2);
const easeOut = (t) => 1 - Math.pow(1 - t, 3);
const pad2 = (n) => String(n).padStart(2, "0");
const GLIDE = "cubic-bezier(0.65, 0, 0.18, 1)";
const reducedMotion = () => typeof window !== "undefined" && window.matchMedia?.("(prefers-reduced-motion: reduce)").matches;
const talk = () => window.dispatchEvent(new Event("clicktots:talk"));

// row order at the end of the scroll (left → right) – and where each folder starts (a corner)
const ROW = ["digital-marketing", "creative-branding", "web-development"];
const START_TILT = { "creative-branding": 4, "web-development": -3.5, "digital-marketing": 3 };
/* how each folder travels, so the two that cross read as passing each other in depth instead of piling up:
   Digital Marketing comes forward on a low path, Development dips back on a high arc, Creative drops in. */
const PATH = {
  "creative-branding": { arc: 0.02, depth: 0, z: 2, lag: 0.02 },
  "web-development": { arc: 0.2, depth: -0.16, z: 1, lag: 0.04 },
  "digital-marketing": { arc: -0.04, depth: 0.1, z: 3, lag: 0 },
};

/** where a folder sits at the start (its corner) and at the end (its slot in the row), in frame pixels */
function folderPlaces(slug, fw, fh, w, h, mobile) {
  const sx = mobile ? 0.035 : 0.03;
  const corner = {
    "creative-branding": { x: fw - w - fw * sx, y: fh * (mobile ? 0.035 : 0.07) }, // top-right
    "web-development": { x: fw * sx, y: fh - h - fh * (mobile ? 0.03 : 0.06) }, // bottom-left
    "digital-marketing": { x: fw - w - fw * sx, y: fh - h - fh * (mobile ? 0.03 : 0.06) }, // bottom-right
  }[slug];
  const se = mobile ? 1.04 : 1.12;
  if (mobile) {
    // phones: bigger folders in a 1-over-2 layout – Creative & Branding on top, the other two side by side below
    const W = w * se;
    const H = h * se;
    const gx = fw * 0.06;
    const gy = Math.max(14, fh * 0.025);
    const bottomY = fh - H - fh * 0.085;
    const topY = bottomY - H - gy;
    const end = {
      "creative-branding": { x: (fw - W) / 2, y: topY },
      "digital-marketing": { x: fw / 2 - gx / 2 - W, y: bottomY },
      "web-development": { x: fw / 2 + gx / 2, y: bottomY },
    }[slug];
    return { corner, end, se };
  }
  const gap = Math.max(28, fw * 0.045);
  const total = 3 * w * se + 2 * gap;
  const i = ROW.indexOf(slug);
  const end = { x: (fw - total) / 2 + i * (w * se + gap), y: fh - h * se - fh * (mobile ? 0.12 : 0.11) };
  return { corner, end, se };
}

/* Folder motion with the Web Animations API (not CSS classes): the entrance plays once and is then gone for
   good, and the shake is a separate animation layered on top – so a shake can never restart the entrance
   (that restart started from invisible: the folder vanished for a few seconds after shaking). */
const FOLDER_IN = {
  "creative-branding": { x: 60, y: -50, delay: 900 },
  "web-development": { x: -60, y: 70, delay: 1000 },
  "digital-marketing": { x: 60, y: 70, delay: 1100 },
};
function enterFolder(el, slug) {
  if (!el?.animate || reducedMotion()) return;
  const f = FOLDER_IN[slug] || { x: 0, y: 60, delay: 1000 };
  el.animate(
    [
      { opacity: 0, translate: `${f.x}px ${f.y}px`, rotate: "6deg", filter: "blur(10px)" },
      { opacity: 1, translate: "0px 0px", rotate: "0deg", filter: "blur(0px)" },
    ],
    { duration: 1200, delay: f.delay, easing: "cubic-bezier(0.22, 1, 0.36, 1)", fill: "backwards" }
  );
}
function shakeFolder(el) {
  if (!el?.animate) return;
  el.__shake?.cancel();
  el.classList.add("is-shaking"); // only shows the "Scroll to unlock" text on the badge
  const xs = [0, -2, 4, -6, 6, -6, 6, -6, 4, -2, 0];
  el.__shake = el.animate(
    xs.map((x) => ({ translate: `${x}px 0px` })),
    { duration: reducedMotion() ? 1 : 500, easing: "linear", composite: "add" }
  );
  el.__shake.onfinish = () => setTimeout(() => el.classList.remove("is-shaking"), 900);
}

/* ───────────────────────── folder ───────────────────────── */
function Folder({ cat, index, z, onOpen, folderRef }) {
  const Icon = ICONS[cat.icon] || Megaphone;
  const papers = cat.services.slice(0, 3);
  return (
    <button
      ref={folderRef}
      type="button"
      className="shf"
      style={{ "--c": cat.color, zIndex: z }}
      onClick={(e) => onOpen(cat, e.currentTarget)}
      // a mouse click must not focus the folder: the browser would scroll the page to "show" it
      onMouseDown={(e) => e.preventDefault()}
      aria-label={`Open ${cat.name} – ${cat.services.length} services`}
    >
      <span className="shf-back" aria-hidden="true" />
      <span className="shf-lock" aria-hidden="true">
        <Lock size={12} strokeWidth={2.4} />
        <em>Scroll to unlock</em>
      </span>
      <span className="shf-papers" aria-hidden="true">
        {papers.map((s, i) => (
          <span key={s.name} className={`shf-paper p${i}`}>
            <img src={s.image} alt="" loading="lazy" decoding="async" draggable="false" />
          </span>
        ))}
      </span>
      <span className="shf-front">
        <span className="shf-top">
          <span className="shf-ico" aria-hidden="true">
            <Icon size={15} strokeWidth={2} />
          </span>
          <span className="shf-num">{pad2(index + 1)}</span>
        </span>
        <span className="shf-name">{cat.name}</span>
        <span className="shf-meta">
          {pad2(cat.services.length)} services
          <ArrowUpRight size={13} strokeWidth={2.2} aria-hidden="true" />
        </span>
      </span>
    </button>
  );
}

/* ───────────────────────── flights (folder ⇄ strip) ─────────────────────────
   A picture is copied into a fixed layer and moved with left/top/width/height (never scaled, so it never
   stretches) from one rectangle to another. Lives on <body> so it can outlive the view it came from. */
function flyPicture(src, from, to, { delay = 0, duration = 980, fadeOut = false, onDone } = {}) {
  const fly = document.createElement("div");
  fly.className = "shc-flyer";
  fly.setAttribute("aria-hidden", "true");
  const pic = document.createElement("img");
  pic.src = src;
  pic.alt = "";
  fly.appendChild(pic);
  document.body.appendChild(fly);
  const at = (r, rad, rot, border) => ({
    left: `${r.left}px`,
    top: `${r.top}px`,
    width: `${r.width}px`,
    height: `${r.height}px`,
    borderRadius: `${rad}px`,
    borderWidth: `${border}px`,
    transform: `rotate(${rot || 0}deg)`,
  });
  const a = at(from, from.radius ?? 10, from.rot, from.border ?? 3);
  const b = at(to, to.radius ?? 18, to.rot, to.border ?? 0);
  const anim = fly.animate(
    fadeOut ? [{ ...a, opacity: 1 }, { ...b, opacity: 1, offset: 0.8 }, { ...b, opacity: 0 }] : [a, b],
    { duration, delay, easing: GLIDE, fill: "both" }
  );
  const done = () => {
    onDone?.();
    requestAnimationFrame(() => fly.remove());
  };
  anim.onfinish = done;
  anim.oncancel = () => fly.remove();
  return anim;
}
const onScreen = (r) => r.right > 0 && r.left < window.innerWidth && r.bottom > 0 && r.top < window.innerHeight;

/* ───────────────────────── category view: the strip of cards ───────────────────────── */
function CategoryView({ cat, open, flights, mobile, viewRef }) {
  const [theme] = useSiteTheme();
  const rootRef = useRef(null);
  const vpRef = useRef(null);
  const trackRef = useRef(null);
  const cardRefs = useRef([]);
  const imgRefs = useRef([]);
  const n = cat.services.length;
  // the cards whose picture arrives by air (the ones that can be on screen), decided once
  const [flown] = useState(() => {
    const rects = flights?.rects;
    if (!rects?.length || reducedMotion()) return new Set();
    return new Set(cat.services.slice(0, mobile ? 2 : 5).map((_, i) => i));
  });
  const [landed, setLanded] = useState(() => new Set(cat.services.map((_, i) => i).filter((i) => !flown.has(i))));
  const [range4, setRange4] = useState([1, Math.min(4, n)]);
  const pos = useRef({ cur: 0, target: 0, max: 0, step: 1 });
  const drag = useRef(null);

  useLayoutEffect(() => {
    if (viewRef) viewRef.current = rootRef.current;
  });

  // card width: exactly 4 across the full width (and never taller than the screen allows), then the flights
  useLayoutEffect(() => {
    const fit = () => {
      const vp = vpRef.current;
      if (!vp || window.innerWidth < 768) return;
      const padL = parseFloat(getComputedStyle(trackRef.current).paddingLeft) || 28;
      const gap = 26;
      const byW = (vp.clientWidth - padL - 72 - 3 * gap) / 4;
      const avail = window.innerHeight - 140 - 30 - 46 - 60; // top space, bottom space, progress row, strip padding
      const byH = (avail - 118 - 0.18 * byW) / 1.0; // picture (square) + text + the up/down step
      rootRef.current.style.setProperty("--cw", `${Math.max(170, Math.min(byW, byH)).toFixed(1)}px`);
    };
    fit();
    window.addEventListener("resize", fit);

    const made = [];
    const rects = flights?.rects;
    if (flown.size && rects?.length) {
      // the folders leave first; the pictures follow a beat later
      [...flown].forEach((i, k) => {
        const img = imgRefs.current[i];
        if (!img) return;
        const to = img.getBoundingClientRect();
        if (!onScreen(to)) {
          setLanded((s) => new Set(s).add(i));
          return;
        }
        // pictures 4+ come out of the middle of the stack
        const base = rects[i] || rects[Math.min(1, rects.length - 1)];
        const from = rects[i] ? base : { ...base, left: base.left + 6 * k, top: base.top + 4 * k, rot: (k % 2 ? 1 : -1) * 4 };
        made.push(
          // (a DOMRect's values are getters – spreading it gives {}, so copy them explicitly)
          flyPicture(cat.services[i].image, from, { left: to.left, top: to.top, width: to.width, height: to.height, rot: 0 }, {
            delay: 260 + k * 85,
            duration: 1050,
            onDone: () => setLanded((s) => new Set(s).add(i)),
          })
        );
      });
    }
    return () => {
      window.removeEventListener("resize", fit);
      made.forEach((a) => a.cancel());
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // sideways scroll: the wheel (or a drag) moves one continuous strip, eased; phones scroll it natively
  useEffect(() => {
    const vp = vpRef.current;
    const track = trackRef.current;
    if (!vp || !track) return undefined;
    const P = pos.current;
    P.cur = P.target = 0;
    const measure = () => {
      P.max = Math.max(0, track.scrollWidth - vp.clientWidth);
      const c0 = cardRefs.current[0];
      const c1 = cardRefs.current[1];
      P.step = c0 && c1 ? c1.offsetLeft - c0.offsetLeft : vp.clientWidth / 4;
    };
    measure();
    const ro = new ResizeObserver(measure);
    ro.observe(vp);
    ro.observe(track);
    const report = (x) => {
      const perView = mobile ? Math.max(1, Math.round(vp.clientWidth / P.step)) : 4;
      const first = Math.min(n - 1, Math.round(x / P.step));
      setRange4((r) => {
        const next = [first + 1, Math.min(n, first + perView)];
        return r[0] === next[0] && r[1] === next[1] ? r : next;
      });
      const bar = rootRef.current?.querySelector(".shc-bar i");
      if (bar) bar.style.transform = `scaleX(${P.max ? (0.12 + 0.88 * (x / P.max)).toFixed(4) : 1})`;
      // the site-wide back-to-top button follows this sideways strip (and returns it to the first card)
      window.dispatchEvent(new CustomEvent("clicktots:strip", { detail: { p: P.max ? clamp(x / P.max, 0, 1) : 0 } }));
    };
    const endStrip = () => window.dispatchEvent(new CustomEvent("clicktots:strip", { detail: { p: null } }));
    if (mobile) {
      const onScroll = () => report(vp.scrollLeft);
      const toStart = () => vp.scrollTo({ left: 0, behavior: "smooth" });
      vp.addEventListener("scroll", onScroll, { passive: true });
      window.addEventListener("clicktots:strip-top", toStart);
      report(0);
      return () => {
        ro.disconnect();
        vp.removeEventListener("scroll", onScroll);
        window.removeEventListener("clicktots:strip-top", toStart);
        endStrip();
      };
    }
    let raf = 0;
    const tick = () => {
      P.cur += (P.target - P.cur) * 0.11;
      if (Math.abs(P.target - P.cur) < 0.3) P.cur = P.target;
      track.style.transform = `translate3d(${(-P.cur).toFixed(2)}px,0,0)`;
      report(P.cur);
      raf = P.cur !== P.target ? requestAnimationFrame(tick) : 0;
    };
    const kick = () => {
      if (!raf) raf = requestAnimationFrame(tick);
    };
    const root = rootRef.current;
    const onWheel = (e) => {
      e.preventDefault();
      e.stopPropagation();
      const d = Math.abs(e.deltaX) > Math.abs(e.deltaY) ? e.deltaX : e.deltaY;
      P.target = clamp(P.target + d * (e.deltaMode === 1 ? 32 : 1), 0, P.max);
      kick();
    };
    const onKey = (e) => {
      if (e.key === "ArrowRight" || e.key === "PageDown") P.target = clamp(P.target + P.step, 0, P.max);
      else if (e.key === "ArrowLeft" || e.key === "PageUp") P.target = clamp(P.target - P.step, 0, P.max);
      else return;
      e.preventDefault();
      kick();
    };
    const onDown = (e) => {
      if (e.pointerType !== "mouse" || e.button !== 0) return;
      drag.current = { x: e.clientX, t: P.target, moved: false };
    };
    const onMove = (e) => {
      const d = drag.current;
      if (!d) return;
      const dx = e.clientX - d.x;
      if (Math.abs(dx) > 6) d.moved = true;
      if (d.moved) {
        P.target = clamp(d.t - dx * 1.2, 0, P.max);
        kick();
      }
    };
    const onUp = () => {
      const d = drag.current;
      if (d?.moved) setTimeout(() => (drag.current = null), 0);
      else drag.current = null;
    };
    const toStart = () => {
      P.target = 0;
      kick();
    };
    window.addEventListener("clicktots:strip-top", toStart);
    root.addEventListener("wheel", onWheel, { passive: false });
    window.addEventListener("keydown", onKey);
    vp.addEventListener("pointerdown", onDown);
    window.addEventListener("pointermove", onMove);
    window.addEventListener("pointerup", onUp);
    report(0);
    return () => {
      ro.disconnect();
      cancelAnimationFrame(raf);
      window.removeEventListener("clicktots:strip-top", toStart);
      endStrip();
      root.removeEventListener("wheel", onWheel);
      window.removeEventListener("keydown", onKey);
      vp.removeEventListener("pointerdown", onDown);
      window.removeEventListener("pointermove", onMove);
      window.removeEventListener("pointerup", onUp);
    };
  }, [cat.slug, mobile, n]);

  const openService = (e, s, i) => {
    if (drag.current?.moved) return;
    const img = imgRefs.current[i];
    navigate(s.path, {
      rect: e.currentTarget.getBoundingClientRect(),
      image: s.image,
      imageRect: img ? img.getBoundingClientRect() : null,
      imageTitle: s.name,
      state: { ctFromHub: true }, // this service entry sits right on top of its folder page
    });
  };

  return (
    <div ref={rootRef} className={`shc${open ? " is-open" : ""}`} style={{ "--c": cat.color }} aria-label={`${cat.name} services`}>
      <div className="shc-bg" aria-hidden="true">
        <span className="shc-orb o1" />
        <span className="shc-orb o2" />
        <span className="shc-orb o3" />
        <span className="shc-sweep" />
      </div>
      {/* the Career "crew" constellation – small balls linking up, reaching out to the cursor. It is a direct
          child of the strip so moving over the cards pulls the lines too. */}
      <SpaceBackdrop variant="crew" theme={theme} className="shc-net" />
      <div ref={vpRef} className="shc-vp" data-lenis-prevent>
        <div ref={trackRef} className="shc-track">
          {cat.services.map((s, i) => (
            <button
              key={s.name}
              ref={(el) => (cardRefs.current[i] = el)}
              type="button"
              data-i={i}
              className={`shc-card ${i % 2 ? "is-down" : "is-up"}${landed.has(i) ? " is-landed" : ""}${flown.has(i) ? " is-flown" : ""}`}
              style={{ "--i": i }}
              onClick={(e) => openService(e, s, i)}
            >
              <span className="shc-img">
                <img
                  ref={(el) => (imgRefs.current[i] = el)}
                  src={s.image}
                  alt={s.name}
                  loading={i < 6 ? "eager" : "lazy"}
                  decoding="async"
                  draggable="false"
                />
              </span>
              <span className="shc-txt">
                <span className="shc-n">{pad2(i + 1)}</span>
                <strong>{s.name}</strong>
                <em>{s.desc}</em>
                <span className="shc-go">
                  Explore <ArrowRight size={13} strokeWidth={2.2} aria-hidden="true" />
                </span>
              </span>
            </button>
          ))}
        </div>
      </div>

      <div className="shc-progress" aria-hidden="true">
        <span>
          {pad2(range4[0])}
          {range4[1] > range4[0] ? `–${pad2(range4[1])}` : ""} <i>/ {pad2(n)}</i>
        </span>
        <span className="shc-bar">
          <i />
        </span>
        <span className="shc-hint">{mobile ? "Swipe" : "Scroll"} to browse</span>
      </div>
    </div>
  );
}

/* ───────────────────────── page ───────────────────────── */
export default function ServicesHub({ scrollRef, category, onOpenCategory, active }) {
  const stageRef = useRef(null);
  const frameRef = useRef(null);
  const textRef = useRef(null);
  const subRef = useRef(null);
  const decoRefs = useRef([]);
  const folderRefs = useRef({});
  const [mobile, setMobile] = useState(() => typeof window !== "undefined" && window.innerWidth < 768);
  const flights = useRef(null);
  const foldersRef = useRef(null);
  const cueRef = useRef(null);
  const lockedRef = useRef(true);

  // the category view stays mounted while it plays its closing animation
  const [shown, setShown] = useState(category);
  const [catOpen, setCatOpen] = useState(!!category);
  const viewRef = useRef(null);
  const shownRef = useRef(shown);
  shownRef.current = shown;
  // an open folder only moves sideways: the page's vertical scroll bar is hidden while it is open
  useEffect(() => {
    if (!category) return undefined;
    document.documentElement.classList.add("ct-folder-open");
    return () => document.documentElement.classList.remove("ct-folder-open");
  }, [category]);

  useEffect(() => {
    if (category) {
      setShown(category);
      // two frames: the view's closed state must be painted once, or its fades would start already finished
      let r2 = 0;
      const r = requestAnimationFrame(() => (r2 = requestAnimationFrame(() => setCatOpen(true))));
      return () => {
        cancelAnimationFrame(r);
        cancelAnimationFrame(r2);
      };
    }
    if (!shownRef.current) return undefined;
    const ms = flyBack();
    setCatOpen(false);
    const t = setTimeout(() => setShown(null), ms);
    return () => clearTimeout(t);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [category]);

  /* closing a folder: the pictures on screen fly back into their folder while the folders slide back in.
     The folders are parked 115vw to the left right now, so their landing spot is "here + 115vw". */
  const flyBack = () => {
    const root = viewRef.current;
    const cat = shownRef.current;
    const folder = cat && folderRefs.current[cat.slug];
    if (!root || !folder || reducedMotion()) {
      folder?.classList.remove("is-receiving");
      return 650;
    }
    const shift = window.innerWidth * 1.15;
    const papers = [...folder.querySelectorAll(".shf-paper")].map((p, i) => {
      const r = p.getBoundingClientRect();
      return { left: r.left + shift, top: r.top, width: r.width, height: r.height, rot: [-7, 2, 8][i] || 0, radius: 8, border: 3 };
    });
    if (!papers.length) return 650;
    folder.classList.add("is-receiving");
    let k = 0;
    let last = 0;
    root.querySelectorAll(".shc-card").forEach((card) => {
      const i = Number(card.dataset.i);
      const img = card.querySelector(".shc-img img");
      if (!img) return;
      const r = img.getBoundingClientRect();
      if (!onScreen(r) || r.width < 2) return;
      const to = papers[i] || papers[1] || papers[0];
      const delay = k * 55;
      const duration = 1000;
      last = Math.max(last, delay + duration);
      img.style.visibility = "hidden";
      flyPicture(img.currentSrc || img.src, { left: r.left, top: r.top, width: r.width, height: r.height, rot: 0, radius: 18, border: 0 }, to, {
        delay,
        duration,
        fadeOut: !papers[i],
      });
      k += 1;
    });
    setTimeout(() => folder.classList.remove("is-receiving"), last + 20);
    return Math.max(700, last - 150);
  };

  // folders glide in from their corners once, when the page opens
  useEffect(() => {
    ROW.forEach((slug) => enterFolder(folderRefs.current[slug], slug));
  }, []);

  useEffect(() => {
    const mq = window.matchMedia("(max-width: 767px)");
    const on = () => setMobile(mq.matches);
    mq.addEventListener("change", on);
    return () => mq.removeEventListener("change", on);
  }, []);

  /* the hero: one frame loop reads the scroll position and places everything (transforms only) */
  useEffect(() => {
    const sc = scrollRef.current;
    const stage = stageRef.current;
    const frame = frameRef.current;
    if (!sc || !stage || !frame) return undefined;
    const G = { fw: 0, fh: 0, w: 0, h: 0, last: -1 };
    const measure = () => {
      G.fw = frame.clientWidth;
      G.fh = frame.clientHeight;
      const f = folderRefs.current[ROW[0]];
      G.w = f ? f.offsetWidth : 220;
      G.h = f ? f.offsetHeight : 180;
      G.last = -1;
    };
    measure();
    let raf = 0;
    let lastT = 0;
    let restFrames = 0; // frames spent with nothing moving: the loop goes to sleep and wakes on scroll / resize
    let wake = () => {};
    const ro = new ResizeObserver(() => {
      measure();
      wake();
    });
    ro.observe(frame);
    const tick = (now) => {
      raf = requestAnimationFrame(tick);
      if (!active.current && G.last !== -1) return; // first frame always places everything (deep links)
      const span = Math.max(1, stage.offsetHeight - sc.clientHeight);
      const target = clamp(sc.scrollTop / span);
      // the folders' flight paths follow the scroll through a light, frame-rate independent ease, so they
      // glide instead of stepping with every wheel tick
      const dt = Math.min(0.05, lastT && now ? (now - lastT) / 1000 : 1 / 60);
      lastT = now || 0;
      if (G.last === -1 || G.sp == null) G.sp = target;
      else G.sp += (target - G.sp) * (1 - Math.exp(-10 * dt));
      if (Math.abs(target - G.sp) < 0.0005) G.sp = target;
      const p = G.sp;
      if (p === G.last) {
        if (++restFrames > 20) {
          cancelAnimationFrame(raf);
          raf = 0;
        }
        return;
      }
      restFrames = 0;
      G.last = p;
      const m = window.innerWidth < 768;

      // title: lifts up and fades
      const tUp = easeInOut(range(p, 0, 0.5));
      if (textRef.current) {
        textRef.current.style.transform = `translate3d(-50%, calc(-50% - ${(tUp * G.fh * 0.42).toFixed(1)}px), 0)`;
        textRef.current.style.opacity = String(1 - range(p, 0.08, 0.38));
        textRef.current.style.pointerEvents = p > 0.3 ? "none" : "";
      }
      // decorations drift outward and fade
      const tOut = easeOut(range(p, 0, 0.4));
      decoRefs.current.forEach((el, i) => {
        if (!el) return;
        const dir = [
          [-1, -1],
          [-1, -0.4],
          [1, -1],
        ][i] || [0, -1];
        el.style.transform = `translate3d(${(dir[0] * tOut * 80).toFixed(1)}px,${(dir[1] * tOut * 90).toFixed(1)}px,0)`;
        el.style.opacity = String(1 - range(p, 0.05, 0.35));
      });
      // folders: all three move together, crossing into one row
      ROW.forEach((slug) => {
        const el = folderRefs.current[slug];
        if (!el) return;
        const P = PATH[slug];
        const tm = easeInOut(range(p, 0.1 + P.lag, 0.72));
        const mid = Math.sin(tm * Math.PI);
        const { corner, end, se } = folderPlaces(slug, G.fw, G.fh, G.w, G.h, m);
        const x = lerp(corner.x, end.x, tm);
        const y = lerp(corner.y, end.y, tm) - mid * G.fh * P.arc * (m ? 0.8 : 1);
        const r = lerp(START_TILT[slug], 0, tm);
        const s = lerp(1, se, tm) + mid * P.depth;
        el.style.transform = `translate3d(${x.toFixed(1)}px,${y.toFixed(1)}px,0) rotate(${r.toFixed(2)}deg) scale(${s.toFixed(4)})`;
      });
      // the row's heading arrives last
      if (subRef.current) {
        const ts = easeOut(range(p, 0.55, 0.85));
        subRef.current.style.opacity = String(ts);
        subRef.current.style.transform = `translate3d(-50%, ${((1 - ts) * 26).toFixed(1)}px, 0)`;
      }
      // the folders open only once they have lined up in the row; until then the scroll cue shows
      const locked = p < 0.7;
      if (locked !== lockedRef.current) {
        lockedRef.current = locked;
        foldersRef.current?.classList.toggle("is-locked", locked);
      }
      if (cueRef.current) {
        const tc = range(p, 0.02, 0.14);
        cueRef.current.style.opacity = String(1 - tc);
        cueRef.current.style.visibility = tc >= 1 ? "hidden" : "";
      }
    };
    wake = () => {
      restFrames = 0;
      if (!raf) raf = requestAnimationFrame(tick);
    };
    raf = requestAnimationFrame(tick);
    sc.addEventListener("scroll", wake, { passive: true });
    return () => {
      cancelAnimationFrame(raf);
      sc.removeEventListener("scroll", wake);
      ro.disconnect();
    };
  }, [scrollRef, active, mobile]);

  const openFolder = useCallback(
    (cat, el) => {
      if (lockedRef.current) {
        // still locked: a little shake + the scroll cue pulses (scrolling is what unlocks the folders)
        shakeFolder(el);
        const cue = cueRef.current;
        if (cue) {
          cue.classList.remove("is-pulse");
          void cue.offsetWidth;
          cue.classList.add("is-pulse");
        }
        return;
      }
      // remember where the pictures are inside the folder, so they can fly out of it
      const rects = [...el.querySelectorAll(".shf-paper")].map((p, i) => {
        const r = p.getBoundingClientRect();
        return { left: r.left, top: r.top, width: r.width, height: r.height, rot: [-7, 2, 8][i] || 0 };
      });
      flights.current = { slug: cat.slug, rects, t: performance.now() };
      el.classList.add("is-receiving"); // its pictures are about to leave it (the flyers take their place)
      onOpenCategory(cat);
    },
    [onOpenCategory]
  );

  const fresh = flights.current && shown && flights.current.slug === shown.slug && performance.now() - flights.current.t < 1500;

  const scrollDownRef = useRef(null);
  const scrollDown = () => {
    const sc = scrollRef.current;
    const stage = stageRef.current;
    if (!sc || !stage) return;
    const to = stage.offsetHeight - sc.clientHeight;
    if (sc.__lenis) sc.__lenis.scrollTo(to, { duration: 1.8 });
    else sc.scrollTo({ top: to, behavior: "smooth" });
  };
  scrollDownRef.current = scrollDown;

  return (
    <div className={`sh${catOpen ? " cat-open" : ""}`}>
      <section ref={stageRef} className="sh-stage" aria-label="Our services">
        <div className="sh-pin">
          <div ref={frameRef} className="sh-frame">
            <div className="sh-dots" aria-hidden="true" />
            <div className="sh-glow" aria-hidden="true">
              <i />
              <i />
            </div>

            {/* sticky note + little tiles (top-left / top-right), like a desk */}
            <div ref={(el) => (decoRefs.current[0] = el)} className="sh-note-wrap" aria-hidden="true">
              <div className="sh-note">
                <i className="pin" />
                <p>Plan it, brand it, build it – one team, one roof.</p>
              </div>
              <div className="sh-glass" />
              <div className="sh-check">
                <Check size={18} strokeWidth={3} />
              </div>
            </div>
            <div ref={(el) => (decoRefs.current[1] = el)} className="sh-chip sh-chip-a" aria-hidden="true">
              <span className="sh-chip-dot" /> 21 services · 3 folders
            </div>
            <div ref={(el) => (decoRefs.current[2] = el)} className="sh-timer" aria-hidden="true">
              <Timer size={17} strokeWidth={2} />
            </div>

            {/* the title, in the middle */}
            <div ref={textRef} className="sh-text">
              <h1 className="sh-h1">
                <span className="sh-l1">Our valuable services</span>
                <span className="sh-l2">built to grow your brand</span>
              </h1>
              <p className="sh-lead">
                Digital marketing, creative &amp; branding and development under one roof – planned together and
                measured honestly.
              </p>
              <div className="sh-ctas">
                <button type="button" className="sh-btn" onClick={talk}>
                  Talk to our experts <ArrowUpRight size={15} strokeWidth={2.2} aria-hidden="true" />
                </button>
                <button type="button" className="sh-btn ghost" onClick={scrollDown}>
                  Explore folders <ArrowDown size={15} strokeWidth={2.2} aria-hidden="true" />
                </button>
              </div>
            </div>

            {/* the row's heading (appears once the folders have lined up) */}
            <div ref={subRef} className="sh-sub" style={{ opacity: 0 }}>
              <p className="sh-sub-eyebrow">Three folders · {HUB_CATEGORIES.reduce((a, c) => a + c.services.length, 0)} services</p>
              <h2>Open a folder to see what&apos;s inside</h2>
              <p className="sh-sub-hint">{mobile ? "Tap" : "Hover to peek, click to open"}</p>
            </div>

            {/* the three folders */}
            {/* scroll cue: the folders are locked until they line up */}
            <button
              ref={cueRef}
              type="button"
              className="sh-cue"
              onClick={scrollDown}
              onAnimationEnd={(e) => e.animationName === "sh-cue-pulse" && e.currentTarget.classList.remove("is-pulse")}
            >
              <span className="sh-cue-mouse" aria-hidden="true">
                <i />
              </span>
              <span className="sh-cue-t">{mobile ? "Scroll to open" : "Scroll to open the folders"}</span>
              <ArrowDown size={13} strokeWidth={2.2} aria-hidden="true" className="sh-cue-arrow" />
            </button>

            <div ref={foldersRef} className="sh-folders is-locked">
              {HUB_CATEGORIES.map((cat, i) => (
                <Folder
                  key={cat.slug}
                  cat={cat}
                  index={i}
                  z={PATH[cat.slug].z}
                  onOpen={openFolder}
                  folderRef={(el) => (folderRefs.current[cat.slug] = el)}
                />
              ))}
            </div>
          </div>
        </div>
      </section>

      {/* a short closing band before the footer */}
      <section className="sh-end">
        <p className="sh-end-eyebrow">Not sure where to start?</p>
        <h2>Tell us the goal – we&apos;ll pick the folder.</h2>
        <button type="button" className="sh-btn" onClick={talk}>
          Talk to our experts <ArrowUpRight size={15} strokeWidth={2.2} aria-hidden="true" />
        </button>
      </section>

      {shown && (
        <CategoryView
          key={shown.slug}
          cat={shown}
          open={catOpen}
          flights={fresh ? flights.current : null}
          mobile={mobile}
          viewRef={viewRef}
        />
      )}
    </div>
  );
}
