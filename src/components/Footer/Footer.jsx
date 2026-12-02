// Purpose: Implement the Footer components module, keeping this responsibility separate for maintainability.
import { useEffect, useId, useRef } from "react";
import { Mail, MapPin, Phone } from "lucide-react";
import { FaFacebook, FaInstagram, FaLinkedin, FaXTwitter, FaYoutube } from "react-icons/fa6";
import { onFrame, scrollRect } from "@/lib/scroll";
import { navigate, setNavRect } from "@/lib/router";
import { HUB_CATEGORIES } from "@/pages/ServicesHub/servicesHubData";
import { useNear } from "@/hooks/useNear";
import "./Footer.css";

/* ------------------------------------------------------------------ *
 *  FOOTER  (reference: Driftbar footer)
 *
 *  - It is revealed from underneath: the footer stays fixed to the bottom of the screen
 *    and the page scrolls away from it (the wrapper clips it), so it "comes up" right after
 *    the Contact button forms. There is no gap between the two sections.
 *  - Background scene: the Milky Way over the moonscape (the same pictures as the hero
 *    and the rocket journey) instead of mountains, with drifting lime sparks.
 *  - The giant glass "Clicktots" lights up around the pointer on hover / touch.
 *  - Phones: the same reveal (the wrapper takes the footer's measured height); static only if it can't fit.
 *  - standalone: the same footer at the end of a service page (inside the service overlay). The page's
 *    scroll loop is paused there, so it runs its own frame loop; menu links close the page first.
 * ------------------------------------------------------------------ */

/** a frame loop of our own (used when the page's shared loop is paused, e.g. inside the service overlay) */
function ownLoop(fn) {
  let id = requestAnimationFrame(function tick(t) {
    fn(t);
    id = requestAnimationFrame(tick);
  });
  return () => cancelAnimationFrame(id);
}

/* replace the "#" with your real profile links */
const SOCIALS = [
  { label: "Instagram", href: "#", Icon: FaInstagram, gradient: true }, // the real Instagram logo uses its gradient
  { label: "LinkedIn", href: "#", Icon: FaLinkedin, color: "#0A66C2" },
  { label: "Facebook", href: "#", Icon: FaFacebook, color: "#1877F2" },
  { label: "YouTube", href: "#", Icon: FaYoutube, color: "#FF0000" },
  { label: "X", href: "#", Icon: FaXTwitter, color: "#0f1419" },
];

// Location links shown above the wordmark on the individual service pages only
const LOCATIONS = [
  { title: "Top Countries In The World", places: ["USA", "UK", "UAE", "Singapore", "Australia", "Canada", "Germany", "Netherlands", "Sweden", "France"] },
  { title: "Top Cities In India", places: ["Chennai", "Puducherry", "Bangalore", "Kochi", "Hyderabad", "Telangana", "Delhi", "Mumbai", "Kolkata", "Pune", "Vizag", "Chandigarh", "Jaipur"] },
  { title: "Top Cities In Tamil Nadu", places: ["Trichy", "Kanchipuram", "Coimbatore", "Madurai", "Tanjore", "Kanyakumari", "Rameswaram", "Tirunelveli", "Tiruppur", "Kumbakonam", "Viluppuram", "Vellore", "Salem"] },
];

// company contact details (shown in the footer's left block)
const CONTACT = {
  phone: "+91 99627 34666",
  tel: "+919962734666",
  email: "info@clicktots.com",
  address: [
    "1st Floor, Amaravathi Building,",
    "No. 15, 5th Cross Street,",
    "Lake Area, Nungambakkam,",
    "Chennai – 600034, Tamil Nadu, India.",
  ],
};

// drifting lime sparks (fixed values: no randomness, so it renders the same every time)
const SPARKS = Array.from({ length: 24 }, (_, i) => ({
  left: (i * 37 + 11) % 100,
  bottom: 6 + ((i * 53) % 46),
  size: 2 + (i % 3),
  dur: 9 + ((i * 7) % 8),
  delay: -((i * 5) % 13),
}));

const WORD_CROP = 18; // % of the wordmark that sits below the screen edge (the letters are cut off at the bottom)
const clamp = (v, a = 0, b = 1) => Math.min(b, Math.max(a, v));

export default function Footer({ standalone = false, onHome, onNavigate, locationsFor = "" }) {
  // locationsFor = the service's name: the footer then adds the "<service> Company In <place>" lists and becomes a normal (taller) footer
  const flat = Boolean(locationsFor);
  // unique SVG ids, so a second footer (service pages) does not borrow the first one's gradients
  const uid = useId().replace(/[^a-zA-Z0-9_-]/g, "");
  const ID = { glass: `ftw-glass-${uid}`, light: `ftw-light-${uid}`, glow: `ftw-glow-${uid}`, ig: `ft-ig-${uid}` };
  const wrapRef = useRef(null);
  const rootRef = useRef(null);
  const topRef = useRef(null);
  const skyRef = useRef(null);
  const wordRef = useRef(null);
  const svgRef = useRef(null);
  const lightRef = useRef(null);
  const lightGRef = useRef(null);
  const near = useNear(wrapRef); // the big moon picture is fetched only when the footer is getting close

  useEffect(() => {
    const wrap = wrapRef.current;
    const root = rootRef.current;
    const top = topRef.current;
    const sky = skyRef.current;
    const word = wordRef.current;
    const svg = svgRef.current;
    const light = lightRef.current;
    const lightG = lightGRef.current;
    if (!wrap || !svg) return;

    const reduced = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    const phone = () => window.innerWidth < 768;

    /* pointer → light position (smoothed) */
    const tgt = { x: 500, y: 110, hx: 50, hy: 75 };
    const cur = { x: 500, y: 110, hx: 50, hy: 75 };
    let inside = false;
    const toSvg = (e) => {
      const m = svg.getScreenCTM();
      if (!m) return;
      const pt = svg.createSVGPoint();
      pt.x = e.clientX;
      pt.y = e.clientY;
      const p = pt.matrixTransform(m.inverse());
      tgt.x = p.x;
      tgt.y = p.y;
      const r = root.getBoundingClientRect();
      tgt.hx = ((e.clientX - r.left) / r.width) * 100;
      tgt.hy = ((e.clientY - r.top) / r.height) * 100;
    };
    /* The light has its own frame loop that runs only while the pointer is over the wordmark (and while it
       settles). The page's shared loop goes to sleep when nothing scrolls, which froze the light on the home
       footer – the Case Study / Blog footers ran their own loop, which is why they always worked. */
    let pumpId = 0;
    const paint = () => {
      cur.x += (tgt.x - cur.x) * 0.18;
      cur.y += (tgt.y - cur.y) * 0.18;
      cur.hx += (tgt.hx - cur.hx) * 0.14;
      cur.hy += (tgt.hy - cur.hy) * 0.14;
      light.setAttribute("cx", cur.x.toFixed(1));
      light.setAttribute("cy", cur.y.toFixed(1));
      root.style.setProperty("--hx", `${cur.hx.toFixed(1)}%`);
      root.style.setProperty("--hy", `${cur.hy.toFixed(1)}%`);
    };
    const pump = () => {
      pumpId = 0;
      paint();
      if (inside || Math.abs(cur.x - tgt.x) > 0.05 || Math.abs(cur.hx - tgt.hx) > 0.05) pumpId = requestAnimationFrame(pump);
    };
    const wake = () => {
      if (!pumpId) pumpId = requestAnimationFrame(pump);
    };
    const enter = (e) => {
      inside = true;
      toSvg(e);
      cur.x = tgt.x;
      cur.y = tgt.y;
      lightG.style.opacity = 1;
      root.classList.add("is-lit");
      wake();
    };
    const move = (e) => {
      if (!inside) enter(e);
      toSvg(e);
      wake();
    };
    const leave = () => {
      inside = false;
      lightG.style.opacity = 0;
      root.classList.remove("is-lit");
    };
    // the whole bottom area of the footer reacts, so the light follows you into the letters
    const area = word.parentElement;
    area.addEventListener("pointerenter", enter);
    area.addEventListener("pointermove", move);
    area.addEventListener("pointerleave", leave);
    area.addEventListener("pointercancel", leave);

    /* Individual service pages (flat = true) use a plain static footer with no scroll reveal. */
    let off = null;
    let fitRO = null;
    let onResize = null;
    if (flat) {
      root.style.cssText = "";
      top.style.cssText = "";
      sky.style.transform = "";
      word.style.transform = "";
    } else {
      /* Phones get the same "revealed from underneath" footer as desktop. The phone footer's height comes from
         its content, so it is measured and the wrapper takes exactly that height. If a very short screen can't
         hold the whole footer, it falls back to a normal static footer (nothing is ever cut off). */
      let revealM = false;
      let lastReveal = -1;
      const fitPhone = () => {
        const want = phone() && !reduced;
        if (!want) {
          if (revealM) {
            revealM = false;
            wrap.classList.remove("is-reveal-m");
            lastReveal = -1;
          }
          return;
        }
        const h = Math.ceil(root.offsetHeight);
        const fits = h > 0 && h <= window.innerHeight - 64; // keep it clear of the navbar
        wrap.style.setProperty("--ft-mh", `${h}px`);
        if (fits !== revealM) {
          revealM = fits;
          wrap.classList.toggle("is-reveal-m", fits);
          lastReveal = -1;
        }
      };
      onResize = fitPhone;
      fitRO = new ResizeObserver(fitPhone);
      fitRO.observe(root);
      window.addEventListener("resize", fitPhone);
      fitPhone();

      off = (standalone ? ownLoop : onFrame)(() => {
        // reveal progress: 0 = the footer's top edge reaches the bottom of the screen, 1 = fully shown
        if (reduced || (phone() && !revealM)) {
          if (lastReveal !== 1) {
            lastReveal = 1;
            top.style.cssText = "";
            sky.style.transform = "";
            word.style.transform = "";
          }
          return;
        }
        const r = scrollRect(wrap);
        const reveal = clamp((window.innerHeight - r.top) / r.height);
        if (reveal === lastReveal) return;
        lastReveal = reveal;
        const e = 1 - reveal;
        const a = clamp((reveal - 0.12) / 0.5);
        top.style.opacity = a.toFixed(3);
        top.style.transform = `translate3d(0,${((1 - a) * 36).toFixed(1)}px,0)`;
        sky.style.transform = `translate3d(0,${(-e * 7).toFixed(2)}%,0) scale(1.08)`;
        // phones crop the wordmark with a negative margin, so only the rise is added there
        word.style.transform = `translate3d(0,${((revealM ? 0 : WORD_CROP) + e * 14).toFixed(1)}%,0)`;
      });
    }

    return () => {
      if (off) off();
      if (fitRO) fitRO.disconnect();
      if (onResize) window.removeEventListener("resize", onResize);
      if (pumpId) cancelAnimationFrame(pumpId);
      area.removeEventListener("pointerenter", enter);
      area.removeEventListener("pointermove", move);
      area.removeEventListener("pointerleave", leave);
      area.removeEventListener("pointercancel", leave);
    };
  }, [standalone, flat]);

  return (
    <div ref={wrapRef} data-nav-surface="dark" className={`ft-wrap${standalone ? " ft-standalone" : ""}${flat ? " ft-loc" : ""}`} data-text-fade="off">
      <footer ref={rootRef} className="ft" aria-label="Footer">
        {/* ── background: light → Milky Way over the moon ── */}
        <div className="ft-bg" aria-hidden="true">
          <div className="ft-scene">
            <div ref={skyRef} className="ft-sky" />
            <div className={`ft-moon${near ? " is-near" : ""}`} />
            <div className="ft-scrim" />
            <div className="ft-sparks">
              {SPARKS.map((s, i) => (
                <i
                  key={i}
                  style={{
                    left: `${s.left}%`,
                    bottom: `${s.bottom}%`,
                    width: s.size,
                    height: s.size,
                    animationDuration: `${s.dur}s`,
                    animationDelay: `${s.delay}s`,
                  }}
                />
              ))}
            </div>
            <div className="ft-halo" />
            <div className="ft-mist" />
          </div>
        </div>

        {/* ── content ── */}
        <div ref={topRef} className="ft-top">
          <div className="ft-brand">
            <h3 className="ft-tag">
              You’ve come this far.
              <br />
              Let’s Connect!
            </h3>
            <ul className="ft-contact">
              <li>
                <Phone size={18} strokeWidth={1.9} aria-hidden="true" />
                <a href={`tel:${CONTACT.tel}`}>{CONTACT.phone}</a>
              </li>
              <li>
                <Mail size={18} strokeWidth={1.9} aria-hidden="true" />
                <a href={`mailto:${CONTACT.email}`}>{CONTACT.email}</a>
              </li>
              <li className="ft-addr">
                <MapPin size={18} strokeWidth={1.9} aria-hidden="true" />
                <address>
                  {CONTACT.address.map((l) => (
                    <span key={l}>{l}</span>
                  ))}
                </address>
              </li>
            </ul>

            <div className="ft-col ft-follow">
              <h4>Follow us</h4>
              <svg width="0" height="0" aria-hidden="true" focusable="false" style={{ position: "absolute" }}>
                <defs>
                  <radialGradient id={ID.ig} cx="30%" cy="107%" r="150%">
                    <stop offset="0" stopColor="#fdf497" />
                    <stop offset="0.05" stopColor="#fdf497" />
                    <stop offset="0.45" stopColor="#fd5949" />
                    <stop offset="0.6" stopColor="#d6249f" />
                    <stop offset="0.9" stopColor="#285AEB" />
                  </radialGradient>
                </defs>
              </svg>
              <ul className="ft-socials">
                {SOCIALS.map(({ label, href, Icon, color, gradient }) => (
                  <li key={label}>
                    <a href={href} target="_blank" rel="noreferrer" aria-label={`Clicktots on ${label}`} title={label}>
                      <Icon size={30} aria-hidden="true" style={{ fill: gradient ? `url(#${ID.ig})` : color }} />
                    </a>
                  </li>
                ))}
              </ul>
            </div>
          </div>

          <nav className="ft-col ft-services" aria-label="Services">
            <h4>Services</h4>
            {/* all 21 services, grouped by the three folders; each opens its own service page */}
            <div className="ft-svc-grid">
              {HUB_CATEGORIES.map((c) => (
                <div key={c.slug} className="ft-svc-group">
                  <a
                    className="ft-svc-cat"
                    href={c.path}
                    style={{ "--cat": c.color }}
                    onClick={(e) => {
                      e.preventDefault();
                      setNavRect(e.currentTarget);
                      navigate(c.path, { shutter: true });
                    }}
                  >
                    {c.name}
                  </a>
                  <ul>
                    {c.services.map((sv) => (
                      <li key={sv.slug}>
                        <a
                          href={sv.path}
                          onClick={(e) => {
                            e.preventDefault();
                            setNavRect(e.currentTarget);
                            navigate(sv.path, { shutter: true });
                          }}
                        >
                          {sv.crumb || sv.name}
                        </a>
                      </li>
                    ))}
                  </ul>
                  {c.slug === "web-development" && (
                    <div className="ft-partner">
                      {/* Google Partner badge (official snippet; registered for clicktots.com) */}
                      <h4 className="ft-partner-h">Our Partner</h4>
                      <a
                        className="ft-badge"
                        href="https://www.google.com/partners/agency?id=4406347005"
                        target="_blank"
                        rel="noopener noreferrer"
                        aria-label="Clicktots Technologies is a Google Partner (opens Google Partners profile)"
                      >
                        <img
                          src="https://www.gstatic.com/partners/badge/images/2026/PartnerBadgeClickable.svg"
                          alt="Google Partner"
                          width="132"
                          height="126"
                          loading="lazy"
                          decoding="async"
                        />
                      </a>
                    </div>
                  )}
                </div>
              ))}
            </div>
          </nav>

        </div>

        {/* ── location links (individual service pages only), above the wordmark ── */}
        {flat && (
          <div className="ft-locations">
            {LOCATIONS.map((g) => (
              <section key={g.title} aria-label={g.title}>
                <h4>{g.title}</h4>
                <ul>
                  {g.places.map((pl) => (
                    <li key={pl}>{`${locationsFor} Company In ${pl}`}</li>
                  ))}
                </ul>
              </section>
            ))}
          </div>
        )}

        {/* ── giant glass wordmark: lights up around the pointer ── */}
        <div className="ft-bottom">
          <div ref={wordRef} className="ft-word">
            <h2 className="sr-only">Clicktots</h2>
            <svg ref={svgRef} viewBox="0 0 1000 150" aria-hidden="true" focusable="false">
              <defs>
                <linearGradient id={ID.glass} x1="0" y1="0" x2="0" y2="1">
                  <stop offset="0" stopColor="#fff" stopOpacity="0.8" />
                  <stop offset="0.55" stopColor="#fff" stopOpacity="0.45" />
                  <stop offset="1" stopColor="#fff" stopOpacity="0.1" />
                </linearGradient>
                <radialGradient
                  ref={lightRef}
                  id={ID.light}
                  gradientUnits="userSpaceOnUse"
                  cx="500"
                  cy="110"
                  r="170"
                >
                  <stop offset="0" style={{ stopColor: "var(--ft-l1)" }} />
                  <stop offset="0.3" style={{ stopColor: "var(--ft-l2)" }} />
                  <stop offset="0.65" style={{ stopColor: "var(--ft-l3)" }} stopOpacity="0.6" />
                  <stop offset="1" style={{ stopColor: "var(--ft-l3)" }} stopOpacity="0" />
                </radialGradient>
                <filter id={ID.glow} x="-8%" y="-30%" width="116%" height="160%">
                  <feGaussianBlur stdDeviation="9" />
                </filter>
              </defs>
              <text
                x="500"
                y="140"
                textAnchor="middle"
                fontFamily="Michroma, sans-serif"
                fontSize="169"
                textLength="985"
                lengthAdjust="spacing"
                fill={`url(#${ID.glass})`}
                stroke="rgba(255,255,255,0.45)"
                strokeWidth="0.9"
              >
                Clicktots
              </text>
              <g ref={lightGRef} className="ft-lit" style={{ opacity: 0 }}>
                <text
                  x="500"
                  y="140"
                  textAnchor="middle"
                  fontFamily="Michroma, sans-serif"
                  fontSize="169"
                  textLength="985"
                  lengthAdjust="spacing"
                  fill={`url(#${ID.light})`}
                  filter={`url(#${ID.glow})`}
                >
                  Clicktots
                </text>
                <text
                  x="500"
                  y="140"
                  textAnchor="middle"
                  fontFamily="Michroma, sans-serif"
                  fontSize="169"
                  textLength="985"
                  lengthAdjust="spacing"
                  fill={`url(#${ID.light})`}
                >
                  Clicktots
                </text>
              </g>
            </svg>
          </div>
          <p className="ft-copy">© 2026 Clicktots Technologies · Made in Chennai</p>
        </div>
      </footer>
    </div>
  );
}