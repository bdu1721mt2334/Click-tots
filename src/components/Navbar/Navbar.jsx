// Purpose: Implement the Navbar components module, keeping this responsibility separate for maintainability.
import { useEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { usePathname, navigate, setNavRect } from "@/lib/router";
import { onFrame, getScrollY } from "@/lib/scroll";
import { motion, AnimatePresence, MotionConfig } from "motion/react";
import { ThemeButton } from "@/components/ThemeToggle/SiteThemeToggle";
import { GlassTabBar } from "@/components/glass/GlassTabBar";
import { LiquidGlass } from "@/components/glass/LiquidGlass";
import { HUB_CATEGORIES } from "@/pages/ServicesHub/servicesHubData";
import {
  PhoneCall,
  Send,
  CheckCircle2,
  X,
  ArrowUpRight,
  Menu,
  Code2,
  Sparkles,
  ChevronDown,
  ChevronRight,
  Megaphone,
  Palette,
} from "lucide-react";


/* entrance: logo → tabs → button drop in from above, one after another */
const DROP_EASE = [0.22, 1, 0.36, 1];
// opacity + transform only: a CSS filter here (even blur(0)) sits on the parent of the glass bar's
// backdrop-filter and forces the browser to re-paint it every frame
const drop = (revealed, delay = 0) => ({
  initial: { opacity: 0, y: -36 },
  animate: revealed ? { opacity: 1, y: 0 } : { opacity: 0, y: -36 },
  transition: { duration: 0.68, delay, ease: DROP_EASE },
});

/* ───────────────────────── Services dropdown ─────────────────────────
   Feel: spring open from the tab, items fade up one after another, and one glass highlight
   glides between items as you hover (layoutId), instead of each item flashing its own background.
   Perf: opacity/transform only on animated parents (no filter), no backdrop-filter on the 10 icon
   tiles (a blur inside a blurred panel costs a lot and Chrome often shows it flat anyway), and the
   cursor light is moved with CSS variables – no React re-render per mouse move. */
const MENU_SPRING = { type: "spring", stiffness: 420, damping: 34, mass: 0.8 };

const PILL_SPRING = { type: "spring", stiffness: 520, damping: 40, mass: 0.7 };

// no scale here: a scaled layer (with will-change) rasterises the text at the wrong size, which made the
// menu labels look blurry. Opacity + a small slide only, and the transform is cleared once it lands.
const menuVariants = {
  hidden: { opacity: 0, y: 12 },
  show: {
    opacity: 1,
    y: 0,
    transition: MENU_SPRING,
  },
  exit: { opacity: 0, y: 8, transition: { duration: 0.18, ease: [0.4, 0, 1, 1] } },
};

/* the same text roll as the navbar tabs (Home, About, Services …): on hover the label rolls up and the
   same words rise in from below */
function MenuRoll({ children, className = "" }) {
  return (
    <span className={`ct-roll ${className}`}>
      <span className="ct-roll-a">{children}</span>
      <span className="ct-roll-b" aria-hidden="true">
        {children}
      </span>
    </span>
  );
}


/* Services mega menu: hover "Services" → the three folders on the left; hover a folder → its services on the
   right (the first folder is shown to start with). Clicking a service opens its page; "View all" (or clicking the
   Services tab itself) opens /services. */
const CAT_ICONS = { megaphone: Megaphone, palette: Palette, code: Code2 };

function ServicesMenu({ open, isLight = false, onClose, onKeepOpen, onLeave }) {
  const [catSlug, setCatSlug] = useState(HUB_CATEGORIES[0].slug);
  const lightRef = useRef(null);
  const cat = HUB_CATEGORIES.find((c) => c.slug === catSlug) || HUB_CATEGORIES[0];

  useEffect(() => {
    if (!open) setCatSlug(HUB_CATEGORIES[0].slug);
  }, [open]);

  const onPointerMove = (e) => {
    const el = lightRef.current;
    if (!el) return;
    const r = el.getBoundingClientRect();
    el.style.setProperty("--mx", `${e.clientX - r.left}px`);
    el.style.setProperty("--my", `${e.clientY - r.top}px`);
    el.style.setProperty("--mo", "1");
  };

  // from the menu: the page pops out of the clicked item (same grow as the About button)
  const go = (path, el) => {
    if (el) setNavRect(el);
    onClose();
    navigate(path, { shutter: true });
  };

  const ink = isLight ? "text-[#121110]" : "text-white";
  const mute = isLight ? "text-[#4c4841]" : "text-white/55";

  return (
    <div
      className="pointer-events-none absolute left-1/2 top-full w-[min(720px,calc(100vw-3rem))] -translate-x-1/2"
      onMouseEnter={onKeepOpen}
      onMouseLeave={onLeave}
    >
      <MotionConfig reducedMotion="user">
        <AnimatePresence>
          {open && (
            <motion.div
              key="services-menu"
              initial={menuVariants.hidden}
              animate={menuVariants.show}
              exit={menuVariants.exit}
              className={`ct-smenu ${isLight ? "ct-smenu--light" : ""} pointer-events-auto pt-3`}
            >
              <LiquidGlass
                variant="clear"
                tone={isLight ? "light" : "dark"}
                radius={26}
                bezel={28}
                refraction={1.35}
                dispersion={0.12}
                blur={isLight ? 14 : 10}
                style={
                  isLight
                    ? {
                        "--fd-lg-fill": "rgba(246, 243, 236, 0.96)",
                        "--fd-lg-sat": "1.35",
                        "--fd-lg-bright": "1.02",
                        "--fd-lg-spec-o": "0.55",
                        "--fd-lg-shadow":
                          "0 26px 60px -16px rgba(18, 17, 16, 0.3), 0 8px 20px -10px rgba(18, 17, 16, 0.16), inset 0 1px 0 rgba(255, 255, 255, 0.95), inset 0 0 0 1px rgba(18, 17, 16, 0.14)",
                      }
                    : {
                        "--fd-lg-fill": "rgba(10, 14, 22, 0.9)",
                        "--fd-lg-sat": "1.6",
                        "--fd-lg-bright": "1.06",
                        "--fd-lg-spec-o": "0.95",
                        "--fd-lg-shadow":
                          "0 30px 70px -18px rgba(0, 0, 0, 0.78), 0 8px 24px -12px rgba(0, 0, 0, 0.55), inset 0 1px 0 rgba(255, 255, 255, 0.35), inset 0 0 0 1px rgba(255, 255, 255, 0.12)",
                      }
                }
              >
                <div
                  ref={lightRef}
                  onPointerMove={onPointerMove}
                  onPointerLeave={() => lightRef.current?.style.setProperty("--mo", "0")}
                  className="relative grid grid-cols-[230px_1fr] gap-2 overflow-hidden rounded-[26px] p-3"
                >
                  <span
                    aria-hidden="true"
                    className="pointer-events-none absolute inset-0 rounded-[inherit] transition-opacity duration-500"
                    style={{
                      opacity: "var(--mo, 0)",
                      background: isLight
                        ? "radial-gradient(380px circle at var(--mx, 50%) var(--my, 0%), rgba(10,132,255,0.08), transparent 65%)"
                        : "radial-gradient(380px circle at var(--mx, 50%) var(--my, 0%), rgba(140,198,255,0.1), transparent 65%)",
                    }}
                  />

                  {/* left: the three folders */}
                  <div className="relative flex flex-col gap-1" role="menu" aria-label="Service folders">
                    {HUB_CATEGORIES.map((c, ci) => {
                      const Icon = CAT_ICONS[c.icon] || Sparkles;
                      const on = c.slug === cat.slug;
                      return (
                        <motion.button
                          key={c.slug}
                          // own animation (not handed down from the panel): a quick hover in/out could leave
                          // the handed-down state stuck on "hidden" – the folder list showed up empty
                          initial={{ opacity: 0, y: 8 }}
                          animate={{ opacity: 1, y: 0, transition: { duration: 0.32, delay: 0.04 + ci * 0.035, ease: DROP_EASE } }}
                          type="button"
                          role="menuitem"
                          aria-haspopup="true"
                          aria-expanded={on}
                          onPointerEnter={() => setCatSlug(c.slug)}
                          onFocus={() => setCatSlug(c.slug)}
                          onClick={(e) => go(c.path, e.currentTarget)}
                          className="group relative flex cursor-pointer items-center gap-3 rounded-2xl px-3 py-3 text-left outline-none focus-visible:ring-1 focus-visible:ring-[#0A84FF]/60"
                        >
                          {on && (
                            <motion.span
                              layoutId="services-cat-pill"
                              transition={PILL_SPRING}
                              aria-hidden="true"
                              className={
                                isLight
                                  ? "absolute inset-0 rounded-2xl bg-[#121110]/[0.07] shadow-[inset_0_0_0_1px_rgba(18,17,16,0.12)]"
                                  : "absolute inset-0 rounded-2xl bg-[linear-gradient(180deg,rgba(255,255,255,0.13),rgba(255,255,255,0.05))] shadow-[inset_0_1px_0_rgba(255,255,255,0.22),inset_0_0_0_1px_rgba(255,255,255,0.09)]"
                              }
                            />
                          )}
                          <span
                            className="relative flex h-9 w-9 shrink-0 items-center justify-center rounded-xl"
                            style={{ background: `color-mix(in srgb, ${c.color} 20%, transparent)`, color: c.color }}
                          >
                            <Icon className="h-[18px] w-[18px]" strokeWidth={2} />
                          </span>
                          <span className="relative min-w-0 flex-1">
                            <MenuRoll className={`ct-smenu-txt ${ink}`}>{c.name}</MenuRoll>
                            <span className={`mt-0.5 block text-[11px] uppercase tracking-[0.12em] ${mute}`}>
                              {String(c.services.length).padStart(2, "0")} services
                            </span>
                          </span>
                          <ChevronRight
                            className={`relative h-4 w-4 transition-transform duration-300 ${on ? "translate-x-0.5 opacity-100" : "opacity-40"} ${ink}`}
                            strokeWidth={2.2}
                          />
                        </motion.button>
                      );
                    })}
                    <button
                      type="button"
                      onClick={(e) => go("/service", e.currentTarget)}
                      className="group relative mt-auto flex cursor-pointer items-center justify-between rounded-2xl bg-[#0A84FF] px-3.5 py-3 text-white shadow-[0_12px_24px_-14px_rgba(10,132,255,0.9)] transition-[box-shadow,background-color] duration-200 hover:bg-[#1a8fff]"
                    >
                      <MenuRoll className="ct-smenu-txt ct-smenu-txt--btn">View all services</MenuRoll>
                      <ArrowUpRight className="h-4 w-4" strokeWidth={2.2} />
                    </button>
                  </div>

                  {/* right: the services in the hovered folder */}
                  <div
                    className={`relative rounded-2xl p-2 ${isLight ? "bg-[#121110]/[0.035]" : "bg-white/[0.035]"}`}
                    role="menu"
                    aria-label={`${cat.name} services`}
                  >
                    {/* keyed swap without an exit wait (mode="wait" could get stuck blank on fast hovers) */}
                      <motion.div
                        key={cat.slug}
                        initial={{ opacity: 0, x: 10 }}
                        animate={{ opacity: 1, x: 0, transition: { duration: 0.26, ease: DROP_EASE } }}
                        className="grid grid-cols-2 gap-1"
                      >
                        {cat.services.map((sv) => (
                          <button
                            key={sv.name}
                            type="button"
                            role="menuitem"
                            onClick={(e) => go(sv.path, e.currentTarget)}
                            className={`group flex cursor-pointer items-center gap-2.5 rounded-xl px-2 py-1.5 text-left outline-none transition-colors duration-200 focus-visible:ring-1 focus-visible:ring-[#0A84FF]/60 ${
                              isLight ? "hover:bg-[#121110]/[0.06]" : "hover:bg-white/[0.07]"
                            }`}
                          >
                            <span className="relative h-9 w-11 shrink-0 overflow-hidden rounded-lg">
                              <img
                                src={sv.image}
                                alt=""
                                loading="lazy"
                                decoding="async"
                                className="h-full w-full object-cover transition-transform duration-500 group-hover:scale-110"
                              />
                            </span>
                            <MenuRoll className={`ct-smenu-txt min-w-0 ${ink}`}>{sv.name}</MenuRoll>
                          </button>
                        ))}
                      </motion.div>
                  </div>
                </div>
              </LiquidGlass>
            </motion.div>
          )}
        </AnimatePresence>
      </MotionConfig>
    </div>
  );
}

/* ───────────────────────── "Talk to Our Experts" form ─────────────────────────
   Glass dialog over a dimmed page. Submitting shows a thank-you state; connect `sendLead` to your mail /
   CRM endpoint (it receives the form fields) – until then nothing leaves the browser. */
const sendLead = async (data) => {
  // TODO: POST `data` to your lead endpoint, e.g. fetch("/api/lead", { method: "POST", body: JSON.stringify(data) })
  return data;
};

function ExpertModal({ open, submitted, onSubmitted, onClose }) {
  const [busy, setBusy] = useState(false);
  const firstField = useRef(null);

  useEffect(() => {
    if (!open) return undefined;
    // capture phase + stopPropagation: Esc closes only this form, not the inner page underneath it
    const onKey = (e) => {
      if (e.key !== "Escape") return;
      e.stopPropagation();
      onClose();
    };
    window.addEventListener("keydown", onKey, true);
    const t = setTimeout(() => firstField.current?.focus(), 350);
    return () => {
      clearTimeout(t);
      window.removeEventListener("keydown", onKey, true);
    };
  }, [open, onClose]);

  const onSubmit = async (e) => {
    e.preventDefault();
    setBusy(true);
    try {
      await sendLead(Object.fromEntries(new FormData(e.currentTarget)));
      onSubmitted();
    } finally {
      setBusy(false);
    }
  };

  const field =
    "w-full rounded-lg border border-white/15 bg-white/[0.06] px-3.5 py-3 text-[14px] text-white placeholder:text-white/40 outline-none transition-colors focus:border-[#0A84FF] focus:bg-white/[0.09]";

  if (typeof document === "undefined") return null;
  return createPortal(
    <AnimatePresence>
      {open && (
        <motion.div
          key="expert-modal"
          className="fixed inset-0 z-[9700] flex items-center justify-center p-4"
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0, transition: { duration: 0.25 } }}
        >
          <div className="absolute inset-0 bg-black/55 backdrop-blur-[6px]" onClick={onClose} />
          <motion.div
            role="dialog"
            aria-modal="true"
            aria-labelledby="ct-expert-title"
            data-lenis-prevent
            initial={{ opacity: 0, y: 24, scale: 0.96 }}
            animate={{ opacity: 1, y: 0, scale: 1, transition: MENU_SPRING }}
            exit={{ opacity: 0, y: 12, scale: 0.97, transition: { duration: 0.2 } }}
            className="ct-ultra-glass relative w-full max-w-[460px] max-h-[92svh] overflow-y-auto rounded-[22px] border border-white/20 p-6 sm:p-8 text-white"
          >
            <button
              type="button"
              aria-label="Close"
              onClick={onClose}
              className="absolute right-4 top-4 flex h-9 w-9 items-center justify-center rounded-lg bg-white/10 text-white transition-colors hover:bg-[#0A84FF]/30 cursor-pointer"
            >
              <X className="h-4 w-4" />
            </button>

            {submitted ? (
              <div className="py-8 text-center">
                <CheckCircle2 className="mx-auto h-12 w-12 text-[#5eb0ff]" strokeWidth={1.6} />
                <h2 id="ct-expert-title" className="mt-4 text-lg">Thank you!</h2>
                <p className="mt-2 text-[14px] leading-relaxed text-white/70">
                  Our growth team will reach out within one business day.
                </p>
                <button type="button" onClick={onClose} className="ct-btn ct-btn-primary mt-6 px-6 py-3 text-xs uppercase tracking-wider">
                  Done
                </button>
              </div>
            ) : (
              <>
                <p className="flex items-center gap-2 text-[12px] uppercase tracking-[0.16em] text-[#8cc6ff]">
                  <PhoneCall className="h-3.5 w-3.5" /> Free strategy call
                </p>
                <h2 id="ct-expert-title" className="mt-3 pr-10 text-xl leading-snug">
                  Talk to our experts
                </h2>
                <p className="mt-2 text-[13.5px] leading-relaxed text-white/65">
                  Tell us where you want to grow. We reply within one business day.
                </p>
                <form onSubmit={onSubmit} className="mt-6 grid gap-3">
                  <input ref={firstField} name="name" required autoComplete="name" placeholder="Your name" className={field} />
                  <input name="phone" type="tel" required autoComplete="tel" placeholder="Phone / WhatsApp" className={field} />
                  <input name="email" type="email" autoComplete="email" placeholder="Email (optional)" className={field} />
                  <select name="service" defaultValue="" className={`${field} appearance-none`}>
                    <option value="" className="bg-[#0b0f17]">What do you need help with?</option>
                    {HUB_CATEGORIES.map((c) => (
                      <optgroup key={c.slug} label={c.name} className="bg-[#0b0f17]">
                        {c.services.map((sv) => (
                          <option key={sv.name} value={sv.name} className="bg-[#0b0f17]">
                            {sv.name}
                          </option>
                        ))}
                      </optgroup>
                    ))}
                  </select>
                  <textarea name="message" rows={3} placeholder="A line about your business (optional)" className={`${field} resize-none`} />
                  <button type="submit" disabled={busy} className="ct-btn ct-btn-primary mt-1 w-full gap-2 px-6 py-3.5 text-xs uppercase tracking-wider">
                    <Send className="h-4 w-4" /> {busy ? "Sending…" : "Request my call"}
                  </button>
                </form>
              </>
            )}
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>,
    document.body
  );
}

export function Navbar({ isRevealed, logoLanded = true, activeTab, onTabChange, onLogoClick, onToggleTheme, theme = "light" }) {
  const [isExpertModalOpen, setIsExpertModalOpen] = useState(false);
  const [expertFormSubmitted, setExpertFormSubmitted] = useState(false);
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [servicesMenuOpen, setServicesMenuOpen] = useState(false);
  const [mobileServicesOpen, setMobileServicesOpen] = useState(false);
  const [mobileCat, setMobileCat] = useState(null);
  // True only when Day Mode is active AND the header is scrolled over a light (#E9E6DF) section
  const [onLightSurface, setOnLightSurface] = useState(false);
  // the day / dark switch (outside this bar on phones) wears the same glass tone as the tab bar
  useEffect(() => {
    document.documentElement.dataset.navTone = onLightSurface ? "light" : "dark";
  }, [onLightSurface]);
  const pathname = usePathname();

  useEffect(() => {
    if (theme === "dark") {
      setOnLightSurface(false);
      return undefined;
    }
    const isInnerPage = pathname.replace(/\/+$/, "") !== "";
    if (isInnerPage) {
      const syncInner = () => {
        const darkOverride = document.documentElement.dataset.navDarkOverride === "1";
        setOnLightSurface(theme === "light" && !darkOverride);
      };
      syncInner();
      window.addEventListener("clicktots:navsurface", syncInner);
      return () => window.removeEventListener("clicktots:navsurface", syncInner);
    }
    let lastSig = "";
    let lastLight = null;
    const probeY = 40;

    const checkSurface = (force = false) => {
      const y = Math.round(getScrollY() || window.scrollY || 0);
      const shutterEl = document.querySelector("[data-shutter-light]");
      const shutterLight = shutterEl?.getAttribute("data-shutter-light") === "1";
      const branchesEl = document.getElementById("c-branches");
      const branchesPaper = branchesEl?.dataset?.branchesPaper === "1";
      const sig = `${y}|${shutterLight ? 1 : 0}|${branchesPaper ? 1 : 0}`;
      if (!force && sig === lastSig) return;
      lastSig = sig;

      let darkHit = false;
      const darkSections = document.querySelectorAll('[data-nav-surface="dark"]');
      for (let i = 0; i < darkSections.length; i++) {
        const el = darkSections[i];
        // AboutReveal is covered by light ShutterTransition bars at the end of its track
        if (shutterLight && el.dataset.navSection === "about") continue;
        // BranchesMap is covered by light #E9E6DF exit ripple at the end of its track
        if (branchesPaper && el.id === "c-branches") continue;
        const r = el.getBoundingClientRect();
        if (r.top <= probeY && r.bottom >= probeY) {
          darkHit = true;
          break;
        }
      }
      // During the RocketJourney flight (after Testimonials panel leaves the top), space backdrop is dark
      if (!darkHit) {
        const testSec = document.getElementById("c-testimonials");
        if (testSec) {
          const tr = testSec.getBoundingClientRect();
          if (tr.top <= probeY && tr.bottom >= probeY) {
            const panel = testSec.querySelector(".soh-panel");
            if (panel) {
              const pr = panel.getBoundingClientRect();
              if (pr.bottom < probeY) darkHit = true;
            }
          }
        }
      }
      const nextLight = !darkHit;
      if (nextLight !== lastLight) {
        lastLight = nextLight;
        setOnLightSurface(nextLight);
      }
    };

    checkSurface(true);
    const t = setTimeout(() => checkSurface(true), 250);
    const off = onFrame(() => checkSurface(false));
    const onScroll = () => checkSurface(false);
    const onResize = () => checkSurface(true);
    window.addEventListener("scroll", onScroll, { passive: true });
    window.addEventListener("resize", onResize, { passive: true });
    return () => {
      clearTimeout(t);
      off();
      window.removeEventListener("scroll", onScroll);
      window.removeEventListener("resize", onResize);
    };
  }, [theme, pathname]);

  // page changed: close the Services dropdown
  useEffect(() => {
    setServicesMenuOpen(false);
  }, [pathname]);

  // The Services mega menu opens on hover (a short delay before closing lets the pointer travel into it);
  // Esc or a click anywhere outside closes it
  const menuWrapRef = useRef(null);
  const menuTimer = useRef(0);
  const openMenu = () => {
    clearTimeout(menuTimer.current);
    setServicesMenuOpen(true);
  };
  const closeMenuSoon = () => {
    clearTimeout(menuTimer.current);
    menuTimer.current = setTimeout(() => setServicesMenuOpen(false), 220);
  };
  useEffect(() => () => clearTimeout(menuTimer.current), []);
  useEffect(() => {
    if (!servicesMenuOpen) return undefined;
    const onKey = (e) => {
      if (e.key !== "Escape") return;
      e.stopPropagation(); // Esc closes only the menu, not the page underneath
      setServicesMenuOpen(false);
    };
    const onDown = (e) => {
      if (menuWrapRef.current && !menuWrapRef.current.contains(e.target)) setServicesMenuOpen(false);
    };
    window.addEventListener("keydown", onKey, true);
    document.addEventListener("pointerdown", onDown, true);
    return () => {
      window.removeEventListener("keydown", onKey, true);
      document.removeEventListener("pointerdown", onDown, true);
    };
  }, [servicesMenuOpen]);

  // While the page scrolls, the glass under the navbar changes every frame and its SVG refraction filter
  // (3 displacement passes) is re-computed each time – the biggest single cost on the page. During a scroll
  // it falls back to plain frosted blur; the refraction returns 160 ms after scrolling stops.
  const headerRef = useRef(null);
  useEffect(() => {
    if (typeof window !== "undefined" && window.innerWidth < 1024) return undefined;
    let t = 0;
    let on = false;
    let last = getScrollY();
    const off = onFrame(() => {
      const y = getScrollY();
      if (y === last) return;
      last = y;
      if (!on) {
        on = true;
        headerRef.current?.classList.add("is-scrolling");
      }
      clearTimeout(t);
      t = setTimeout(() => {
        on = false;
        headerRef.current?.classList.remove("is-scrolling");
      }, 160);
    });
    return () => {
      clearTimeout(t);
      off();
    };
  }, []);

  // drawer: Esc closes it; it also closes when the screen grows to desktop width
  useEffect(() => {
    if (!mobileMenuOpen) {
      setMobileServicesOpen(false);
      setMobileCat(null);
      return undefined;
    }
    // capture phase + stopPropagation: Esc closes only the drawer, not the inner page underneath it
    const onKey = (e) => {
      if (e.key !== "Escape") return;
      e.stopPropagation();
      setMobileMenuOpen(false);
    };
    const mq = window.matchMedia("(min-width: 1024px)");
    const onMq = () => mq.matches && setMobileMenuOpen(false);
    window.addEventListener("keydown", onKey, true);
    mq.addEventListener("change", onMq);
    return () => {
      window.removeEventListener("keydown", onKey, true);
      mq.removeEventListener("change", onMq);
    };
  }, [mobileMenuOpen]);

  // service pages ask for the form with this event
  useEffect(() => {
    const open = () => setIsExpertModalOpen(true);
    window.addEventListener("clicktots:talk", open);
    return () => window.removeEventListener("clicktots:talk", open);
  }, []);

  // Tabs: Home, About, Services, Projects, Case Study, Blogs, Career (pure text, no icons)
  const tabs = [
    { id: "home", label: "Home" },
    { id: "about", label: "About" },
    { id: "services", label: "Services" },
    { id: "projects", label: "Projects" },
    { id: "casestudy", label: "Case Study" },
    { id: "blogs", label: "Blogs" },
    { id: "career", label: "Career" },
  ];

  // Desktop bar only: "Services ⌄" – the chevron flips while the dropdown is open
  const desktopTabs = tabs.map((t) =>
    t.id !== "services"
      ? t
      : {
          ...t,
          label: (
            <span className="inline-flex items-center gap-1">
              Services
              <ChevronDown
                aria-hidden="true"
                strokeWidth={2.25}
                className={`h-3 w-3 opacity-70 transition-transform duration-300 ease-[cubic-bezier(0.22,1,0.36,1)] ${
                  servicesMenuOpen ? "rotate-180 opacity-100" : ""
                }`}
              />
            </span>
          ),
        }
  );

  return (
    <>
      <header
        ref={headerRef}
        // always fixed and visible on every page (no hide-on-scroll)
        className="ct-nav fixed top-0 inset-x-0 z-[9150] pointer-events-none px-4 sm:px-6 lg:pr-6 xl:px-8 pt-4 sm:pt-6"
      >
        <div className="relative max-w-7xl mx-auto flex items-center justify-between gap-2 xl:gap-4">
          {/* Left: Authentic Clicktots Logo (larger, drops in first) */}
          <motion.div {...drop(logoLanded, 0.08)} className="pointer-events-auto flex shrink-0 items-center">
            <a
              href="#"
              onClick={onLogoClick ? (e) => { e.preventDefault(); onLogoClick(); } : undefined}
              className="group flex items-center transition-transform duration-300 hover:scale-[1.03] active:scale-[0.98]"
              title="Clicktots Technologies"
            >
              <img
                id="nav-logo-img"
                src={onLightSurface ? "/assets/clicktots-logo.webp" : "/assets/clicktots-logo-dark.webp"}
                alt="Clicktots Technologies"
                width={150}
                height={50}
                decoding="sync"
                className={`h-10 sm:h-11 lg:h-9 xl:h-12 w-auto object-contain ${
                  onLightSurface
                    ? "lg:drop-shadow-[0_2px_10px_rgba(18,17,16,0.12)]"
                    : "lg:drop-shadow-[0_4px_16px_rgba(0,0,0,0.6)]"
                }`}
              />
            </a>
          </motion.div>

          {/* Center: iPhone liquid glass tab bar + Seed-style frosted glass Services dropdown (drops in second) */}
          <div
            ref={menuWrapRef}
            data-no-trail=""
            onMouseLeave={closeMenuSoon}
            className="pointer-events-none hidden lg:flex lg:flex-1 lg:justify-center xl:flex-none xl:absolute xl:left-1/2 xl:top-1/2 xl:-translate-x-1/2 xl:-translate-y-1/2 relative"
          >
            <motion.div
              {...drop(isRevealed, 0.24)}
              className="pointer-events-auto flex items-center justify-center"
            >
              <GlassTabBar
                tabs={desktopTabs}
                value={activeTab || "home"}
                onChange={(id) => {
                  // hover shows the mega menu; a click on "Services" opens the services page
                  // the new page pops out of the clicked tab
                  setNavRect(document.getElementById(`fd-gtab-${id}`));
                  setServicesMenuOpen(false);
                  onTabChange?.(id);
                }}
                onTabHover={(id) => {
                  if (id === "services") openMenu();
                  else setServicesMenuOpen(false);
                }}
                tone={onLightSurface ? "light" : "dark"}
                accent="#0A84FF"
              />
            </motion.div>

            <ServicesMenu
              open={servicesMenuOpen}
              isLight={onLightSurface}
              onClose={() => setServicesMenuOpen(false)}
              onKeepOpen={openMenu}
              onLeave={closeMenuSoon}
            />
          </div>

          {/* Right: Unified Brand Blue Box Button (drops in third) */}
          <motion.div {...drop(isRevealed, 0.4)} className="pointer-events-auto hidden lg:flex shrink-0 items-center gap-3 xl:gap-4">
            {/* same look as every other button on the site (e.g. "Read blog"): blue box, label + arrow */}
            <button
              type="button"
              onClick={() => setIsExpertModalOpen(true)}
              className="ct-btn ct-btn-primary ct-nav-cta"
            >
              Talk to Our Experts
              <ArrowUpRight className="h-3.5 w-3.5 xl:h-4 xl:w-4" strokeWidth={2.2} aria-hidden="true" />
            </button>
            {/* day / dark switch (sun | moon), after the expert button; wide screens: in the top-right corner */}
            <ThemeButton theme={theme} onToggle={onToggleTheme} className="ct-switch-inline" />
          </motion.div>
        </div>

        {/* wide screens: the day / dark switch sits in the top-right corner of the screen */}
        <div className="ct-switch-corner pointer-events-auto hidden min-[1440px]:flex">
          <ThemeButton theme={theme} onToggle={onToggleTheme} />
        </div>

        {/* Mobile/Tablet Menu Icon (drops in with right CTA) */}
        <motion.div {...drop(isRevealed, 0.36)} className="lg:hidden pointer-events-auto absolute right-4 sm:right-8 top-4 sm:top-6">
          <button
            type="button"
            aria-label="Open navigation menu"
            aria-expanded={mobileMenuOpen}
            onClick={() => setMobileMenuOpen(true)}
            className={`ct-menu-btn flex h-10 w-10 items-center justify-center rounded-[8px] border transition-colors cursor-pointer ${
              onLightSurface
                ? "border-[#121110]/20 bg-[#f6f3ec]/92 text-[#121110] shadow-[inset_0_1px_0_rgba(255,255,255,0.9),0_6px_18px_-6px_rgba(18,17,16,0.28)] hover:bg-white"
                : "border-white/25 bg-[#0c111b]/85 text-white shadow-[inset_0_1px_0_rgba(255,255,255,0.28),0_6px_18px_-6px_rgba(0,0,0,0.6)] hover:bg-[#162032]/90"
            }`}
          >
            <Menu className="h-5 w-5" />
          </button>
        </motion.div>

      </header>

      {/* Mobile/Tablet drawer: portalled to <body> – inside the header a fixed element was clipped to the bar */}
      {typeof document !== "undefined" && createPortal(
        <AnimatePresence>
          {mobileMenuOpen && (
            <div className="fixed inset-0 z-[9500] lg:hidden pointer-events-auto" data-lenis-prevent>
              <motion.div
                initial={{ opacity: 0 }}
                animate={{ opacity: 1, transition: { duration: 0.5, ease: [0.22, 1, 0.36, 1] } }}
                exit={{ opacity: 0, transition: { duration: 0.35, ease: [0.4, 0, 0.2, 1] } }}
                onClick={() => setMobileMenuOpen(false)}
                className="absolute inset-0 bg-black/40 backdrop-blur-[4px]"
              />
              <motion.aside
                initial={{ x: "104%", opacity: 0.6 }}
                animate={{ x: 0, opacity: 1, transition: { type: "spring", stiffness: 210, damping: 30, mass: 0.9 } }}
                exit={{ x: "104%", opacity: 0.6, transition: { duration: 0.42, ease: [0.4, 0, 0.2, 1] } }}
                className="ct-drawer ct-ultra-glass absolute right-0 top-0 bottom-0 w-1/2 min-w-[200px] max-w-[380px] flex flex-col overflow-y-auto overscroll-contain will-change-transform"
                style={{
                  paddingTop: "max(1.25rem, env(safe-area-inset-top))",
                  paddingBottom: "max(1.25rem, env(safe-area-inset-bottom))",
                  paddingLeft: "1rem",
                  paddingRight: "max(1rem, env(safe-area-inset-right))",
                }}
              >
                <div className="flex items-center justify-between gap-2 pb-4 border-b border-white/10">
                  <img src="/assets/clicktots-logo-dark.webp" alt="Clicktots" width="120" height="28" className="h-6 sm:h-7 w-auto min-w-0 object-contain" />
                  <button
                    type="button"
                    aria-label="Close navigation menu"
                    onClick={() => setMobileMenuOpen(false)}
                    className="flex h-9 w-9 items-center justify-center rounded-lg bg-white/10 text-white [@media(pointer:fine)]:hover:bg-[#0A84FF]/30 cursor-pointer transition-colors"
                  >
                    <X className="h-4 w-4" />
                  </button>
                </div>
                <nav className="mt-4 flex flex-1 flex-col gap-1.5" aria-label="Mobile">
                  {tabs.map((tab, ti) => {
                    const isActive = (activeTab || "home") === tab.id;
                    const isServices = tab.id === "services";
                    return (
                      <motion.div
                        key={tab.id}
                        initial={{ opacity: 0, x: 28 }}
                        animate={{ opacity: 1, x: 0, transition: { delay: 0.12 + ti * 0.05, duration: 0.55, ease: [0.22, 1, 0.36, 1] } }}
                        exit={{ opacity: 0, x: 16, transition: { duration: 0.18 } }}
                      >
                        <button
                          type="button"
                          aria-expanded={isServices ? mobileServicesOpen : undefined}
                          aria-controls={isServices ? "ct-m-services" : undefined}
                          onClick={(e) => {
                            // Services opens its list of services right here (like the desktop dropdown)
                            if (isServices) return setMobileServicesOpen((v) => !v);
                            setNavRect(e.currentTarget);
                            setMobileMenuOpen(false);
                            onTabChange?.(tab.id);
                          }}
                          className={`flex w-full items-center justify-between px-3 py-2.5 min-h-[40px] rounded-xl text-[12px] sm:text-xs font-bold uppercase tracking-wider transition-colors cursor-pointer ${
                            isActive || (isServices && mobileServicesOpen)
                              ? "bg-[#0A84FF]/20 text-[#8cc6ff] border border-[#0A84FF]/45 shadow-[inset_0_1px_0_rgba(255,255,255,0.18)]"
                              : "text-white/85 [@media(pointer:fine)]:hover:bg-[#0A84FF]/15 [@media(pointer:fine)]:hover:text-white border border-transparent"
                          }`}
                        >
                          {tab.label}
                          {isServices && (
                            <ChevronDown
                              aria-hidden="true"
                              strokeWidth={2.25}
                              className={`h-4 w-4 transition-transform duration-300 ${mobileServicesOpen ? "rotate-180" : ""}`}
                            />
                          )}
                        </button>
                        {isServices && (
                          <AnimatePresence initial={false}>
                            {mobileServicesOpen && (
                              <motion.ul
                                id="ct-m-services"
                                key="m-services"
                                initial={{ height: 0, opacity: 0 }}
                                animate={{ height: "auto", opacity: 1, transition: { duration: 0.42, ease: DROP_EASE } }}
                                exit={{ height: 0, opacity: 0, transition: { duration: 0.28, ease: [0.4, 0, 0.2, 1] } }}
                                className="overflow-hidden"
                              >
                                <div className="mt-1.5 mb-1 rounded-2xl border border-white/10 bg-white/[0.04] p-1.5 shadow-[inset_0_1px_0_rgba(255,255,255,0.12)]">
                                  {/* the three folders: same look as the other menu items; a tap opens that folder's
                                      card strip (/service/marketing …) – its services are chosen there, not in this menu */}
                                  {HUB_CATEGORIES.map((c, ci) => (
                                    <motion.li
                                      key={c.slug}
                                      initial={{ opacity: 0, y: 6 }}
                                      animate={{ opacity: 1, y: 0, transition: { delay: 0.04 + ci * 0.04, duration: 0.32, ease: DROP_EASE } }}
                                    >
                                      <button
                                        type="button"
                                        onClick={(e) => {
                                          setNavRect(e.currentTarget);
                                          setMobileMenuOpen(false);
                                          navigate(c.path, { shutter: true });
                                        }}
                                        className="flex w-full min-h-[40px] cursor-pointer items-center justify-between gap-1.5 rounded-xl border border-transparent pl-3 pr-2 py-2.5 text-left text-[12px] sm:text-xs font-bold uppercase tracking-wide text-white/85 transition-colors [@media(pointer:fine)]:hover:bg-[#0A84FF]/15 [@media(pointer:fine)]:hover:text-white"
                                      >
                                        <span className="min-w-0">{c.name}</span>
                                        <ArrowUpRight aria-hidden="true" className="h-3.5 w-3.5 shrink-0 text-white/50" />
                                      </button>
                                    </motion.li>
                                  ))}
                                  <li>
                                    <button
                                      type="button"
                                      onClick={(e) => {
                                        setNavRect(e.currentTarget);
                                        setMobileMenuOpen(false);
                                        navigate("/service", { shutter: true });
                                      }}
                                      className="mt-1 flex w-full cursor-pointer items-center justify-between rounded-xl bg-[#0A84FF] px-3 py-2.5 text-[12px] font-bold uppercase tracking-wider text-white"
                                    >
                                      View all services <ArrowUpRight className="h-3.5 w-3.5" />
                                    </button>
                                  </li>
                                </div>
                              </motion.ul>
                            )}
                          </AnimatePresence>
                        )}
                      </motion.div>
                    );
                  })}
                </nav>

                {/* same brand-blue button as the desktop bar */}
                <button
                  type="button"
                  onClick={() => {
                    setMobileMenuOpen(false);
                    setIsExpertModalOpen(true);
                  }}
                  className="ct-btn ct-btn-primary mt-6 w-full shrink-0 gap-2 px-4 py-3 text-[12px]"
                >
                  Talk to Our Experts
                  <ArrowUpRight className="h-3.5 w-3.5" strokeWidth={2.2} aria-hidden="true" />
                </button>
              </motion.aside>
            </div>
          )}
        </AnimatePresence>,
        document.body
      )}

      {/* "Talk to Our Experts" form (opened by every expert button on the site via the clicktots:talk event) */}
      <ExpertModal
        open={isExpertModalOpen}
        submitted={expertFormSubmitted}
        onSubmitted={() => setExpertFormSubmitted(true)}
        onClose={() => {
          setIsExpertModalOpen(false);
          setTimeout(() => setExpertFormSubmitted(false), 400);
        }}
      />
    </>
  );
}