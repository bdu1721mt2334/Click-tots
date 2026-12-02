// Purpose: The navigation transition for inner pages opened from the navbar / menus / footer / breadcrumbs.
//   Opening: the page fades in while rising a few pixels. Leaving for another inner page: it simply stays
//   under the new page until that one is in (no flash of the home page). Back to home: it fades out.
//   Only opacity + transform are animated, so it costs almost nothing even on heavy pages.
import { motion, useReducedMotion } from "motion/react";
import { NAV_EASE, NAV_IN_S, NAV_OUT_S, NAV_RISE } from "@/lib/pageReveal";

export default function PageReveal({ stage, onDone, children }) {
  const reduced = useReducedMotion();
  const closing = stage === "closing";
  const active = stage === "opening" || stage === "idle";
  const rise = reduced ? 0 : NAV_RISE;

  return (
    <motion.div
      className="absolute inset-0"
      style={{ pointerEvents: active ? "auto" : "none" }}
      initial={{ opacity: 0, y: rise }}
      animate={
        closing
          ? { opacity: 0, y: rise * 0.5, transition: { duration: reduced ? 0.01 : NAV_OUT_S, ease: [0.4, 0, 1, 1] } }
          : { opacity: 1, y: 0, transition: { duration: reduced ? 0.01 : NAV_IN_S, ease: NAV_EASE } }
      }
      onAnimationComplete={() => onDone()}
    >
      {children}
    </motion.div>
  );
}
