// Purpose: One place that decides how much visual work this device can afford.
//   - sets <html data-perf="low|mid|high"> (CSS uses it to drop backdrop blur, heavy filters, ambient loops)
//   - exports PERF (canvas / WebGL pixel ratios, antialiasing, particle scale, 3D frame cap) for JS scenes
//   - if a phone or laptop turns out slower than its specs suggest, it is downgraded after a short scroll sample
//
// Tiers
//   low  : <= 4 GB RAM, <= 4 CPU threads or "Save-Data" on  (budget Android, old laptops)
//   mid  : touch phones / tablets and <= 6 threads
//   high : everything else (desktop / modern laptop)

const hasWindow = typeof window !== "undefined";
const nav = typeof navigator !== "undefined" ? navigator : {};
const conn = nav.connection || {};

const memory = Number(nav.deviceMemory) || 0; // Chromium only (0 = unknown)
const cores = Number(nav.hardwareConcurrency) || 0;
const coarse = hasWindow && !!window.matchMedia?.("(pointer: coarse)").matches;
const saveData = !!conn.saveData;

function detectTier() {
  if (saveData) return "low";
  if (memory && memory <= 4) return "low";
  if (cores && cores <= 4) return "low";
  if (coarse || (cores && cores <= 6)) return "mid";
  return "high";
}

const SETTINGS = {
  //        canvas2d dpr | webgl dpr | webgl AA | particles | 3D frame cap (ms between renders)
  low: { dpr2d: 1, dprGL: 1, antialias: false, particles: 0.45, frameMs: 33 },
  mid: { dpr2d: 1, dprGL: 1.25, antialias: false, particles: 0.7, frameMs: 0 },
  high: { dpr2d: 1.5, dprGL: 1.5, antialias: true, particles: 1, frameMs: 0 },
};

export const PERF = { tier: "high", coarse, saveData, ...SETTINGS.high };

function apply(tier) {
  Object.assign(PERF, { tier, ...SETTINGS[tier] });
  if (hasWindow) {
    const root = document.documentElement;
    root.dataset.perf = tier;
    if (coarse) root.dataset.touch = "1";
  }
}

/** Device pixel ratio for 2D canvases / WebGL, already limited for this device. */
export const dpr2d = () => Math.min(hasWindow ? window.devicePixelRatio || 1 : 1, PERF.dpr2d);
export const dprGL = () => Math.min(hasWindow ? window.devicePixelRatio || 1 : 1, PERF.dprGL);

apply(detectTier());

/* Adaptive downgrade: sample frame times while the visitor actually scrolls. If the median frame is slower
   than ~28 ms (< 36 fps) the device is treated as "low" for the rest of the visit. Costs nothing when idle. */
if (hasWindow && PERF.tier !== "low") {
  let samples = [];
  let last = 0;
  let raf = 0;
  let quietTimer = 0;
  let done = false;
  const MAX_SAMPLES = 90;

  const stop = () => {
    done = true;
    cancelAnimationFrame(raf);
    window.removeEventListener("scroll", wake);
    window.removeEventListener("touchmove", wake);
  };
  const tick = (t) => {
    if (done) return;
    if (last) {
      const dt = t - last;
      if (dt < 200) samples.push(dt); // ignore tab-switch gaps
    }
    last = t;
    if (samples.length >= MAX_SAMPLES) {
      samples.sort((a, b) => a - b);
      const median = samples[samples.length >> 1];
      if (median > 28) apply("low");
      stop();
      return;
    }
    raf = requestAnimationFrame(tick);
  };
  function wake() {
    if (done) return;
    clearTimeout(quietTimer);
    if (!raf || last === 0) {
      last = 0;
      raf = requestAnimationFrame(tick);
    }
    // pause sampling when scrolling stops, so idle frames never count
    quietTimer = setTimeout(() => {
      cancelAnimationFrame(raf);
      raf = 0;
      last = 0;
    }, 250);
  }
  window.addEventListener("scroll", wake, { passive: true });
  window.addEventListener("touchmove", wake, { passive: true });
}
