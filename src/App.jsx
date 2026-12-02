// Purpose: Compose the home page sections and coordinate navigation, shared scrolling, and service overlays.
import { useState, useCallback, useEffect, useRef, lazy, Suspense, startTransition } from "react";
import { Navbar } from "@/components/Navbar/Navbar";
import { Earthrise } from "@/pages/Earthrise/Earthrise";
import { useReducedMotion } from "@/hooks/useReducedMotion";
import { useTextFade } from "@/hooks/useTextFade";
import useSiteTheme from "@/hooks/useSiteTheme";
import CursorTrail from "@/components/CursorTrail/CursorTrail";
import { PERF } from "@/lib/perf";
import SiteThemeToggle from "@/components/ThemeToggle/SiteThemeToggle";
import ScrollTop from "@/components/ScrollTop/ScrollTop";
import ScrollRail from "@/components/ScrollRail/ScrollRail";
import { startScroll, scrollToTarget, jumpTo } from "@/lib/scroll";
import { usePathname, useLocation, useNavState, getQuery, navigate } from "@/lib/router";
import { resolveServiceUrl } from "@/pages/Services/serviceRoutes";
import { findHubCategory } from "@/pages/ServicesHub/servicesHubData";
import { scrollPageToTop } from "@/lib/pageScroll";

const REST_H_KEY = "ct-home-rest-h";
const REST_VH_GUESS = 13; // first visit only: rough height of the home sections, in viewport heights
const loadHomeRest = () => import("./HomeRest");
const HomeRest = lazy(loadHomeRest);

// Inner pages are separate chunks (prefetched while idle after interaction, never during initial load).
const loaders = {
  service: () => import("@/pages/Services/ServiceOverlay"),
  blog: () => import("@/pages/Blog/BlogOverlay"),
  career: () => import("@/pages/Career/CareerOverlay"),
  case: () => import("@/pages/CaseStudy/CaseStudyOverlay"),
  hub: () => import("@/pages/ServicesHub/ServicesHubOverlay"),
};
const ServiceOverlay = lazy(loaders.service);
const BlogOverlay = lazy(loaders.blog);
const CareerOverlay = lazy(loaders.career);
const CaseStudyOverlay = lazy(loaders.case);
const ServicesHubOverlay = lazy(loaders.hub);

// Route table: "/<base>" and "/<base>/<slug>" for every shutter-style inner page.
const ROUTES = [
  { id: "blogs", base: "blog", re: /^\/blog(?:\/([^/]+))?$/i, title: "Blog" },
  { id: "career", base: "career", re: /^\/career(?:\/([^/]+))?$/i, title: "Careers" },
  { id: "casestudy", base: "case-study", re: /^\/case-study(?:\/([^/]+))?$/i, title: "Case Study" },
];
const ROUTE_BY_ID = Object.fromEntries(ROUTES.map((r) => [r.id, r]));
const idle =
  typeof window !== "undefined" && window.requestIdleCallback
    ? (f) => window.requestIdleCallback(f, { timeout: 6000 })
    : (f) => setTimeout(f, 3000);

/** Stays true once `open` has been true, so a lazy overlay remains mounted for its closing animation. */
function useEverOpen(open) {
  const [ever, setEver] = useState(open);
  if (open && !ever) setEver(true);
  return ever || open;
}

function HomePage() {
  const [revealed, setRevealed] = useState(false);
  useEffect(() => {
    const t = setTimeout(() => setRevealed(true), 120);
    return () => clearTimeout(t);
  }, []);
  const reduced = useReducedMotion();
  const [theme, toggleTheme] = useSiteTheme();
  useTextFade(reduced);

  // Mount below-the-fold chunk on first user scroll/interaction or deep-link (keeps initial LCP & main thread ultra-fast)
  const [restReady, setRestReady] = useState(false);
  useEffect(() => {
    let done = false;
    const EVENTS = ["scroll", "wheel", "touchstart", "keydown", "pointerdown"];
    const go = (urgent) => {
      if (done) return;
      done = true;
      EVENTS.forEach((e) => window.removeEventListener(e, now));
      if (urgent) setRestReady(true);
      else startTransition(() => setRestReady(true));
    };
    const now = () => go(true);
    if (
      window.scrollY > 10 ||
      window.location.hash ||
      window.location.pathname.replace(/\/+$/, "") !== ""
    ) {
      go(true);
      return undefined;
    }
    EVENTS.forEach((e) => window.addEventListener(e, now, { passive: true }));
    return () => {
      EVENTS.forEach((e) => window.removeEventListener(e, now));
    };
  }, []);

  // Scrollbar stability: the below-the-fold sections mount on first scroll, which made the page suddenly much
  // taller (big scrollbar thumb → small after a little scroll). Until they mount, an empty spacer of the
  // same height (remembered from the last visit, estimated the first time) holds the page height steady.
  const spacerRef = useRef(null);
  const baseHeight = useRef(0);
  const [spacerH] = useState(() => {
    try {
      const saved = Number(window.sessionStorage.getItem(REST_H_KEY) || window.localStorage.getItem(REST_H_KEY));
      if (saved > 500) return saved;
    } catch {
      /* storage blocked – use the estimate */
    }
    return Math.round(window.innerHeight * REST_VH_GUESS);
  });
  useEffect(() => {
    if (!restReady && spacerRef.current) {
      baseHeight.current = document.documentElement.scrollHeight - spacerRef.current.offsetHeight;
    }
  }, [restReady]);
  useEffect(() => {
    if (!restReady) return undefined;
    // once the sections have laid out, remember their real height for next time
    const t = setTimeout(() => {
      const h = Math.round(document.documentElement.scrollHeight - baseHeight.current);
      if (baseHeight.current > 0 && h > 500) {
        try {
          window.localStorage.setItem(REST_H_KEY, String(h));
        } catch {
          /* ignore */
        }
      }
    }, 4000);
    return () => clearTimeout(t);
  }, [restReady]);

  const pathname = usePathname();
  useLocation(); // re-render on ?query changes too (/service?category=…)
  const hubCatState = useNavState("hubCat"); // the open folder kept in history state (the URL stays /service)
  const svcUrl = resolveServiceUrl(pathname);
  const service = svcUrl?.kind === "service" ? svcUrl.service : null;
  // old / alias service URLs (/services, /services/<x>, /service-seo, /SEO, /Marketing …) → the new address
  useEffect(() => {
    if (svcUrl?.kind === "redirect") navigate(svcUrl.to, { replace: true });
  }, [svcUrl]);

  const route = svcUrl ? null : ROUTES.find((r) => r.re.test(pathname)) || null;
  const routeSlug = route ? pathname.match(route.re)[1] || null : null;
  const blogOpen = route?.id === "blogs";
  const careerOpen = route?.id === "career";
  const caseStudyOpen = route?.id === "casestudy";
  const hubRoute = svcUrl?.kind === "hub";
  // which folder is open: it is in the path now (/service/marketing); older ?category= links are redirected
  const hubCat = hubRoute ? svcUrl.category || hubCatState || null : null;
  const legacyCat = hubRoute ? getQuery("category") : null;
  useEffect(() => {
    if (legacyCat) navigate(findHubCategory(legacyCat)?.path || "/service", { replace: true });
  }, [legacyCat]);

  // A service opened from the services page opens ON TOP of it: the services page stays open underneath,
  // so closing the service (Esc / back) lands on the same open folder.
  const hubKeep = useRef(false);
  const hubWasOpen = useRef(false);
  const lastHubCat = useRef(null);
  if (hubRoute) lastHubCat.current = hubCat;
  if (service && hubWasOpen.current) hubKeep.current = true;
  // a service page closing back onto its (still open) services folder shrinks away instead of waiting
  const serviceBackToHub = !service && hubKeep.current;
  if (!service) hubKeep.current = false;
  const hubOpen = hubRoute || (!!service && hubKeep.current);
  hubWasOpen.current = hubOpen;

  const closeOverlay = useCallback(() => navigate("/"), []);
  // closing a service opened from a folder goes back to that same folder
  // (when the folder is the entry right below, step back to it so history does not grow a loop)
  const closeService = useCallback(() => {
    if (hubKeep.current && window.history.state?.ctFromHub) window.history.back();
    else if (hubKeep.current) navigate(findHubCategory(lastHubCat.current)?.path || "/service");
    else navigate("/");
  }, []);
  const serviceMounted = useEverOpen(!!service);
  const blogMounted = useEverOpen(blogOpen);
  const careerMounted = useEverOpen(careerOpen);
  const caseMounted = useEverOpen(caseStudyOpen);
  const hubMounted = useEverOpen(hubOpen);

  // Warm inner-page chunks only after first user interaction
  useEffect(() => {
    const EVENTS = ["wheel", "touchstart", "pointerdown", "keydown"];
    const warm = () => {
      EVENTS.forEach((e) => window.removeEventListener(e, warm));
      idle(() => Object.values(loaders).forEach((load) => load()));
    };
    EVENTS.forEach((e) => window.addEventListener(e, warm, { passive: true }));
    return () => {
      EVENTS.forEach((e) => window.removeEventListener(e, warm));
    };
  }, []);

  // One rAF loop + smooth scroll for the whole page
  useEffect(() => startScroll(reduced), [reduced]);

  useEffect(() => {
    const base = "Clicktots Technologies";
    document.title = service
      ? `${service.name} · ${base}`
      : route
        ? `${route.title} · ${base}`
        : `${base} · AI-Powered Digital Marketing Agency in Chennai`;
  }, [service, route]);

  // sibling / next service: replaces the entry, keeping its "opened from the folder" mark
  const openService = useCallback(
    (path) => navigate(path, { replace: true, state: window.history.state?.ctFromHub ? { ctFromHub: true } : null }),
    []
  );

  // The active nav tab always comes from the URL (so browser back / forward keep it right),
  // and on the home page from where the user is scrolled.
  // On the home page the pill stays on "Home" the whole way down (it used to jump to "Services" while the
  // services ring was on screen); "Services" is lit only on a service page.
  const activeTab = service || hubRoute
    ? "services"
    : route
      ? route.id
      : /^\/projects/i.test(pathname)
        ? "projects"
        : /^\/about/i.test(pathname)
          ? "about"
          : "home";

  const handleTabChange = useCallback((id) => {
    const onHome = window.location.pathname.replace(/\/+$/, "") === "";
    // already on this tab's page (e.g. "Projects" while at the bottom of the projects page):
    // glide that page back to its beginning instead of doing nothing
    const TAB_PATH = { about: "/about", services: "/service", projects: "/projects" };
    const tabPath = TAB_PATH[id] || (ROUTE_BY_ID[id] ? `/${ROUTE_BY_ID[id].base}` : null);
    if (tabPath && window.location.pathname.replace(/\/+$/, "").toLowerCase() === tabPath) {
      scrollPageToTop();
      return;
    }
    // Leaving an inner page for a spot on the home page: put the home page in place right away (it is hidden
    // behind the inner page, so the jump is invisible), then close the inner page. Before, the home page was
    // scrolled only after the inner page had gone, and that scroll was lost – "Home" left you at Services.
    const homeAt = (getY, fallback) => {
      const y = getY();
      if (onHome && y != null) return fallback();
      if (!onHome) {
        if (y != null) jumpTo(y);
        navigate("/", { shutter: true }); // the page shrinks back into the clicked Home tab
      }
      if (y == null) {
        // section not on the page yet: scroll once it is (scrollToTarget waits for the inner page to close)
        // wait until the section exists AND has stopped moving (the lazy sections above it are still
        // laying out right after they mount, so an early target lands too high on the page)
        const t0 = performance.now();
        let prev = null;
        const retry = () => {
          const cur = getY();
          const stable = cur != null && prev != null && Math.abs(cur - prev) < 2;
          if (stable || performance.now() - t0 > 4000) return fallback();
          prev = cur;
          setTimeout(retry, 150);
        };
        setTimeout(retry, 150);
      }
    };
    if (id === "home") homeAt(() => 0, () => scrollToTarget(0));
    else if (id === "about") {
      setRestReady(true);
      navigate("/about", { shutter: true }); // from the navbar: the page pops out of the clicked tab
    } else if (id === "services") {
      // "Services" (navbar, footer, breadcrumbs) opens the services page with all three folders
      navigate("/service", { shutter: true });
    } else if (id === "projects") {
      setRestReady(true);
      navigate("/projects", { shutter: true });
    } else if (ROUTE_BY_ID[id]) navigate(`/${ROUTE_BY_ID[id].base}`, { shutter: true });
  }, []);

  // breadcrumbs on inner pages navigate exactly like the navbar tabs
  useEffect(() => {
    const onTab = (e) => e.detail && handleTabChange(e.detail);
    window.addEventListener("clicktots:nav-tab", onTab);
    return () => window.removeEventListener("clicktots:nav-tab", onTab);
  }, [handleTabChange]);

  return (
    <div className="relative min-h-screen bg-[#05070c] text-[#10291a] selection:bg-[#0a84ff] selection:text-white font-sans antialiased overflow-x-clip">
      {/* Navbar: shown immediately on first paint */}
      <Navbar
        isRevealed={revealed}
        logoLanded={revealed}
        activeTab={activeTab}
        onTabChange={handleTabChange}
        onLogoClick={() => handleTabChange("home")}
        onToggleTheme={toggleTheme}
        theme={theme}
      />

      {/* Day / Dark mode switch: one fixed button, same place on every page */}
      <SiteThemeToggle theme={theme} onToggle={toggleTheme} />

      {/* cursor trail: a short blue drawn line that follows the mouse – portalled to <body> so it shows over every page and layer */}
      {!PERF.coarse && <CursorTrail />}

      {/* Back-to-top: progress ring + arrow, same on every page */}
      <ScrollTop />

      {/* the site scrollbar: drawn inside the layout (square, brand blue), follows the page on top */}
      <ScrollRail />

      {/* Hero: Earthrise displays immediately on first paint with no intro screen */}
      <Earthrise />

      {restReady ? (
        <Suspense
          fallback={<div aria-hidden="true" style={{ height: spacerH, pointerEvents: "none" }} />}
        >
          <HomeRest reduced={reduced} theme={theme} />
        </Suspense>
      ) : (
        <div ref={spacerRef} aria-hidden="true" style={{ height: spacerH, pointerEvents: "none" }} />
      )}

      {serviceMounted && (
        <Suspense fallback={null}>
          <ServiceOverlay service={service} onClose={closeService} onNavigate={openService} backToHub={serviceBackToHub} />
        </Suspense>
      )}
      {blogMounted && (
        <Suspense fallback={null}>
          <BlogOverlay open={blogOpen} slug={routeSlug} onClose={closeOverlay} />
        </Suspense>
      )}
      {careerMounted && (
        <Suspense fallback={null}>
          <CareerOverlay open={careerOpen} slug={routeSlug} onClose={closeOverlay} />
        </Suspense>
      )}
      {hubMounted && (
        <Suspense fallback={null}>
          <ServicesHubOverlay
            open={hubOpen}
            slug={hubRoute ? hubCat : lastHubCat.current}
            covered={!!service}
            onClose={closeOverlay}
          />
        </Suspense>
      )}
      {caseMounted && (
        <Suspense fallback={null}>
          <CaseStudyOverlay open={caseStudyOpen} slug={routeSlug} onClose={closeOverlay} />
        </Suspense>
      )}
    </div>
  );
}

export default function App() {
  return <HomePage />;
}