GOAL: Make the site feel light and smooth. Fix lag on page-to-page transitions and content reveals on every route, and add a K95-style transition when opening a project from All Works. The home→project transition is handled by a separate spec; leave it untouched.

SCOPE: Do not explore the whole repo. Open only: App.jsx (router/layout), the page-transition wrapper, nav, cursor, Lenis setup, animations.js, the All Works page, the project page hero, one representative page (Contact), and the shared reveal/text-animation component. Do not read ANALYSIS files or bundles. If a step can't be done as written, say so in your reply. Do not substitute different animations.

STEP 1 - MEASURE (before changing anything; max 10 lines in your reply)
Add a temporary ?debug=1 HUD (fps, frame ms, route, number of rAF loops, canvas DPR). Report: how many separate rAF/ticker loops exist; whether Lenis and GSAP share one ticker; whether nav/cursor/canvas remount on navigation; whether AnimatePresence mode="wait" (or similar) creates a blank gap; whether reveals animate layout properties (top/left/width/height) or cause React state updates per frame.

STEP 2 - FIX (apply everything that is true in the code)

A. Persistent shell
Nav, cursor, background color, Lenis and any canvas live above <Routes> and never remount. The background color sits on the shell, so there is never a white or black flash.

B. Page switch = exit then enter, no cut (all routes except the two project-open transitions)
- Exit: current page content opacity 1→0 and translateY 0→-24px, 0.45s, power2.in. Lenis stopped, pointer-events off.
- Enter: scroll to top instantly (Lenis.scrollTo(0,{immediate:true})) BEFORE the new content shows, then reveal. Total blank gap under 0.15s.
- Navigate only after the exit finishes. Ignore clicks during a transition. A same-route click does nothing.

C. Content reveal (one reusable component/hook, used everywhere)
- Titles: split into lines, each line overflow:hidden, inner yPercent 110→0, stagger 0.07, 0.9s, expo.out, starting 0.1s after the enter phase begins.
- Body text, images, graphics/3D: opacity 0→1 and y 24→0 (graphics: scale 0.9→1), 0.7s, power3.out, stagger 0.08.
- Animate ONLY transform, opacity and clip-path. No layout properties, filter/blur or box-shadow animation.
- Trigger on the enter phase, not on mount, so nothing animates behind the exit.
- Offscreen items reveal on scroll via one shared IntersectionObserver or ScrollTrigger batch, not one observer per element.

D. Performance
- One animation clock: drive Lenis from gsap.ticker (lenis.raf inside gsap.ticker.add, gsap.ticker.lagSmoothing(0)). No extra requestAnimationFrame loops.
- No React setState inside any rAF/scroll/mousemove handler. Cursor and parallax move via refs and gsap.quickTo.
- WebGL: pixelRatio = min(devicePixelRatio, 1.5); antialias off if the shader doesn't need it; stop rendering when the canvas is offscreen or the tab is hidden; dispose geometries/materials/textures on unmount; reuse textures across pages.
- Preload the next route's critical images/textures on link hover (decode() before showing). Images get width/height, loading="lazy" below the fold, modern formats, no layout shift.
- Fonts: preload the main font, font-display: swap, so text never reflows during a reveal.
- will-change: transform only while an element animates, removed after.
- Remove heavy CSS that runs during scroll (backdrop-filter, large mix-blend-mode areas, huge box-shadows) on the nav and overlays, or replace with a flat color.

E. Constants
Put every duration, ease, stagger and distance in animations.js under PAGE_TRANSITION, REVEAL and WORKS_TO_PROJECT, with a global timeScale (default 1) and a ?slow=N URL multiplier.

F. prefers-reduced-motion
0.25s opacity cross-fade only, no movement.

G. ALL WORKS → PROJECT OPEN (match the K95 reference video)
Values live in animations.js under WORKS_TO_PROJECT and are scaled by timeScale.
1. t=0: click on card C. Lenis stopped, pointer-events off, further clicks ignored. The grid keeps rendering (no unmount, no freeze). Its drift/tilt eases to velocity 0 over 0.5s, power2.out.
2. t=0 to 0.7s: ALL cards (C included) fade opacity 1→0, stagger 0.03 by distance from C, power2.inOut. Opacity only, no scale, no blur, no expanding card.
3. t=0.7s: navigate() to the project. The route mounts with the shell (blue bg, nav, cursor) untouched. The project hero plane and texture are preloaded during steps 1-2 (decode before showing), so there is no pop-in or blank frame.
4. Hold an empty blue beat of 0.25s.
5. Title and year appear BEFORE the image. The title slides up from a line mask (yPercent 110→0). The year fades in and rises (y 16→0). 0.8s, expo.out, stagger 0.1.
6. Hero image: starts 0.3s after the title begins. It reveals as a centered portrait block via clip-path inset(100% 0 0 0)→inset(0), with image scale 1.15→1, 1.1s, power3.out.
7. Browser back to /works: hero fades out 0.4s, then grid cards fade in with stagger 0.04, 0.7s, power2.out.
8. Reduced motion: 0.25s cross-fade only.
9. Direct URL load or refresh on a project page: skip the transition and run steps 5-6 only.
Constraints: no depth fade, no tint, no layout-property animation, correct sRGB output. If the grid is WebGL, hide the card meshes and stop rendering only after the fade ends.

STEP 3 - VERIFY
Report before/after fps and frame ms for: Works→Contact→Works, and Works→project→back. List every file changed with a one-line reason. Remove the HUD unless ?debug=1. State plainly any step you could not do as written.

DO NOT: substitute different animations, touch the home→project transition, add new dependencies, or refactor unrelated code.