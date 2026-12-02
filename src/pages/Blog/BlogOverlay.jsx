// Purpose: The Blog overlay (/blog and /blog/<slug>).
//   Opening / closing: the same shutter-bar transition as "Explore all work" (AllProjects.jsx) – 5 bars rise
//   from the bottom one after another to cover the page, the blog is mounted underneath, then the bars slide
//   away upward. Closing runs it again in reverse.
//   Inside: the journal list (BlogPage) or one article (BlogArticle), chosen by the URL. Switching between
//   them keeps the overlay open; the list's scroll position is restored when you come back.
import { useLayoutEffect, useRef } from "react";
import { createPortal } from "react-dom";
import PageReveal from "@/components/PageReveal/PageReveal";
import { Z_BASE, Z_OPENING, Z_LEAVING } from "@/lib/pageReveal";
import { motion, useReducedMotion } from "motion/react";
import { useShutterStage } from "@/hooks/useShutterStage";
import Footer from "@/components/Footer/Footer";
import { useOverlayScroll } from "@/hooks/useOverlayScroll";
import { navigate } from "@/lib/router";
import PageBackground from "@/components/PageBackground/PageBackground";
import PageCrumbs, { HOME, CRUMB } from "@/components/PageCrumbs/PageCrumbs";
import useSiteTheme from "@/hooks/useSiteTheme";
import BlogPage from "./BlogPage";
import BlogArticle from "./BlogArticle";
import { findPost } from "./blogData";

const BAR_COUNT = 5;
const STAGGER = 0.09;
const BAR_DURATION = 0.6;
const BAR_EASE = [0.76, 0, 0.24, 1];
const BAR_COLOR = "#D2D2D2";

function BlogContent({ slug, onClose }) {
  const scrollRef = useRef(null);
  const contentRef = useRef(null);
  const listScroll = useRef(0);
  const prevSlug = useRef(slug);
  const post = slug ? findPost(slug) : null;
  const [theme] = useSiteTheme();
  const isDark = theme === "dark";

  // smooth scrolling, also over the fixed footer
  useOverlayScroll(scrollRef, contentRef);

  // list → article: remember where the list was, start the article at the top. article → list: restore.
  useLayoutEffect(() => {
    const sc = scrollRef.current;
    if (!sc || prevSlug.current === slug) return;
    const to = slug ? 0 : listScroll.current;
    if (sc.__lenis) sc.__lenis.scrollTo(to, { immediate: true, force: true });
    sc.scrollTop = to;
    prevSlug.current = slug;
  }, [slug]);

  const rememberList = () => {
    if (scrollRef.current) listScroll.current = scrollRef.current.scrollTop;
  };

  return (
    <div className={`absolute inset-0 transition-colors duration-300 ${isDark ? "text-white" : "text-[#121110]"}`}>
      {/* same animated background as Career */}
      <PageBackground theme={theme} scrollRef={scrollRef} />
      <div ref={scrollRef} data-lenis-prevent className="absolute inset-0 overflow-x-hidden overflow-y-auto overscroll-contain">
        <PageCrumbs items={post ? [HOME, CRUMB.blogs, { label: post.title }] : [HOME, CRUMB.blogs]} />
        <div ref={contentRef}>
          {post ? (
            <BlogArticle key={post.slug} post={post} scrollRef={scrollRef} />
          ) : (
            <BlogPage scrollRef={scrollRef} onBeforeOpen={rememberList} />
          )}
          {/* the site footer at the end of every inner page */}
          <Footer standalone onHome={onClose} onNavigate={(path) => navigate(path)} />
        </div>
      </div>
    </div>
  );
}

export default function BlogOverlay({ open, slug, onClose }) {
  const reduced = useReducedMotion();
  const { contentOn, mounted, covering, leaving, stage, handleBarDone } = useShutterStage(open, BAR_COUNT, () => {
    if (slug) navigate("/blog", { replace: true });
    else onClose();
  });

  if (typeof document === "undefined" || !mounted) return null;

  return createPortal(
    <div role="dialog" aria-modal="true" aria-label="Clicktots blog" className="fixed inset-0" style={{ zIndex: stage === "opening" ? Z_OPENING : stage === "handoff" ? Z_LEAVING : Z_BASE }}>
      {/* the page grows out of the clicked tab with its content already inside */}
      <PageReveal stage={stage} onDone={handleBarDone}>
        {contentOn && (
          <div className="absolute inset-0" >
            <BlogContent slug={slug} onClose={onClose} />
          </div>
        )}
      </PageReveal>
    </div>,
    document.body,
  );
}
