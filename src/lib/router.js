// Purpose: Implement the router lib module, keeping this responsibility separate for maintainability.
import { useSyncExternalStore } from "react";

/* Tiny history-based router (no extra dependency). The site is one page; overlay
   pages such as /projects and /Webdevelopment are opened by URL, so the browser's
   back button, refresh and shared links all work. */

const EVENT = "clicktots:navigate";

// where the last click came from (a DOMRect) – the service page grows out of it, like the About button
let origin = null;
export const getOrigin = () => origin;

// the navbar tab / menu item that was just clicked: a page opened "from the navbar" pops out of it
let navRect = null;
/** Remember the clicked nav element (an Element or a DOMRect) for the next navigate({ shutter: true }). */
export function setNavRect(elOrRect) {
  const r = elOrRect && typeof elOrRect.getBoundingClientRect === "function" ? elOrRect.getBoundingClientRect() : elOrRect;
  navRect = r ? { r, t: performance.now() } : null;
}

// the picture that was clicked (a ring card's image) and where it was on screen, so the service page
// can fly that same picture into its hero. Reset on every navigation; only fresh clicks count.
let originImage = null;
export const getOriginImage = () =>
  originImage && performance.now() - originImage.t < 900 ? originImage : null;

export const getPath = () => window.location.pathname.replace(/\/+$/, "") || "/";

export const getSearch = () => window.location.search || "";
/** One query value from the current URL (e.g. getQuery("category") on /service?category=seo). */
export const getQuery = (key) => new URLSearchParams(getSearch()).get(key);

// how the last navigation should look: "shutter" (navbar / menu / footer – the Case Study bars) or null
// (a card or button that was clicked – the page grows out of it). Only fresh navigations count.
let intent = null;
export const getNavIntent = (maxAge = 1500) => (intent && performance.now() - intent.t < maxAge ? intent.kind : null);

const norm = (p) => {
  const [path, query = ""] = String(p).split("?");
  return (path.replace(/\/+$/, "") || "/").toLowerCase() + (query ? `?${query}` : "");
};

/** Go to a path – it may carry a query (/service?category=seo). Pushes a history entry (or replaces it with
 *  { replace: true }) and tells every subscriber. { shutter: true } asks the page to open with the shutter bars. */
export function navigate(
  path,
  { replace = false, rect = null, image = null, imageRect = null, imageTitle = "", shutter = false, state = null } = {}
) {
  if (norm(getPath() + getSearch()) === norm(path) && !state) return;
  const fromNav = !rect && shutter && navRect && performance.now() - navRect.t < 1200 ? navRect.r : null;
  navRect = null;
  origin = rect || fromNav || null; // a stale rectangle from an older click must never be reused
  originImage = image ? { src: image, rect: imageRect, title: imageTitle, t: performance.now() } : null;
  intent = shutter ? { kind: "shutter", t: performance.now() } : null;
  const st = { ctNav: true, ...(state || {}) };
  if (replace) window.history.replaceState(st, "", path);
  else window.history.pushState(st, "", path);
  window.dispatchEvent(new Event(EVENT));
}

function subscribe(cb) {
  window.addEventListener("popstate", cb);
  window.addEventListener(EVENT, cb);
  return () => {
    window.removeEventListener("popstate", cb);
    window.removeEventListener(EVENT, cb);
  };
}

/** Current pathname, re-rendering on navigation / back / forward. */
export function usePathname() {
  return useSyncExternalStore(subscribe, getPath, () => "/");
}

const getLocation = () => getPath() + getSearch();
/** Current pathname + query (re-renders when either changes). */
export function useLocation() {
  return useSyncExternalStore(subscribe, getLocation, () => "/");
}

/** A value kept in the current history entry's state (no URL change) – e.g. the open services folder.
 *  Set it with navigate(samePath, { state: { key: value } }); back / forward restore it. */
export function useNavState(key) {
  return useSyncExternalStore(
    subscribe,
    () => (typeof window !== "undefined" && window.history.state ? window.history.state[key] ?? null : null),
    () => null
  );
}
