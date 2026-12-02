// Purpose: Site-wide day (light) / dark theme preference with circular View Transitions wipe.
// Syncs with Career overlay via localStorage + custom event so toggling anywhere keeps the whole site aligned.
import { useCallback, useEffect, useRef, useState } from "react";
import { flushSync } from "react-dom";

export const SITE_THEME_KEY = "clicktots-site-theme";
export const SITE_THEME_EVENT = "clicktots:site-theme";

export function readSiteTheme() {
  if (typeof window === "undefined") return "light";
  try {
    const v = window.localStorage.getItem(SITE_THEME_KEY);
    if (v === "light" || v === "dark") return v;
  } catch {
    /* storage can be blocked */
  }
  return "light";
}

const WIPE_MS = 380; // circular day/dark wipe – short so the switch feels instant
let activeWipe = null; // the running view transition, if any

function applyDomTheme(next) {
  if (typeof document !== "undefined") {
    document.documentElement.dataset.siteTheme = next;
  }
}

export default function useSiteTheme() {
  const [theme, setTheme] = useState(() => {
    const initial = readSiteTheme();
    applyDomTheme(initial);
    return initial;
  });

  useEffect(() => {
    applyDomTheme(theme);
    try {
      window.localStorage.setItem(SITE_THEME_KEY, theme);
    } catch {
      /* ignore */
    }
  }, [theme]);

  // Listen for toggles triggered from other overlays (e.g. Career)
  useEffect(() => {
    const onSync = (e) => {
      const next = e?.detail;
      if ((next === "light" || next === "dark") && next !== theme) {
        applyDomTheme(next);
        setTheme(next);
      }
    };
    window.addEventListener(SITE_THEME_EVENT, onSync);
    return () => window.removeEventListener(SITE_THEME_EVENT, onSync);
  }, [theme]);

  const toggleRef = useRef(null);
  const toggle = useCallback((e) => {
    const root = document.documentElement;
    // read the live theme from the DOM (not the render closure) so fast repeated clicks always flip it
    const next = root.dataset.siteTheme === "dark" ? "light" : "dark";
    const apply = () => {
      applyDomTheme(next);
      try {
        window.localStorage.setItem(SITE_THEME_KEY, next);
      } catch {
        /* ignore */
      }
      window.dispatchEvent(new CustomEvent(SITE_THEME_EVENT, { detail: next }));
      flushSync(() => setTheme(next));
    };

    const reduced = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    // a click while the wipe is still running: finish it at once and switch instantly (rapid clicks stay instant)
    if (activeWipe) {
      activeWipe.skipTransition();
      activeWipe = null;
      root.classList.remove("ct-theme-switching");
      apply();
      return;
    }
    if (!document.startViewTransition || reduced) {
      apply();
      return;
    }

    const rect = e?.currentTarget?.getBoundingClientRect?.();
    const x = rect ? rect.left + rect.width / 2 : window.innerWidth - 40;
    const y = rect ? rect.top + rect.height / 2 : 40;
    const radius = Math.hypot(Math.max(x, window.innerWidth - x), Math.max(y, window.innerHeight - y));

    // While the circular wipe runs, every colour change must land at once (see theme.css)
    root.classList.add("ct-theme-switching");
    const transition = document.startViewTransition(apply);
    activeWipe = transition;

    // During a view transition the browser hit-tests nothing but <html>, so a second click on the switch would be
    // lost. Catch clicks that land where a switch is and treat them as switch clicks.
    const onWipeClick = (ev) => {
      if (ev.target !== root) return;
      const hit = [...document.querySelectorAll("[data-site-toggle]")].find((el) => {
        const r = el.getBoundingClientRect();
        return r.width > 0 && ev.clientX >= r.left && ev.clientX <= r.right && ev.clientY >= r.top && ev.clientY <= r.bottom;
      });
      if (!hit) return;
      ev.preventDefault();
      ev.stopPropagation();
      toggleRef.current?.({ currentTarget: hit });
    };
    window.addEventListener("click", onWipeClick, true);

    transition.finished.finally(() => {
      window.removeEventListener("click", onWipeClick, true);
      if (activeWipe === transition) activeWipe = null;
      root.classList.remove("ct-theme-switching");
    });
    transition.ready
      .then(() => {
        root.animate(
          { clipPath: [`circle(0px at ${x}px ${y}px)`, `circle(${radius}px at ${x}px ${y}px)`] },
          { duration: WIPE_MS, easing: "cubic-bezier(0.33, 1, 0.68, 1)", pseudoElement: "::view-transition-new(root)" }
        );
      })
      .catch(() => {});
  }, []);

  toggleRef.current = toggle;
  return [theme, toggle];
}
