// Purpose: Shared timing + geometry for the inner-page "reveal from the clicked button" transition.
//   Opening: the page itself (with its content already inside) grows out of the clicked navbar tab / button –
//   a clip-path that starts at the tab's rounded rectangle and expands to the whole screen. Everything outside
//   the growing shape stays hidden, so the content is revealed progressively, not after a flat colour fill.
//   Page → page: the page that is being left stays exactly where it is while the next one grows on top of it,
//   then it is removed (it never shrinks back / flashes the home page in between).
//   Page → home: the page shrinks back into the tab it came from (or the Home tab that was clicked).
// Navbar / menu / footer page change: a light fade + short rise (opacity and transform only – GPU-cheap,
// no clip-path repaint, so it never slows the site). The old page stays under the new one until it is in.
export const NAV_EASE = [0.22, 1, 0.36, 1];
export const NAV_IN_S = 0.45; // new page: fades in while rising 24px
export const NAV_OUT_S = 0.3; // back to home: fades out while sinking a little
export const NAV_RISE = 24;
// the "grow out of the clicked card / button" reveal (home ring cards, the About Clicktots button)
export const REVEAL_EASE = [0.76, 0, 0.18, 1];
export const REVEAL_S = 0.95;
export const CLOSE_S = 0.7;
export const HOLD_MS = Math.round(NAV_IN_S * 1000) + 120; // how long a page being left stays under the next one
export const BTN_BLUE = "#0a84ff";
export const FULL = "inset(0px 0px 0px 0px round 0px)";
export const CENTRE = "inset(48% 46% 48% 46% round 999px)";
export const Z_BASE = 9000;
export const Z_OPENING = 9030; // a page that is opening always sits above the one being left
export const Z_LEAVING = 8970; // a page being left drops below every other page while the next one opens

export function insetFromRect(r) {
  if (!r || r.width < 2) return CENTRE;
  const vw = window.innerWidth;
  const vh = window.innerHeight;
  const radius = Math.min(r.height / 2, 40);
  return `inset(${Math.max(0, r.top).toFixed(1)}px ${Math.max(0, vw - r.right).toFixed(1)}px ${Math.max(0, vh - r.bottom).toFixed(1)}px ${Math.max(0, r.left).toFixed(1)}px round ${radius}px)`;
}

/** Leaving a page for another inner page (not the home page)? Then it stays put under the next one. */
export const goingToAnotherPage = () => (window.location.pathname.replace(/\/+$/, "") || "/") !== "/";

// pages currently growing open: a page being left waits for all of them before it is removed
let opening = 0;
export const markOpening = (on) => {
  opening = Math.max(0, opening + (on ? 1 : -1));
};
/** call `done` once HOLD_MS has passed AND no page is still opening (pages load lazily the first time) */
export function afterHandoff(done) {
  const t0 = performance.now();
  let t = 0;
  const check = () => {
    const waited = performance.now() - t0;
    if (waited >= HOLD_MS && (opening === 0 || waited > 4000)) done();
    else t = setTimeout(check, waited < HOLD_MS ? HOLD_MS - waited : 80);
  };
  t = setTimeout(check, HOLD_MS);
  return () => clearTimeout(t);
}
