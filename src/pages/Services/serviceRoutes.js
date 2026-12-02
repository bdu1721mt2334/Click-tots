// Purpose: Service URLs in one place.
//   /service                         → the services page (three folders)
//   /service/<folder>                → the services page with that folder open (e.g. /service/marketing)
//   /service/<folder>/<service>      → one service's own page (e.g. /service/marketing/seo) (all 21 share the same detail component)
//   Old addresses (/services, /services/<x>, /service-seo, /SEO, /Marketing …) are mapped here so App can
//   redirect them to the new ones with history.replaceState – shared links and search results keep working.
import { SERVICES_DATA } from "./servicesData";
import { HUB_CATEGORIES, findHubService, findHubCategory } from "@/pages/ServicesHub/servicesHubData";

const clean = (p) => (String(p || "").split("?")[0].replace(/\/+$/, "") || "/").toLowerCase();
const pad2 = (n) => String(n).padStart(2, "0");

// the old five service pages → the individual service that now stands for each of them
const LEGACY_PAGE_TO_SERVICE = {
  webdevelopment: "website-development",
  seo: "seo",
  design: "ui-ux-design",
  branding: "corporate-identity-branding",
  marketing: "performance-marketing",
};
// short names people may type or that older links used
const SERVICE_ALIASES = { "google-ads": "performance-marketing", ppc: "performance-marketing", ecommerce: "ecommerce-website-development" };

const cache = new Map();
/** The page data for one individual service: its own name / description / picture / URL, with the full page
 *  content (story, FAQ, tools, colour) borrowed from the existing service page it belongs to. */
export function serviceDetail(hubService) {
  if (!hubService) return null;
  if (cache.has(hubService.slug)) return cache.get(hubService.slug);
  const base = SERVICES_DATA.find((b) => b.slug === hubService.page) || SERVICES_DATA[0];
  const cat = HUB_CATEGORIES.find((c) => c.slug === hubService.category);
  const i = cat ? cat.services.findIndex((s) => s.slug === hubService.slug) : 0;
  const detail = {
    ...base,
    slug: hubService.slug, // unique per service (keys, ids, scroll reset)
    contentSlug: base.slug, // the story / content set it uses
    name: hubService.name,
    crumb: hubService.crumb || hubService.name,
    tagline: hubService.desc,
    image: hubService.image,
    path: hubService.path,
    n: pad2(i + 1),
    hubCategory: cat ? { slug: cat.slug, name: cat.name, path: cat.path, color: cat.color } : null,
    siblings: cat ? cat.services : [],
  };
  cache.set(hubService.slug, detail);
  return detail;
}

/**
 * What lives at this URL:
 *   { kind: "service", service }            – an individual service page
 *   { kind: "hub" }                          – the services page
 *   { kind: "redirect", to }                 – an old / alias URL; replace it with `to`
 *   null                                     – not a service URL
 */
export function resolveServiceUrl(pathname) {
  const p = clean(pathname);

  if (p === "/service") return { kind: "hub", category: null };
  // /service/<folder>/<service> – the address of an individual service
  let m = p.match(/^\/service\/([^/]+)\/([^/]+)$/);
  if (m) {
    const svc = findHubService(m[2]);
    if (svc) {
      // the folder in the URL must be the service's own folder – otherwise send it to the right address
      if (m[1] !== findHubCategory(svc.category).urlSlug) return { kind: "redirect", to: svc.path };
      return { kind: "service", service: serviceDetail(svc) };
    }
    const cat = findHubCategory(m[1]);
    return { kind: "redirect", to: cat ? cat.path : "/service" };
  }
  // /service/<x> – an old one-segment address: a service, an alias, or a folder
  m = p.match(/^\/service\/([^/]+)$/);
  if (m) {
    // a folder: /service/marketing (an older folder name is sent to the current one)
    const cat = findHubCategory(m[1]);
    if (cat) return m[1] === cat.urlSlug ? { kind: "hub", category: cat.slug } : { kind: "redirect", to: cat.path };
    const svc = findHubService(m[1]);
    if (svc) return { kind: "redirect", to: svc.path };
    if (SERVICE_ALIASES[m[1]]) return { kind: "redirect", to: servicePathFor(SERVICE_ALIASES[m[1]]) };
    return { kind: "redirect", to: "/service" };
  }

  // ── old addresses ──
  if (p === "/services") return { kind: "redirect", to: "/service" };
  m = p.match(/^\/services\/([^/]+)$/);
  if (m) {
    const legacyCat = m[1] === "development" ? "web-development" : m[1];
    const legacyHub = findHubCategory(legacyCat);
    if (legacyHub) return { kind: "redirect", to: legacyHub.path };
    const legacySvc = findHubService(m[1]);
    if (legacySvc) return { kind: "redirect", to: legacySvc.path };
  }
  if (p === "/digital-marketing") return { kind: "redirect", to: findHubCategory("digital-marketing").path };
  const old = SERVICES_DATA.find((s) => clean(s.path) === p || s.aliases.some((a) => clean(a) === p));
  if (old) return { kind: "redirect", to: servicePathFor(LEGACY_PAGE_TO_SERVICE[old.slug]) };
  return null;
}

/** The individual service a home-page ring card opens (each card names its service slug). */
export const servicePathFor = (slug) => findHubService(slug)?.path || "/service";
