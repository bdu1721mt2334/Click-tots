// Purpose: The /projects page on its own (no home-page section). The home Projects slider and Key Facts were
//   removed; the navbar's "Projects" tab, breadcrumbs, footer and "Explore our work" still open this page.
import { lazy, Suspense, useCallback, useState } from "react";
import { usePathname, navigate } from "@/lib/router";

const AllProjects = lazy(() => import("@/pages/Projects/AllProjects"));

export default function ProjectsRoute() {
  const pathname = usePathname();
  const allOpen = /^\/projects?$/i.test(pathname);
  const [allEver, setAllEver] = useState(allOpen);
  if (allOpen && !allEver) setAllEver(true);
  const closeAll = useCallback(() => navigate("/"), []);
  if (!allEver) return null;
  return (
    <Suspense fallback={null}>
      <AllProjects open={allOpen} onClose={closeAll} />
    </Suspense>
  );
}
