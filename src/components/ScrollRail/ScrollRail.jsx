// Purpose: The site's own scrollbar (adnap style), drawn INSIDE the layout instead of the browser's gutter.
//   A slim square brand-blue bar on the right edge of the screen, on the home page and on every inner page
//   (it follows whichever page is on top). Light / dark aware track. Hover → it widens a little so it is easy
//   to grab; drag the bar or click the track to scroll. The native scrollbars are hidden in index.css.
import { useEffect, useRef } from "react";
import { usePathname } from "@/lib/router";
import { jumpTo, scrollToTarget } from "@/lib/scroll";
import useSiteTheme from "@/hooks/useSiteTheme";
import { topPageScroller } from "@/lib/pageScroll";

const MIN_THUMB = 40;
const isHome = () => (window.location.pathname.replace(/\/+$/, "") || "/") === "/";

export default function ScrollRail() {
  const [theme] = useSiteTheme();
  const pathname = usePathname();
  const railRef = useRef(null);
  const thumbRef = useRef(null);
  const src = useRef("window");
  const geo = useRef({ top: 0, max: 0, H: 0, th: 0 });
  const raf = useRef(0);

  const read = () => {
    const s = src.current;
    if (s === "window") {
      const el = document.documentElement;
      return { top: window.scrollY || el.scrollTop, view: window.innerHeight, max: el.scrollHeight - window.innerHeight };
    }
    if (s && s.isConnected) return { top: s.scrollTop, view: s.clientHeight, max: s.scrollHeight - s.clientHeight };
    return null;
  };

  const paint = () => {
    raf.current = 0;
    const rail = railRef.current;
    const thumb = thumbRef.current;
    if (!rail || !thumb) return;
    const m = read();
    if (!m || m.max < 40) {
      rail.style.opacity = "0";
      return;
    }
    rail.style.opacity = "1";
    const H = rail.clientHeight;
    const th = Math.max(MIN_THUMB, Math.round((H * m.view) / (m.max + m.view)));
    const y = ((H - th) * Math.min(1, Math.max(0, m.top / m.max))).toFixed(1);
    thumb.style.height = `${th}px`;
    thumb.style.transform = `translate3d(0,${y}px,0)`;
    geo.current = { top: m.top, max: m.max, H, th };
  };
  const schedule = () => {
    if (!raf.current) raf.current = requestAnimationFrame(paint);
  };

  // page changed: home → the window; an inner page → its scroller (once it is mounted / revealed)
  useEffect(() => {
    if (isHome()) {
      src.current = "window";
      schedule();
      return undefined;
    }
    const pick = () => {
      const sc = topPageScroller();
      if (sc) src.current = sc;
      schedule();
    };
    pick();
    const ts = [80, 400, 1100, 2200].map((ms) => setTimeout(pick, ms));
    return () => ts.forEach(clearTimeout);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [pathname]);

  useEffect(() => {
    // scroll events don't bubble, but they reach a capturing listener on window
    const onScroll = (e) => {
      const t = e.target;
      const win = t === document || t === document.documentElement || t === window;
      if (win) {
        if (isHome()) src.current = "window";
      } else if (t instanceof HTMLElement && !isHome() && t.clientHeight >= window.innerHeight * 0.6 && t.closest('[role="dialog"]')) {
        src.current = t;
      }
      schedule();
    };
    window.addEventListener("scroll", onScroll, { capture: true, passive: true });
    window.addEventListener("resize", schedule, { passive: true });
    const iv = setInterval(schedule, 1000); // lazy sections change the page height
    return () => {
      window.removeEventListener("scroll", onScroll, { capture: true });
      window.removeEventListener("resize", schedule);
      clearInterval(iv);
      cancelAnimationFrame(raf.current);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const scrollTo = (y, smooth) => {
    const s = src.current;
    const to = Math.max(0, Math.min(geo.current.max, y));
    if (s === "window") {
      if (smooth) scrollToTarget(to, 1.1);
      else jumpTo(to);
    } else if (s && s.isConnected) {
      if (s.__lenis) s.__lenis.scrollTo(to, smooth ? { duration: 1.1 } : { immediate: true, force: true });
      else if (smooth) s.scrollTo({ top: to, behavior: "smooth" });
      else s.scrollTop = to;
    }
    schedule();
  };

  // drag the bar
  const onThumbDown = (e) => {
    if (e.button !== 0) return;
    e.preventDefault();
    e.stopPropagation();
    const rail = railRef.current;
    const { top, max, H, th } = geo.current;
    const startY = e.clientY;
    const ratio = max / Math.max(1, H - th);
    rail.classList.add("is-drag");
    const move = (ev) => scrollTo(top + (ev.clientY - startY) * ratio, false);
    const up = () => {
      rail.classList.remove("is-drag");
      window.removeEventListener("pointermove", move);
      window.removeEventListener("pointerup", up);
      window.removeEventListener("pointercancel", up);
    };
    window.addEventListener("pointermove", move);
    window.addEventListener("pointerup", up);
    window.addEventListener("pointercancel", up);
  };

  // click on the track: glide there
  const onTrackDown = (e) => {
    if (e.button !== 0) return;
    const { max, H, th } = geo.current;
    const r = railRef.current.getBoundingClientRect();
    const p = (e.clientY - r.top - th / 2) / Math.max(1, H - th);
    scrollTo(p * max, true);
  };

  return (
    <div
      ref={railRef}
      aria-hidden="true"
      className={`ct-rail ${theme === "dark" ? "is-dark" : "is-light"}`}
      onPointerDown={onTrackDown}
    >
      <div ref={thumbRef} className="ct-rail-thumb" onPointerDown={onThumbDown} />
    </div>
  );
}
