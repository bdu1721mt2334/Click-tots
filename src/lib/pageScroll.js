// Purpose: Find the scroller of the inner page that is on top, and scroll it back to its start.
//   Used by the navbar: clicking the tab of the page you are already on (e.g. "Projects" at the bottom of the
//   projects page) glides that page back to its beginning instead of doing nothing.

/** the scroller of the inner page that is on top (highest z-index dialog), if any */
export function topPageScroller() {
  let best = null;
  let bestZ = -Infinity;
  document.querySelectorAll('[role="dialog"]').forEach((d) => {
    const cs = getComputedStyle(d);
    if (cs.visibility === "hidden" || Number(cs.opacity) === 0) return;
    const z = Number(cs.zIndex) || 0;
    if (z < bestZ) return;
    const sc = [...d.querySelectorAll(".overflow-y-auto")].find(
      (el) => el.clientHeight >= window.innerHeight * 0.6 && el.scrollHeight > el.clientHeight + 40
    );
    if (sc) {
      best = sc;
      bestZ = z;
    }
  });
  return best;
}

/** glide the page on top back to its beginning */
export function scrollPageToTop() {
  const sc = topPageScroller();
  if (!sc) return false;
  const duration = Math.min(1.8, 0.8 + sc.scrollTop / 6000);
  if (sc.__lenis) sc.__lenis.scrollTo(0, { duration });
  else sc.scrollTo({ top: 0, behavior: "smooth" });
  return true;
}
