// Purpose: Code-split below-the-fold home page sections (including AboutReveal) so the hero paints with minimal initial JS and CSS.
import { AboutReveal } from "@/pages/About/AboutReveal";
import ShutterTransition from "@/components/ShutterTransition/ShutterTransition";
import ProjectsRoute from "@/pages/Projects/ProjectsRoute";
import RingGallery from "@/components/RingGallery/RingGallery";
import ClientShowcase from "@/components/ClientShowcase/ClientShowcase";
import Testimonials from "@/pages/Testimonials/Testimonials";
import RocketJourney, { FLIGHT_VH } from "@/pages/Awards/RocketJourney";
import Awards from "@/pages/Awards/Awards";
import BranchesMap from "@/pages/Branches/BranchesMap";
import ScrollCover from "@/components/ScrollCover/ScrollCover";
import WorkInMotion from "@/pages/WorkInMotion/WorkInMotion";
import SectionShutter from "@/components/SectionShutter/SectionShutter";
import FAQChatAccordion from "@/components/FAQ/FAQChatAccordion";
import ContactSpotlight from "@/components/ContactSpotlight/ContactSpotlight";
import Footer from "@/components/Footer/Footer";

export default function HomeRest({ reduced, theme = "light" }) {
  const shutterColor = theme === "dark" ? "#141923" : "#DDD8CE";
  // the About bars close in the orbit's own background colour, so the Services orbit continues the same page
  const orbitColor = theme === "dark" ? "#0d1118" : "#e9e6df";

  return (
    <>
      <AboutReveal />
      <ShutterTransition color={orbitColor} />
      {/* Key Facts + the Projects slider were removed: straight on to the orbit */}
      <RingGallery overlapTop={false} />
      {/* the /projects page itself stays (navbar "Projects", "Explore our work") */}
      <ProjectsRoute />
      <RocketJourney>
        <Testimonials base={<ClientShowcase />} flightVh={FLIGHT_VH} />
      </RocketJourney>
      <BranchesMap />
      <ScrollCover base={<Awards />} panelColor={theme === "dark" ? "#0b0e14" : "#E9E6DF"}>
        <WorkInMotion />
        {!reduced && <SectionShutter color={shutterColor} />}
      </ScrollCover>
      <FAQChatAccordion />
      <ContactSpotlight />
      <Footer />
    </>
  );
}
