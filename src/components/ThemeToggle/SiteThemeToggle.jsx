// Purpose: The one site-wide day / dark mode toggle (fixed beside the navbar on every page).
import { motion } from "motion/react";
import { Sun, Moon } from "lucide-react";

const DROP_EASE = [0.22, 1, 0.36, 1];

/** The day / dark switch: a pill with a sun and a moon; a round knob slides under the active one.
    Its glass follows the navbar's tone (html[data-nav-tone], set by Navbar.jsx). Every click switches at once –
    no waiting, no lock – so it can be tapped as fast as you like. */
export function ThemeButton({ theme, onToggle, className = "" }) {
  const isDark = theme === "dark";
  const click = (e) => onToggle?.(e);
  const knobDark = isDark;
  return (
    <motion.button
      type="button"
      role="switch"
      aria-checked={isDark}
      onClick={click}
      initial={{ opacity: 0, y: -36 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.68, delay: 0.54, ease: DROP_EASE }}
      data-site-toggle=""
      aria-label={isDark ? "Dark mode on – switch to day mode" : "Day mode on – switch to dark mode"}
      title={isDark ? "Switch to Day Mode" : "Switch to Dark Mode"}
      className={`ct-switch ${knobDark ? "is-dark" : "is-light"} ${className}`}
    >
      <span className="ct-switch-knob" aria-hidden="true" />
      <span className={`ct-switch-ico${knobDark ? "" : " is-on"}`} aria-hidden="true">
        <Sun strokeWidth={2} />
      </span>
      <span className={`ct-switch-ico${knobDark ? " is-on" : ""}`} aria-hidden="true">
        <Moon strokeWidth={2} />
      </span>
    </motion.button>
  );
}

/** Phones / tablets: the fixed button beside the menu icon (hidden on desktop, where the navbar holds it). */
export default function SiteThemeToggle({ theme, onToggle }) {
  return (
    <div className="ct-site-theme-wrap fixed right-16 top-[18px] sm:right-[76px] sm:top-[26px] z-[9200] lg:hidden">
      <ThemeButton theme={theme} onToggle={onToggle} />
    </div>
  );
}
