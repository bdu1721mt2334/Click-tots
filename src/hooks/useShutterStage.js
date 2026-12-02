// Purpose: Page state machine shared by the Blog, Career, Case Study, Services and Projects overlays.
//   hidden → opening → idle → closing (back to home: shrink into the button) | handoff (to another inner page:
//   stay put under the next page for a moment) → hidden.
//   The content is mounted from the very first frame of "opening", so it is revealed INSIDE the growing shape.
//   (Kept under its old name/shape so the overlays did not need restructuring.)
import { useCallback, useEffect, useRef, useState } from "react";
import { setScrollLocked } from "@/lib/scroll";
import { afterHandoff, markOpening, goingToAnotherPage } from "@/lib/pageReveal";

const OPEN_STAGES = new Set(["opening", "idle"]);

export function useShutterStage(open, _barCount, onEscape) {
  const [stage, setStage] = useState("hidden");
  const mounted = stage !== "hidden";
  const contentOn = mounted;

  useEffect(() => {
    if (open && !OPEN_STAGES.has(stage)) setStage("opening");
    else if (!open && OPEN_STAGES.has(stage)) setStage(goingToAnotherPage() ? "handoff" : "closing");
  }, [open, stage]);

  // handoff: keep the old page on screen until the next page has fully grown over it
  useEffect(() => {
    if (stage !== "handoff") return undefined;
    return afterHandoff(() => setStage("hidden"));
  }, [stage]);

  // while this page grows open, a page being left underneath waits for it
  useEffect(() => {
    if (stage !== "opening") return undefined;
    markOpening(true);
    return () => markOpening(false);
  }, [stage]);

  // the home page underneath stays paused while it is hidden; it wakes as soon as the page starts shrinking
  const pauseHome = mounted && stage !== "closing";
  useEffect(() => {
    if (!pauseHome) return undefined;
    setScrollLocked(true);
    return () => setScrollLocked(false);
  }, [pauseHome]);

  const escRef = useRef(onEscape);
  escRef.current = onEscape;
  useEffect(() => {
    if (stage !== "idle") return undefined;
    const onKey = (e) => e.key === "Escape" && escRef.current();
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [stage]);

  /** the reveal / shrink animation finished */
  const handleBarDone = useCallback(() => {
    setStage((s) => (s === "opening" ? "idle" : s === "closing" ? "hidden" : s));
  }, []);

  return { stage, contentOn, mounted, covering: false, leaving: false, handleBarDone };
}
