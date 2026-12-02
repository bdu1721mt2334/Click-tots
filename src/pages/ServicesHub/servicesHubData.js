// Purpose: The three service folders on /service and the services inside each one.
//   Every service has its own page at /service/<folder>/<slug>. `page` names the existing service page whose content
//   (rocket story, FAQ, tools) it borrows – see pages/Services/serviceRoutes.js. Swap any `image` for a real
//   photo of that service whenever you have one – nothing else needs to change.
const P = {
  kinetix: "/projects/project_kinetix_acoustic_1794545105815.webp",
  meridian: "/projects/project_meridian_editorial_1794545107577.webp",
  vespera: "/projects/project_vespera_fragrance_1794545104538.webp",
};

export const HUB_CATEGORIES = [
  {
    slug: "digital-marketing",
    urlSlug: "marketing", // the folder's URL: /service/marketing, its services: /service/marketing/seo
    legacy: ["digitalmarketing"], // older addresses that still work (redirected)
    name: "Digital Marketing",
    short: "Marketing",
    color: "#FB923C",
    icon: "megaphone",
    blurb: "Get found, get chosen and get remembered – search, social, ads and every channel your customers use.",
    services: [
      { slug: "seo", name: "Search Engine Optimization (SEO)", crumb: "SEO", desc: "Rank for the searches that bring buyers.", image: "/cycle/seo.webp", page: "seo" },
      { slug: "social-media-marketing", name: "Social Media Marketing", desc: "Content and community that keeps you in the feed.", image: "/images/role-social.webp", page: "marketing" },
      { slug: "performance-marketing", name: "Performance Marketing", desc: "Google & Meta ads tuned for cost per lead.", image: "/cycle/performance-ads.webp", page: "marketing" },
      { slug: "content-marketing", name: "Content Marketing", desc: "Blogs, scripts and stories that sell quietly.", image: "/cycle/content.webp", page: "marketing" },
      { slug: "influencer-marketing", name: "Influencer Marketing", desc: "The right creators, briefed and measured.", image: "/cycle/social-media.webp", page: "marketing" },
      { slug: "guerrilla-marketing", name: "Guerrilla Marketing", desc: "Low-budget, high-surprise ideas people share.", image: "/blog/cover-13.webp", page: "marketing" },
      { slug: "whatsapp-marketing", name: "WhatsApp Marketing", desc: "Broadcasts and chat flows that convert.", image: "/blog/cover-15.webp", page: "marketing" },
      { slug: "email-marketing", name: "Email Marketing", desc: "Automated journeys that bring customers back.", image: "/services/marketing/step-3.webp", page: "marketing" },
      { slug: "online-reputation-management", name: "Online Reputation Management", desc: "Reviews and search results you can be proud of.", image: "/images/role-seo.webp", page: "marketing" },
    ],
  },
  {
    slug: "creative-branding",
    urlSlug: "branding",
    legacy: ["creativebranding", "creative"],
    name: "Creative & Branding",
    short: "Creative",
    color: "#60A5FA",
    icon: "palette",
    blurb: "A brand people recognise at a glance – from the logo on day one to every screen, pack and print.",
    services: [
      { slug: "logo-design", name: "Logo Design", desc: "A mark that works from favicon to billboard.", image: "/services/branding/step-5.webp", page: "branding" },
      { slug: "graphic-design", name: "Graphic Design", desc: "Posts, banners and campaigns in one visual voice.", image: "/cycle/branding.webp", page: "design" },
      { slug: "ui-ux-design", name: "UI/UX Design", desc: "Screens that are clear, fast and easy to use.", image: "/images/role-brand-ui.webp", page: "design" },
      { slug: "packaging-design", name: "Packaging Design", desc: "Packs that win the shelf and the unboxing.", image: P.vespera, page: "design" },
      { slug: "business-card-design", name: "Business Card Design", desc: "First impressions that fit in a wallet.", image: "/services/design/step-3.webp", page: "branding" },
      { slug: "brochure-design", name: "Brochure Design", desc: "Print and PDF stories that close the deal.", image: P.meridian, page: "design" },
      { slug: "corporate-identity-branding", name: "Corporate Identity & Branding", desc: "Colours, type and rules for one consistent brand.", image: "/services/branding/step-1.webp", page: "branding" },
      { slug: "video-production", name: "Video Production", desc: "Ads, reels and explainers, shot and edited.", image: "/services/design/step-1.webp", page: "marketing" },
    ],
  },
  {
    slug: "web-development",
    urlSlug: "development",
    legacy: ["webdevelopment", "webdev"],
    name: "Web Development",
    short: "Web Dev",
    color: "#E5A93C",
    icon: "code",
    blurb: "Fast, secure, search-ready builds – websites, online stores, web apps and mobile apps.",
    services: [
      { slug: "website-development", name: "Website Development", desc: "Fast, SEO-ready sites built to convert.", image: "/cycle/webdesign.webp", page: "webdevelopment" },
      { slug: "ecommerce-website-development", name: "E-commerce Website Development", desc: "Online stores with smooth checkout.", image: "/services/webdevelopment/step-6.webp", page: "webdevelopment" },
      { slug: "web-application-development", name: "Web Application Development", desc: "Dashboards, portals and custom tools.", image: "/images/role-web-dev.webp", page: "webdevelopment" },
      { slug: "app-development", name: "App Development", desc: "iOS and Android apps your customers keep.", image: "/services/webdevelopment/step-4.webp", page: "webdevelopment" },
    ],
  },
].map((c) => ({
  ...c,
  // a folder has its own address: /service/marketing (it opens inside the services page)
  path: `/service/${c.urlSlug}`,
  // every service lives at /service/<folder>/<service>, e.g. /service/marketing/seo
  services: c.services.map((s) => ({ ...s, path: `/service/${c.urlSlug}/${s.slug}`, category: c.slug })),
}));

/** Every individual service, in folder order. */
export const HUB_SERVICES = HUB_CATEGORIES.flatMap((c) => c.services);
export const findHubService = (slug) =>
  slug ? HUB_SERVICES.find((s) => s.slug === String(slug).toLowerCase()) || null : null;

// accepts the folder's slug (digital-marketing), its URL name (marketing) or an older URL name (digitalmarketing)
export const findHubCategory = (slug) => {
  const k = slug ? String(slug).toLowerCase() : "";
  return k ? HUB_CATEGORIES.find((c) => c.slug === k || c.urlSlug === k || (c.legacy || []).includes(k)) || null : null;
};
