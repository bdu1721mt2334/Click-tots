// Purpose: Site-wide "back to top" button – a blue progress ring (fills as you scroll) with an up arrow.
// Works on the home page (window scroll) and on every inner page (their own scroll container).
import { useCallback, useEffect, useRef, useState } from "react";
import { ArrowUp } from "lucide-react";
import { usePathname } from "@/lib/router";
import { scrollToTarget } from "@/lib/scroll";
import "./ScrollTop.css";

const R = 20;
const C = 2 * Math.PI * R;
const SHOW_AFTER = 0.02; // progress (0–1) after which the button appears

const isHome = () => (window.location.pathname.replace(/\/+$/, "") || "/") === "/";

// an individual service page (/service/<folder>/<service>). The folder page can stay open underneath it, and its
// sideways strip must not keep driving the button while the service page is the one being scrolled.
const onServicePage = () => /^\/service\/[^/]+\/[^/]+/i.test(window.location.pathname);

export default function ScrollTop() {
  const pathname = usePathname();
  const [progress, setProgress] = useState(0);
  const source = useRef(null); // "window" | scroll container element | null (nothing scrollable active)
  const raf = useRef(0);
  // After a page change, scroll events from the page that just left (or the new page settling) must not
  // drive the button: it listens again only once the visitor scrolls on purpose (wheel / touch / keys).
  const armed = useRef(false);

  const measure = useCallback(() => {
    raf.current = 0;
    const s = source.current;
    if (s === "strip") return;
    let top = 0;
    let max = 0;
    if (s === "window") {
      const el = document.documentElement;
      top = window.scrollY || el.scrollTop;
      max = el.scrollHeight - el.clientHeight;
    } else if (s && s.isConnected) {
      top = s.scrollTop;
      max = s.scrollHeight - s.clientHeight;
    }
    setProgress(max > 50 ? Math.min(1, Math.max(0, top / max)) : 0);
  }, []);

  // each page change: home → the window scrolls; an inner page → wait for its own container to scroll
  useEffect(() => {
    armed.current = false;
    if (source.current === "strip" && onServicePage()) source.current = null; // the strip is behind this page
    if (source.current !== "strip") source.current = isHome() ? "window" : null;
    setProgress(0);
    measure();
  }, [pathname, measure]);

  useEffect(() => {
    // scroll events don't bubble, but they do reach a capturing listener on window
    const onScroll = (e) => {
      if (source.current === "strip" && !onServicePage()) return;
      const t = e.target;
      const home = t === document || t === document.documentElement || t === window;
      if (!home && !armed.current) return; // an inner page's scroller: wait for a real user scroll
      if (t === document || t === document.documentElement || t === window) {
        if (isHome()) source.current = "window";
        else return; // the home page is locked behind an inner page
      } else if (t instanceof HTMLElement) {
        // only big vertical page scrollers (ignore carousels, chat boxes, code blocks …)
        if (t.scrollHeight - t.clientHeight < 200 || t.clientHeight < window.innerHeight * 0.5) return;
        if (!t.getClientRects().length || getComputedStyle(t).visibility === "hidden") return; // a closed page
        source.current = t;
      } else return;
      if (!raf.current) raf.current = requestAnimationFrame(measure);
    };
    // the Services folder view scrolls sideways: it reports its own progress
    const onStrip = (e) => {
      if (onServicePage()) return; // the folder strip underneath a service page
      const p = e.detail?.p;
      if (p == null) {
        if (source.current === "strip") {
          source.current = isHome() ? "window" : null;
          measure();
        }
        return;
      }
      source.current = "strip";
      setProgress(p);
    };
    window.addEventListener("clicktots:strip", onStrip);
    const arm = () => {
      armed.current = true;
    };
    const INPUTS = ["wheel", "touchmove", "keydown", "pointerdown"];
    INPUTS.forEach((n) => window.addEventListener(n, arm, { passive: true, capture: true }));
    window.addEventListener("scroll", onScroll, { passive: true, capture: true });
    window.addEventListener("resize", measure, { passive: true });
    return () => {
      window.removeEventListener("scroll", onScroll, { capture: true });
      window.removeEventListener("resize", measure);
      window.removeEventListener("clicktots:strip", onStrip);
      INPUTS.forEach((n) => window.removeEventListener(n, arm, { capture: true }));
      if (raf.current) cancelAnimationFrame(raf.current);
    };
  }, [measure]);

  const toTop = () => {
    const s = source.current;
    if (s === "strip") window.dispatchEvent(new Event("clicktots:strip-top"));
    else if (s === "window") scrollToTarget(0, 1.4);
    else if (s && s.isConnected) {
      if (s.__lenis) s.__lenis.scrollTo(0, { duration: 1.2, force: true });
      else s.scrollTo({ top: 0, behavior: "smooth" });
    }
  };

  const visible = progress > SHOW_AFTER;
  return (
    <button
      type="button"
      className={`ct-totop${visible ? " is-on" : ""}`}
      onClick={toTop}
      aria-label="Back to top"
      tabIndex={visible ? 0 : -1}
    >
      <svg className="ct-totop-ring" viewBox="0 0 48 48" aria-hidden="true">
        <circle className="ct-totop-track" cx="24" cy="24" r={R} />
        <circle
          className="ct-totop-bar"
          cx="24"
          cy="24"
          r={R}
          strokeDasharray={C}
          strokeDashoffset={C * (1 - progress)}
        />
      </svg>
      <ArrowUp className="ct-totop-arrow" size={18} strokeWidth={2.6} aria-hidden="true" />
    </button>
  );
}
