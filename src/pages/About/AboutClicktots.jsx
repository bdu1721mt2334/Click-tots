// Purpose: Implement the AboutClicktots pages module, keeping this responsibility separate for maintainability.
import { useEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { AnimatePresence, motion, useIsPresent } from "motion/react";
import { ArrowUpRight } from "lucide-react";
import { setScrollLocked } from "@/lib/scroll";
import PageCrumbs, { HOME, CRUMB } from "@/components/PageCrumbs/PageCrumbs";
import useSiteTheme from "@/hooks/useSiteTheme";
import RobotBackdrop from "@/pages/About/robot/RobotBackdrop";
import AboutContent from "@/pages/About/AboutContent";
import { REVEAL_EASE, REVEAL_S, CLOSE_S, NAV_EASE, NAV_IN_S, NAV_OUT_S, NAV_RISE, Z_BASE, Z_OPENING, Z_LEAVING, goingToAnotherPage, markOpening, afterHandoff } from "@/lib/pageReveal";

const EASE = [0.22, 1, 0.36, 1];
const OPEN_MS = 550;
const ROBOT_MOUNT_MS = 120; // the robot is pre-built: attach it while the opening wipe is still running
const BG_START = "#0a84ff"; // = the "Inside our AI engine" button the page grows out of
const BG_END_LIGHT = "#E9E6DF";
const BG_END_DARK = "#090c12";

function insetFromRect(r) {
  const vw = window.innerWidth;
  const vh = window.innerHeight;
  return `inset(${r.top}px ${vw - r.right}px ${vh - r.bottom}px ${r.left}px round 8px)`; // = the button's corner
}

function DeferredBackdrop({ scrollRef, delay = ROBOT_MOUNT_MS }) {
  const present = useIsPresent();
  const [go, setGo] = useState(false);
  // The robot is normally pre-built on the home page, so it is attached as soon as the opening wipe ends.
  useEffect(() => {
    const t = setTimeout(() => setGo(true), delay);
    return () => clearTimeout(t);
  }, []);
  if (!present || !go) return null;
  return (
    <motion.div className="absolute inset-0">
      {/* the Three.js robot: scroll-driven over the whole page, our content sits above it */}
      <RobotBackdrop scrollRef={scrollRef} />
    </motion.div>
  );
}

function DeferredContent({ scrollRef, onExploreWork, onClose, delay = 0 }) {
  const [ready, setReady] = useState(false);
  useEffect(() => {
    const t = setTimeout(() => setReady(true), delay);
    return () => clearTimeout(t);
  }, []);
  if (!ready) return null;
  return <AboutContent scrollRef={scrollRef} onExploreWork={onExploreWork} onClose={onClose} />;
}

// instant: the shutter bars are covering the screen, so the page simply appears / disappears (no growing wipe)
export default function AboutClicktots({ open, originRect, onClose, onExploreWork, instant = false, showLabel = true }) {
  const scrollRef = useRef(null);
  const [settled, setSettled] = useState(false);
  const [theme] = useSiteTheme();
  const isDark = theme === "dark";
  const bgEnd = isDark ? BG_END_DARK : BG_END_LIGHT;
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

  // leaving About for another inner page: stay put under the next page instead of shrinking away
  const handoffRef = useRef(false);
  const wasOpenRef = useRef(open);
  const [holding, setHolding] = useState(false);
  if (wasOpenRef.current && !open) {
    handoffRef.current = goingToAnotherPage();
    if (handoffRef.current && !holding) setHolding(true); // stay on screen under the next page
  }
  if (open && holding) setHolding(false);

  // holding: removed only once the next page has fully grown over it
  useEffect(() => {
    if (!holding) return undefined;
    return afterHandoff(() => setHolding(false));
  }, [holding]);
  wasOpenRef.current = open;

  useEffect(() => {
    if (!open) return undefined;
    const paused = [...document.querySelectorAll("video")].filter((v) => !v.paused);
    paused.forEach((v) => v.pause());
    return () => paused.forEach((v) => v.play().catch(() => {}));
  }, [open]);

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

  const to = "inset(0px 0px 0px 0px round 0px)";
  const from = instant ? to : originRect ? insetFromRect(originRect) : "inset(50% 50% 50% 50% round 999px)";
  // grow: opened by the home "Inside our AI engine" button – the page grows out of it.
  // otherwise (navbar, menus, links): the light navigation fade + rise.
  const grow = !instant && !!originRect && showLabel;

  const exitVariants = {
    gone: (handoff) =>
      instant
        ? { opacity: 0, transition: { duration: 0 } }
        : handoff
          ? { opacity: 0, transition: { duration: 0 } }
          : grow
            ? { clipPath: from, transition: { duration: CLOSE_S, ease: REVEAL_EASE } }
            : { opacity: 0, y: NAV_RISE * 0.5, transition: { duration: NAV_OUT_S, ease: [0.4, 0, 1, 1] } },
  };

  return createPortal(
    <AnimatePresence custom={handoffRef.current}>
      {(open || holding) && (
        <motion.div
          key="about-clicktots"
          role="dialog"
          aria-modal="true"
          aria-label="About Clicktots"
          className={`fixed inset-0 ${isDark ? "text-[#f5f7fa]" : "text-[#121110]"}`}
          style={{
            zIndex: holding ? Z_LEAVING : settled ? Z_BASE : Z_OPENING,
            willChange: settled ? "auto" : "clip-path",
            contain: "layout style paint",
          }}
          custom={handoffRef.current}
          variants={exitVariants}
          initial={
            instant
              ? { clipPath: to, backgroundColor: bgEnd }
              : grow
                ? { clipPath: from, backgroundColor: bgEnd }
                : { clipPath: to, opacity: 0, y: NAV_RISE, backgroundColor: bgEnd }
          }
          animate={{
            clipPath: to,
            opacity: 1,
            y: 0,
            backgroundColor: bgEnd,
            transition: instant
              ? { duration: 0 }
              : grow
                ? { duration: REVEAL_S, ease: REVEAL_EASE, backgroundColor: { duration: 0 } }
                : { duration: NAV_IN_S, ease: NAV_EASE, backgroundColor: { duration: 0 } },
          }}
          onAnimationComplete={(def) => {
            if (def && typeof def === "object" && "clipPath" in def) setSettled(true);
          }}
          exit="gone"
        >
          <DeferredBackdrop scrollRef={scrollRef} delay={instant ? 0 : undefined} />
          {/* subtle veil: keeps the text crisp while the robot stays clearly visible */}
          <div
            className={`pointer-events-none absolute inset-0 transition-colors duration-300 ${
              isDark ? "bg-[#090c12]/48" : "bg-[#E9E6DF]/28"
            }`}
          />


          <motion.div
            ref={scrollRef}
            className="absolute inset-0 overflow-y-auto overscroll-contain"
            initial={{ scale: grow ? 1.06 : 1 }}
            animate={{ scale: 1, transition: { duration: instant ? 0 : REVEAL_S, ease: REVEAL_EASE } }}
          >
            <PageCrumbs items={[HOME, CRUMB.about]} />
            <DeferredContent delay={instant ? 0 : undefined} scrollRef={scrollRef} onExploreWork={onExploreWork} onClose={onClose} />
          </motion.div>

          {/* the button's skin: solid at first (the button stretching), then dissolving to show the page */}
          {grow && (
            <motion.div
              aria-hidden="true"
              className="pointer-events-none absolute inset-0"
              style={{ backgroundColor: BG_START }}
              initial={{ opacity: 1 }}
              animate={{ opacity: 0, transition: { duration: REVEAL_S * 0.55, delay: REVEAL_S * 0.12, ease: [0.4, 0, 0.2, 1] } }}
            />
          )}
          {originRect && showLabel && (
            <motion.div
              className="pointer-events-none absolute inline-flex items-center justify-center gap-1.5 md:gap-2 text-[12.5px] md:text-xs lg:text-sm font-semibold uppercase tracking-wider text-[#10291a] whitespace-nowrap"
              style={{
                left: originRect.left,
                top: originRect.top,
                width: originRect.width,
                height: originRect.height,
              }}
              initial={{ opacity: 1 }}
              animate={{ opacity: 0, transition: { delay: 0.15, duration: 0.25 } }}
              exit={{ opacity: 1, transition: { delay: 0.2, duration: 0.2 } }}
            >
              About Clicktots
              <ArrowUpRight className="h-3.5 w-3.5 lg:h-4 lg:w-4" />
            </motion.div>
          )}
        </motion.div>
      )}
    </AnimatePresence>,
    document.body
  );
}
