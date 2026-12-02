// Purpose: Implement the Awards pages module, keeping this responsibility separate for maintainability.
import { HoverIndexList } from "@/components/features/hover-index-list";

/**
 * Awards & Milestones – "the Moon". The rocket journey (RocketJourney.jsx)
 * lands here: the landing circle is the same paper colour as this section, so
 * the hand-over is seamless. Edit the five rows in
 * src/components/features/hover-index-list.tsx (DEFAULT_ITEMS).
 */
export default function Awards() {
  return (
    <div
      id="c-awards"
      /* at least one full screen: on phones the list is shorter than the screen, and while ScrollCover
         pins it the page's dark background used to show underneath as a black block */
      style={{ background: "var(--awards-bg, #E9E6DF)", minHeight: "100lvh", display: "flex", flexDirection: "column", justifyContent: "center" }}
    >
      <HoverIndexList
        eyebrow="Recognition"
        title={<>Awards &amp;<br />milestones</>}
        intro="Five defining moments from the road so far, from entrepreneurship stages to global creator summits in Mumbai. Hover a row to see the moment, or open it for the story of how human leadership drives our AI innovation."
      />
    </div>
  );
}
