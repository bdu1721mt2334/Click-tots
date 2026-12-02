// Purpose: The /service overlay – /service shows the three folders, /service/<folder> (e.g. /service/marketing) opens one.
//   Opens and closes with the same shutter bars as Blog / Career / Case Study. Inside: ServicesHub.
//   Back / forward restore the open folder; a shared /service/marketing link opens straight into it.
//   When a service card is clicked the service page opens ON TOP of this one (`covered`), so going back
//   from the service page lands on the same open folder.
import { useCallback, useEffect, useRef } from "react";
import { createPortal } from "react-dom";
import PageReveal from "@/components/PageReveal/PageReveal";
import { Z_BASE, Z_OPENING, Z_LEAVING } from "@/lib/pageReveal";
import { motion, useReducedMotion } from "motion/react";
import { useShutterStage } from "@/hooks/useShutterStage";
import Footer from "@/components/Footer/Footer";
import { useOverlayScroll } from "@/hooks/useOverlayScroll";
import { navigate } from "@/lib/router";
import PageBackground from "@/components/PageBackground/PageBackground";
import PageCrumbs, { HOME } from "@/components/PageCrumbs/PageCrumbs";
import useSiteTheme from "@/hooks/useSiteTheme";
import ServicesHub from "./ServicesHub";
import { findHubCategory } from "./servicesHubData";

const BAR_COUNT = 5;
const STAGGER = 0.09;
const BAR_DURATION = 0.6;
const BAR_EASE = [0.76, 0, 0.24, 1];
const BAR_COLOR = "#D2D2D2";

function HubContent({ category, covered, onClose, closeCategory }) {
  const scrollRef = useRef(null);
  const contentRef = useRef(null);
  const active = useRef(true);
  const [theme] = useSiteTheme();
  const isDark = theme === "dark";

  useOverlayScroll(scrollRef, contentRef);

  // the hero's frame loop rests while a folder is open or a service page covers this one
  active.current = !covered && !category;

  // a folder is open: the page underneath must not scroll. The strip already keeps the wheel from reaching
  // the smooth scroller, so only native scrolling is blocked here – Lenis is NOT stopped: stop()/start()
  // reset its position to 0 while the page sat lower, and scrolling up afterwards did nothing.
  useEffect(() => {
    const sc = scrollRef.current;
    if (!sc || !category) return undefined;
    const keep = sc.scrollTop;
    sc.style.overflowY = "hidden";
    return () => {
      sc.style.overflowY = "";
      if (Math.abs(sc.scrollTop - keep) > 1) sc.scrollTop = keep;
      sc.__lenis?.scrollTo?.(sc.scrollTop, { immediate: true, force: true }); // keep Lenis in step with the page
    };
  }, [category]);

  // opening a folder does not change the URL (/service): the folder is kept in this history entry's state,
  // so the browser's back button closes it again and closing a service opened from it returns here
  const openCategory = useCallback(
    (cat) => {
      // the history entry itself remembers it was opened from the folders page (not a ref that can go stale)
      navigate(cat.path, { state: { ctFolderFromHub: true } }); // /service/marketing
    },
    []
  );

  return (
    <div className={`absolute inset-0 transition-colors duration-300 ${isDark ? "text-white" : "text-[#121110]"}`}>
      <PageBackground theme={theme} scrollRef={scrollRef} />
      <div ref={scrollRef} data-lenis-prevent className="absolute inset-0 overflow-x-hidden overflow-y-auto overscroll-contain">
        {/* inside an open folder the page has been scrolled down to the folders, so the path is pinned under
            the navbar there (Home / Services / Digital Marketing); on the folders page it scrolls with the page */}
        <PageCrumbs
          pinned={!!category}
          items={
            category
              ? [HOME, { label: "Services", onClick: closeCategory }, { label: category.name }] // Home / Services / Digital Marketing
              : [HOME, { label: "Services" }]
          }
        />
        <div ref={contentRef}>
          <ServicesHub
            scrollRef={scrollRef}
            category={category}
            onOpenCategory={openCategory}
            active={active}
          />
          <Footer standalone onHome={onClose} onNavigate={(path) => navigate(path)} />
        </div>
      </div>
    </div>
  );
}

export default function ServicesHubOverlay({ open, slug, covered = false, onClose }) {
  const reduced = useReducedMotion();
  const category = findHubCategory(slug);
  const coveredRef = useRef(covered);
  coveredRef.current = covered;
  const catRef = useRef(category);
  catRef.current = category;

  // Only step back in history when THIS entry was opened from the folders page, so the previous entry is
  // really /service. Reached any other way (breadcrumb from a service page, shared link) it goes forward to
  // /service – before, a stale flag made history.back() land on the service page we had just left.
  const closeCategory = useCallback(() => {
    if (window.history.state?.ctFolderFromHub) window.history.back();
    else navigate("/service", { state: { hubCat: null } });
  }, []);

  const { contentOn, mounted, stage, handleBarDone } = useShutterStage(open, BAR_COUNT, () => {
    if (coveredRef.current) return; // Esc belongs to the service page on top
    if (catRef.current) closeCategory();
    else onClose();
  });

  if (typeof document === "undefined" || !mounted) return null;

  return createPortal(
    <div
      role="dialog"
      aria-modal="true"
      aria-label="Clicktots services"
      aria-hidden={covered || undefined}
      className="fixed inset-0"
      style={{ zIndex: stage === "opening" ? Z_OPENING : stage === "handoff" ? Z_LEAVING : Z_BASE - 10 }}
    >
      {/* the page grows out of the clicked tab with its content already inside */}
      <PageReveal stage={stage} onDone={handleBarDone}>
        {contentOn && (
          <div className="absolute inset-0" style={{ pointerEvents: covered ? "none" : "auto" }}>
            <HubContent
              category={category}
              covered={covered}
              onClose={onClose}
              closeCategory={closeCategory}
            />
          </div>
        )}
      </PageReveal>
    </div>,
    document.body
  );
}
