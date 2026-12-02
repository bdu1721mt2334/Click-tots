// Purpose: The looping robotic-hand clip of the home About section ("Human × AI").
//
// Why this file was rewritten
//   Before, a stock office photo (Unsplash) was drawn as the video's poster and as the error fallback. On a slow
//   connection, or whenever the clip had not started, visitors saw that photo instead of the robotic hand.
//   Also, the video was only started when the section toggled visibility; if it mounted AFTER that moment
//   (fast scroll right after load) nothing ever called play() and the poster stayed forever.
//
// Now
//   - no third-party image at all: until the first video frame is ready a dark brand-coloured backdrop is shown
//   - the clip starts itself the moment it can play, but only while the About layer is visible
//   - if the clip cannot be loaded the backdrop simply stays (never an unrelated photo)
//
// To self-host the clip (recommended for production): put it in /public/videos/ and change ASSET_ABOUT_VIDEO.
import { forwardRef, useEffect, useState } from "react";
import { PERF } from "@/lib/perf";

export const ASSET_ABOUT_VIDEO =
  "https://d8j0ntlcm91z4.cloudfront.net/user_38xzZboKViGWJOttwIXH07lWA1P/hf_20260508_215831_c6a8989c-d716-4d8d-8745-e972a2eec711.mp4";

const FILL = {
  position: "absolute",
  inset: 0,
  width: "100%",
  height: "100%",
  objectFit: "cover",
  display: "block",
};

// shown until the first video frame is ready (and if the clip fails): same dark space tone as the hero
const BACKDROP =
  "radial-gradient(60% 55% at 50% 45%, rgba(10,132,255,0.22) 0%, rgba(10,132,255,0) 70%), linear-gradient(180deg, #05070c 0%, #0a1020 100%)";

/**
 * visibleRef : ref whose .current is true while the About layer is on screen (set by AboutReveal)
 */
export const AboutVideo = forwardRef(function AboutVideo({ visibleRef, style, ...props }, ref) {
  const [videoReady, setVideoReady] = useState(false);
  const [videoError, setVideoError] = useState(false);

  // Mount the video only once the visitor starts scrolling / interacting, so the first paint (hero) stays light.
  const [activated, setActivated] = useState(() => typeof window !== "undefined" && window.scrollY > 10);
  useEffect(() => {
    if (activated) return undefined;
    const go = () => setActivated(true);
    const EVENTS = ["scroll", "wheel", "touchstart", "keydown", "pointerdown"];
    EVENTS.forEach((e) => window.addEventListener(e, go, { once: true, passive: true }));
    return () => EVENTS.forEach((e) => window.removeEventListener(e, go));
  }, [activated]);

  const startIfVisible = (e) => {
    setVideoReady(true);
    if (visibleRef?.current) e.currentTarget.play().catch(() => {});
  };

  return (
    <>
      <div aria-hidden="true" style={{ ...FILL, background: BACKDROP }} />
      {!videoError && activated && (
        <video
          ref={ref}
          src={ASSET_ABOUT_VIDEO}
          loop
          muted
          playsInline
          preload={PERF.saveData ? "metadata" : "auto"}
          aria-hidden="true"
          tabIndex={-1}
          disablePictureInPicture
          onLoadedData={startIfVisible}
          onCanPlay={startIfVisible}
          onError={() => setVideoError(true)}
          style={{
            ...FILL,
            opacity: videoReady ? 1 : 0,
            transition: "opacity 0.4s ease",
            transform: "translateZ(0)",
            ...style,
          }}
          {...props}
        />
      )}
    </>
  );
});

export default AboutVideo;
