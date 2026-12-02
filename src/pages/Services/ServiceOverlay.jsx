// Purpose: Implement the ServiceOverlay pages module, keeping this responsibility separate for maintainability.
import { useEffect, useLayoutEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { AnimatePresence, motion } from "motion/react";
import { ArrowUpRight } from "lucide-react";
import { setScrollLocked } from "@/lib/scroll";
import PageCrumbs, { HOME } from "@/components/PageCrumbs/PageCrumbs";
import { getOrigin, getNavIntent, navigate } from "@/lib/router";
import { useOverlayScroll } from "@/hooks/useOverlayScroll";
import useSiteTheme from "@/hooks/useSiteTheme";
import ServicePage from "./ServicePage";
import { REVEAL_EASE, REVEAL_S, CLOSE_S, NAV_EASE, NAV_IN_S, NAV_OUT_S, NAV_RISE, Z_BASE, Z_OPENING, Z_LEAVING, goingToAnotherPage, markOpening, afterHandoff } from "@/lib/pageReveal";

/* The service page opens exactly like "About Clicktots":
   the page grows out of the thing you clicked (a service word or a ring card) – a
   clip-path that starts at its rectangle and expands to the full screen while the
   colour eases from the service colour to the page colour – then the content fades in.
   Closing shrinks it back into the same spot.

   Timings / easing are the same numbers as pages/About/AboutClicktots.jsx. */

const EASE = [0.22, 1, 0.36, 1];
const BG_END_LIGHT = "#E9E6DF";
const BG_END_DARK = "#060912";

function insetFromRect(r) {
  const vw = window.innerWidth;
  const vh = window.innerHeight;
  const radius = Math.min(r.height / 2, 40);
  return `inset(${r.top}px ${vw - r.right}px ${vh - r.bottom}px ${r.left}px round ${radius}px)`;
}

export default function ServiceOverlay({ service, onClose, onNavigate, backToHub = false }) {
  const open = !!service;
  const [settled, setSettled] = useState(false);
  const scrollRef = useRef(null);
  const [theme] = useSiteTheme();
  const isDark = theme === "dark";
  const bgEnd = isDark ? BG_END_DARK : BG_END_LIGHT;

  // remember where the click came from the moment the page opens
  const originRef = useRef(null);
  const wasOpen = useRef(false);
  // every opening grows out of what was clicked: a card / service word, or the navbar tab / menu item
  // (opened from the navbar the box starts in the brand blue, like the About button; the label is not repeated)
  const fromNavRef = useRef(false);
  if (open && !wasOpen.current) {
    originRef.current = getOrigin();
    fromNavRef.current = getNavIntent() === "shutter";
  }
  wasOpen.current = open;
  const fromNav = fromNavRef.current;
  const shutter = false; // the old shutter-bar mode is retired
  const shown = open;

  // keep the last service while the closing animation plays
  const lastService = useRef(service);
  if (service) lastService.current = service;
  const current = service || lastService.current;

  useEffect(() => {
    if (!open) setSettled(false);
  }, [open]);

  // while growing open, pages being left underneath wait for it
  const growing = open && !settled;
  useEffect(() => {
    if (!growing) return undefined;
    markOpening(true);
    return () => markOpening(false);
  }, [growing]);

  // leaving for another inner page: stay put under it while it grows (back to its services folder, which is
  // already open underneath, or to home: shrink back into the button)
  const handoffRef = useRef(false);
  const wasOpenH = useRef(open);
  const [holding, setHolding] = useState(false);
  if (wasOpenH.current && !open) {
    handoffRef.current = goingToAnotherPage() && !backToHub;
    if (handoffRef.current && !holding) setHolding(true); // stay on screen under the next page
  }
  if (open && holding) setHolding(false);

  // holding: removed only once the next page has fully grown over it
  useEffect(() => {
    if (!holding) return undefined;
    return afterHandoff(() => setHolding(false));
  }, [holding]);
  wasOpenH.current = open;

  // tell the page it is closing (its hero picture flies back to where it came from)
  const wasOpenForClose = useRef(false);
  useLayoutEffect(() => {
    if (wasOpenForClose.current && !open) window.dispatchEvent(new Event("clicktots:service-closing"));
    wasOpenForClose.current = open;
  }, [open]);

  // switching to another service starts at the top of its page
  const slug = current ? current.slug : "";
  useEffect(() => {
    scrollRef.current?.scrollTo({ top: 0 });
  }, [slug]);

  /* smooth (Lenis) scrolling inside the service page – the site's own Lenis is stopped while it's open.
     The instance is kept on the scroller (__lenis) so the rocket story's step rail can scroll with it. */
  useOverlayScroll(scrollRef, null, [open, slug, shown]);

  useEffect(() => {
    if (!open) return undefined;
    setScrollLocked(true);
    const onKey = (e) => e.key === "Escape" && onClose();
    window.addEventListener("keydown", onKey);
    return () => {
      setScrollLocked(false);
      window.removeEventListener("keydown", onKey);
    };
  }, [open, onClose]);

  if (typeof document === "undefined") return null;

  const rect = originRef.current;
  const from = shutter
    ? "inset(0px 0px 0px 0px round 0px)"
    : rect
      ? insetFromRect(rect)
      : "inset(50% 50% 50% 50% round 999px)";
  const to = "inset(0px 0px 0px 0px round 0px)";
  const color = current ? current.color : "#c6f35c";
  // grow out of the clicked card / service word (home ring, services page); from the navbar, menus and
  // typed links: the light navigation fade + rise
  const grow = !!rect && !fromNav;

  const cat = current?.hubCategory;
  const crumbs = cat
    ? [
        HOME,
        { label: "Services", onClick: () => navigate("/service") },
        { label: cat.name, onClick: () => navigate(cat.path) },
        { label: current.crumb || current.name },
      ]
    : [HOME, { label: "Services", onClick: () => navigate("/service") }, { label: current?.name || "" }];

  return (
    <>
    {createPortal(
    <AnimatePresence custom={handoffRef.current}>
      {(shown || holding) && (
        <motion.div
          key="service-overlay"
          role="dialog"
          aria-modal="true"
          aria-label={`${current.name} – Clicktots`}
          className={`fixed inset-0 transition-colors duration-300 ${isDark ? "text-[#f5f7fa]" : "text-[#121110]"}`}
          style={{
            zIndex: holding ? Z_LEAVING : settled ? Z_BASE : Z_OPENING,
            willChange: settled ? "auto" : "clip-path",
            contain: "layout style paint",
          }}
          custom={handoffRef.current}
          variants={{
            gone: (handoff) =>
              handoff
                ? { opacity: 0, transition: { duration: 0 } }
                : grow
                  ? { clipPath: from, transition: { duration: CLOSE_S, ease: REVEAL_EASE } }
                  : { opacity: 0, y: NAV_RISE * 0.5, transition: { duration: NAV_OUT_S, ease: [0.4, 0, 1, 1] } },
          }}
          initial={grow ? { clipPath: from, backgroundColor: bgEnd } : { clipPath: to, opacity: 0, y: NAV_RISE, backgroundColor: bgEnd }}
          animate={{
            clipPath: to,
            opacity: 1,
            y: 0,
            backgroundColor: bgEnd,
            transition: grow
              ? { duration: REVEAL_S, ease: REVEAL_EASE, backgroundColor: { duration: 0 } }
              : { duration: NAV_IN_S, ease: NAV_EASE, backgroundColor: { duration: 0 } },
          }}
          onAnimationComplete={(def) => {
            if (def && typeof def === "object" && "clipPath" in def) setSettled(true);
          }}
          exit="gone"
        >
          {/* the button's skin: solid at first (the clicked button stretching), then dissolving to show the page */}
          {grow && (
            <motion.div
              aria-hidden="true"
              className="pointer-events-none absolute inset-0"
              style={{ zIndex: 5, backgroundColor: color }}
              initial={{ opacity: 1 }}
              animate={{ opacity: 0, transition: { duration: REVEAL_S * 0.55, delay: REVEAL_S * 0.12, ease: [0.4, 0, 0.2, 1] } }}
            />
          )}
          {/* the clicked label stays put while the page grows around it, then fades */}
          {rect && !fromNav && (
            <motion.div
              className="pointer-events-none absolute inline-flex items-center justify-center gap-2 text-sm font-semibold uppercase tracking-wider text-[#10291a]"
              style={{ zIndex: 6, left: rect.left, top: rect.top, width: rect.width, height: rect.height }}
              initial={{ opacity: 1 }}
              animate={{ opacity: 0, transition: { delay: 0.15, duration: 0.25 } }}
              exit={{ opacity: 1, transition: { delay: 0.2, duration: 0.2 } }}
            >
              {current.name}
              <ArrowUpRight className="h-4 w-4" />
            </motion.div>
          )}

          {/* data-lenis-prevent: the site's smooth scroll must not hijack this inner scroller */}
          <motion.div
            ref={scrollRef}
            data-lenis-prevent
            className="absolute inset-0 overflow-x-hidden overflow-y-auto overscroll-contain"
            initial={{ scale: grow ? 1.06 : 1 }}
            animate={{ scale: 1, transition: { duration: REVEAL_S, ease: REVEAL_EASE } }}
          >
            {/* switching service: new page content fades in from the top */}
            <motion.div
              key={current.slug}
              initial={{ opacity: 0 }}
              animate={{ opacity: 1, transition: { duration: 0.35 } }}
            >
              {/* Home / Services / <folder> / <service> – each step clickable, the folder reopens itself */}
              <PageCrumbs items={crumbs} />
              <ServicePage service={current} onClose={onClose} onNavigate={onNavigate} />
            </motion.div>
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>,
    document.body
    )}
    </>
  );
}
