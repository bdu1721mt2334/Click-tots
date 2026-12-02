// Purpose: Shared animated background for the inner pages (Career, Case Study, Blog, Projects).
//   Layer 1: soft top spotlight, two slow drifting glows and a faint blueprint grid (pageBackground.css).
//   Layer 2: the "crew" constellation canvas – stars link up into a network and reach out to the cursor.
//   Render it as the first children of a position:relative / absolute page container, behind the scroller.
//   The canvas listens for the pointer on that container, so it must not sit inside a pointer-events:none box.
import SpaceBackdrop from "@/components/SpaceBackdrop/SpaceBackdrop";
import "./pageBackground.css";

export default function PageBackground({ theme = "dark", scrollRef, tintA, tintB }) {
  const style = {};
  if (tintA) style["--pg-blob-a"] = tintA;
  if (tintB) style["--pg-blob-b"] = tintB;

  return (
    <>
      <div aria-hidden="true" className="pg-bg" data-theme={theme} style={style}>
        <div className="pg-spot" />
        <div className="pg-blob pg-blob--a" />
        <div className="pg-blob pg-blob--b" />
        <div className="pg-grid" />
      </div>
      <SpaceBackdrop variant="crew" scrollRef={scrollRef} theme={theme} />
    </>
  );
}
