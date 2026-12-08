# Goal
Rebuild the front-end behavior of https://k95.it/en as a learning project,
matching layout, typography, animation timing/easing, and responsive
behavior as closely as possible. Use my own placeholder content, logo and
images (do not copy their assets or text).

# Stack (MERN)
- Frontend: React + Vite, GSAP, Lenis, react-router, CSS Modules or Tailwind
  (three/ogl only if the gallery needs WebGL)
- Backend: Node + Express REST API
- Database: MongoDB (Mongoose)
- Structure: /client and /server in one repo

# Phase 1: Analyze (write findings to ANALYSIS.md, don't build yet)
1. Open the site in the browser at widths 1440, 1024, 768 and 390.
2. Screenshot every section and state at each width.
3. Detect libraries (gsap, lenis, three, framer-motion) and versions.
4. Download the JS/CSS bundles and extract: easings, durations, delays,
   scroll triggers, and the logic behind the hover text-roll and the
   Rings/Spiral toggle.
5. List fonts, sizes (including clamp values), colors, spacing, and every
   breakpoint where the layout changes.
6. Record mobile vs desktop differences (hover vs tap, nav, gallery).

# Phase 2: Backend
- Project model: title, slug, category[], coverImage, description,
  order, lang (en/it).
- Routes: GET /api/projects, GET /api/projects/:slug
- Seed script with 12 placeholder projects.

# Phase 3: Frontend, one component at a time
Nav (with text-roll hover), then hero, then gallery, then Rings/Spiral
toggle, then project page, then footer, then EN/IT switch.
After each component, screenshot mine vs theirs at the same widths,
list the differences, and fix them before moving on.

# Rules
- Report anything you can't determine instead of guessing.
- Keep all animation values (durations, eases) in one config file.
- Respect prefers-reduced-motion.
- Test the layout at 390px before 1440px (mobile first).