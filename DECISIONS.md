# DECISIONS.md

This document tracks all decisions, architectural choices, and sensible defaults adopted whenever an implementation detail was UNCONFIRMED in `ANALYSIS.md` or required customization per `BUILD.md`.

---

## Milestone 1: Scaffold + Backend

### 1. Database & Port Configuration
- **Port Selection**:
  - Express backend runs on `http://localhost:5001` (to prevent collision with common local services on 5000).
  - Vite frontend runs on `http://localhost:5173`.
  - MongoDB connection string: `mongodb://127.0.0.1:27017/k95_portfolio`.
- **Project Model**:
  - Fields implemented: `title` (String), `slug` (String, unique), `category` ([String]), `coverImage` (String), `description` (String), `order` (Number), `lang` (String enum `['en', 'it']`).
  - Added indexes on `{ slug: 1, lang: 1 }` and `{ order: 1 }`.
  - Seeded 20 initial placeholder projects using diverse architectural, digital, and industrial design briefs with high-resolution Unsplash images.

### 2. Client Routing Structure
- Configured routes using `react-router-dom` v6:
  - `/` redirects to `/en`
  - `/:lang` (supports `en` and `it`, defaults invalid prefixes to `en`)
  - `/:lang/works`
  - `/:lang/studio`
  - `/:lang/contacts`
  - `/:lang/:slug` (individual project view)

### 3. Lenis Smooth Scroll Configuration
- **Parameters**:
  - `lerp: 0.05`
  - `smoothWheel: true`
  - `wheelMultiplier: 1`
  - `touchMultiplier: 1`
  - `syncTouch: true`
  - `syncTouchLerp: 0.05`
- **Ticker / Loop Architecture**:
  - Attached to an independent `requestAnimationFrame` loop, verified from production bundle `Cx6gWqY_.js` (NOT hooked to GSAP ticker).
  - Listens to `(prefers-reduced-motion: reduce)`; completely disabled/destroyed if matched.
- **Central Configuration**:
  - Values extracted and centralized in [`client/src/config/animations.js`](file:///Users/macbook/Desktop/evakee/client/src/config/animations.js).

### 4. Known Differences from Target Reference (M1 Scope)
- **Visuals**:
  - M1 is purely the scaffold and data layer. The Three.js 3D cylindrical gallery, custom blend-mode cursor, boot loader, character-roll nav hover, and mobile overlay menu will be integrated in M2 and M3.
  - Basic grid view of the 12 selected projects renders on the home route to verify the end-to-end API connection and Lenis scrolling behavior.


---

## Milestone 2: Tokens + UI Chrome

### 1. CSS Custom Properties & Breakpoints
- **Design Tokens**: Configured in [`client/src/index.css`](file:///Users/macbook/Desktop/evakee/client/src/index.css):
  - Colors: `--color-bg: #1500e1; --color-white: #ffffff; --color-glass: rgba(28,28,28,0.1); --color-glass-border: hsla(0,0%,100%,0.2); --page-shade-color: #0c0a0c;`
  - Margins: `--margin: 58px` for `>= 1024px`, `40px` for `768px–1023px`, and `30px` for `<= 767px`.
  - Type scale: em ratios relative to 16px (`--typesize-35: 2.188em`, `--typesize-28: 1.75em`, `--typesize-25: 1.563em`, `--typesize-20: 1.25em`, `--typesize-18: 1.125em`, `--typesize-16: 1em`, `--typesize-14: 0.875em`).

### 2. Desktop Navigation & Character-Roll Hover
- Logo `STUDIO` pinned to top-left.
- Links `ALL WORKS`, `STUDIO`, `CONTACT` with `.char-top` and `.char-bot` character-split roll:
  - Transition: `0.35s cubic-bezier(0.4, 0, 0.2, 1)` with `calc(var(--i) * 40ms)` stagger.
  - Active-link dot indicator with enter `0.26s cubic-bezier(0.22, 1, 0.36, 1)` and exit `0.5s cubic-bezier(0.4, 0, 0.2, 1)`.
- Language switch `IT / EN` at right with 0.5 opacity, 1 on hover/active, and `pointer-events: none` on current selection.

### 3. Mobile Navigation (<= 768px)
- Desktop links hidden, replaced with glass `MENU` pill at top-right.
- Full-screen overlay menu with 13vw uppercase links and character entrance stagger `0.6s cubic-bezier(0.4, 0, 0.2, 1)` with delay `calc(0.15s + var(--j) * 40ms)`.

### 4. RINGS / SPIRAL Toggle Pill
- **Responsive Positioning**:
  - `> 1300px`: Centered at `top: 31px; left: 50%; transform: translateX(-50%)`.
  - `<= 1300px`: Repositioned to `bottom: 24px; left: var(--margin)`.
- **Sliding Indicator**:
  - `background: #ffffff1f; border-radius: 999px; inset: 5px; width: calc(50% - 7px)`.
  - Spiral mode translates by `calc(100% + 4px)` over `0.42s cubic-bezier(0.22, 1, 0.36, 1)`.
  - Button text transitions color `0.22s ease` from `#ffffff8c` to active white.

### 5. Home 3-Column Footer
- 3 columns:
  - Left: `INDEPENDENT DESIGN & ART DIRECTION`.
  - Center: `12 / 20 selected Works` linking to `/works`.
  - Right: `© 2026 STUDIO`.
- Responsive behavior: On `<= 1300px`, left and right columns hide; center links aligns bottom-right (`right: var(--margin)`). On `<= 767px`, the word "selected" is hidden via media query.
- GSAP ScrollTrigger reveal: `y: 0`, `opacity: 1`, `1s expo.out`, stagger `0.05`, `start: "top 85%"`.

### 6. Custom Difference Cursor (Desktop Only)
- 15px white circle with `mix-blend-mode: difference`, fixed, `pointer-events: none`, `z-index: 2147483647`. Over `#1500e1` background, appears as bright yellow-green.
- Smooth mouse-following via rAF lerp factor (`0.18`).
- Hovering over `a, button, [data-hover]`, or receiving a `mesh-hover` event expands cursor to 45×45 transparent circle with 1px white border.
- Hidden completely on touch devices via `@media (hover: none)`.

### 7. Boot Loader
- Fullscreen overlay with counter animating 0 to 100 over ~2.2s.
- Central patch expands over 1s `expo.inOut`, followed by loader fading with `opacity: 0 + blur(28px)` over `0.9s cubic-bezier(0.22, 1, 0.36, 1)`.
- Dispatches `app:loading:end` event. Skipped automatically when `prefers-reduced-motion` is enabled.

### 8. Known Differences from Target Reference
- **Three.js WebGL Gallery**: Still shows placeholder gallery canvas area; scheduled for M3.
- **Center 3D Torus Knot**: Scheduled for M3.

---

## Milestone 3: Home 3D Gallery (Three.js)

### 1. Scene Architecture
- **5 Ring Groups x 12 Cards = 60 Meshes**:
  - Meshes cycle sequentially through the project data seeded from MongoDB.
  - Ring Groups are initialized at Y coordinates `c * rowSpacing - (5 - 1) * rowSpacing / 2` (where `c = 0..4`).
- **Camera & Layout Configuration**:
  - Implemented exact responsive layout settings from reverse engineering:
    - `>= 1024px`: `fov: 50, cameraZ: 13, radius: 7.8, panelW: 1.4 * 1.1, panelH: 1.9 * 1.1, rowSpacing: 7.0`
    - `< 1024px landscape`: `fov: 60, cameraZ: 11, radius: 6.5, panelW: 1.2 * 1.1, panelH: 1.6 * 1.1, rowSpacing: 4.0`
    - `< 1024px portrait`: `fov: 65, cameraZ: 9, radius: 5.5, panelW: 1.0 * 1.1, panelH: 1.4 * 1.1, rowSpacing: 6.5`
    - `< 768px`: `fov: 70, cameraZ: 9.5, radius: 4.6, panelW: 1.0 * 1.1, panelH: 1.4 * 1.1, rowSpacing: 3.8`
    - `< 500px`: `fov: 70, cameraZ: 7.5, radius: 4.5, panelW: 1.0 * 1.1, panelH: 1.4 * 1.1, rowSpacing: 5.5`
- **Device Pixel Ratio (DPR)**:
  - Capped at `2.0` on desktop, `1.5` on mobile.

### 2. Mathematics: Rings vs. Spiral
- **Per Card Positioning**:
  - `thetaRing = (S + 0.5 * c) / 12 * 2 * PI`
  - `thetaSpiral = S / 12 * 2 * PI`
  - `ySpiral = (S / 12 - 0.5) * rowSpacing` (driven by column index `S`, NOT row index `c`).
- **Morphing Function `morph(e)`**:
  - `radius = R * (1 - 0.28 * e)`
  - `theta = thetaRing + (thetaSpiral - thetaRing) * e`
  - `x = cos(theta) * radius`, `z = sin(theta) * radius`
  - `card.position.y = ySpiral * e`
  - `card.rotation.y = -(theta - PI / 2)`
  - Card scale factor lerps from `1.0` to `1.26` (desktop) or `0.88` (mobile portrait).
- **Rings / Spiral Toggle Transition**:
  - Frame-based exponential spring: `ee += (J - ee) * (1 - Math.exp(-3.2 * dt))` where `J = 0` (rings) or `1` (spiral). No GSAP used for WebGL morphing, matching original bundle behavior.

### 3. Physics, Scrolling & Group Wrapping
- **Wheel & Touch Drag**:
  - Target updates: `Re -= dy * 0.005`, `L += dy * 0.004` (clamped `[-2, 2]`).
  - Smoothed frame updates: `De += (Re - De) * 0.1`, `velocity = De - prevDe`.
  - Momentum decay: `L *= Math.pow(0.92, dt * 60)`.
  - Continuous cylinder spin: `Te += (0.08 + L) * dt`.
- **Whole Group Wrapping**:
  - Total stack height: `totalH = 5 * rowSpacing`.
  - When `group.position.y > totalH / 2 + rowSpacing`, teleports down: `group.position.y -= totalH`.
  - When `group.position.y < -totalH / 2 - rowSpacing`, teleports up: `group.position.y += totalH`.
  - Card textures remain static on wrap (no dynamic texture swapping).

### 4. Custom Shaders (GLSL)
- **Vertex Shader**:
  - Horizontal parabolic bend `uBendH` driven by rotational momentum `L * 0.1` (clamped `[-0.25, 0.25]`).
  - Vertical parabolic bend `uBendV` driven by vertical scroll velocity `velocity * 8` (clamped `[-0.15, 0.15]`).
  - Subtle procedural idle wave: `dz = sin(uv.y * 6.283 + t * 0.55 + phase) * sin(uv.x * 3.14 + t * 0.35 + 1.3 * phase) * 0.016`.
- **Fragment Shader**:
  - Texture sampling with depth fade into `#1500e1` (`uDepthNear = cameraZ * 0.58`, `uDepthFar = cameraZ * 1.85`, `uDepthStrength = 0.22`).

### 5. Card Entrance & Interaction
- **Staggered Entrance**:
  - Each card delays entrance fade by `840ms + random * 980ms`, fading `uOpacity` from `0` to `1` over `600ms`.
- **Raycaster & Floating Label**:
  - Enabled only when `hover: hover` is matched.
  - Dispatches `mesh-hover` event to expand custom difference cursor.
  - Displays floating frosted glass pill label with project title (`16px bold`) and category (`14px opacity 0.7`).
  - Clicking an active card navigates to `/:lang/:slug`.

### 6. Center Chrome Torus Knot
- Replaces proprietary `rosa.glb` model with a procedural chrome Torus Knot.
- Scale targets: `portrait < 768px: 6.5`, `< 500px: 3.5`, `< 768px: 4.0`, `< 1024px: 4.5`, desktop: `6.5`.
- Rotation: `rotation.z = -0.2` (tilt), `rotation.y = -Te * 2` (counter-rotates at 2x cylinder speed), completely ignores rings/spiral toggle.
- Materials:
  - Desktop: `MeshPhysicalMaterial` (color `#98a3b8`, roughness `0.042`, metalness `1.0`, clearcoat `0.95`, clearcoatRoughness `0.022`, envMapIntensity `2.35`).
  - Mobile: `MeshStandardMaterial` (color `#98a2b6`, roughness `0.16`, metalness `1.0`, envMapIntensity `1.8`).
- Environment: Three.js `RoomEnvironment` PMREM (sigma `0.04`).
- Lights: 3 Directional lights (`#aac8ff`, `#ffc28a`, `#ffffff`) + Ambient white `0.2`.
- Mobile init delay: scene mounts after a `1400ms` timeout on mobile devices.

---

## Milestone 4: Secondary Pages (/works, /studio, /contacts, /:slug)

### 1. Reusable Reveal Composable / Hook
- **`useRevealClipPath`** ([`client/src/hooks/useRevealClipPath.js`](file:///Users/macbook/Desktop/evakee/client/src/hooks/useRevealClipPath.js)):
  - Outer item clip-path animation: `clipPath: inset(100% 0 0 0) -> inset(0% 0 0 0)` over `1.2s expo.out`.
  - Inner media scale animation: `scale: 1.5 -> 1.0` over `2.0s expo.out`.
  - ScrollTrigger: `start: "top 88%", once: true`.

### 2. /works (All Works Grid)
- **Layout & Structure**:
  - Responsive project grid with auto-fill minmax(320px, 1fr) and gap 40px.
  - Each project card utilizes the `useRevealClipPath` animation hook.
  - Hover effect: Image scales up to `1.06` with subtle contrast & brightness lift on pointer hover, with `0.6s cubic-bezier(0.22, 1, 0.36, 1)` transition.

### 3. /studio (About & Services)
- **Pinned Hero**:
  - GSAP ScrollTrigger pins the hero section with `scrub: 0.12`, `pinType: "transform"`, and `anticipatePin: 0.8`.
  - Pin scroll length: `window.innerHeight * Math.max(1.5, sections * 0.62)`.
- **Image Parallax**:
  - Workshop image parallax scrubbed from `yPercent: 8` to `yPercent: -30` between `top bottom` and `bottom top`.
- **Services & Awards Line Animations**:
  - Service lines scale horizontally (`scaleX: 0 -> 1`) with `1.1s expo.out` and stagger `0.12` triggered at `top 90%`.
  - Accolades/award lines scale horizontally (`scaleX: 0 -> 1`) with `1.1s expo.out` and stagger `0.08` triggered at `top 94%`.

### 4. /contacts (Inquiries & 3D Interactive Object)
- **Kinetic Letter / Envelope 3D Object**:
  - Procedural chamfered box mesh with `MeshPhysicalMaterial` (color `#98a3b8`, metalness `1.0`, roughness `0.042`, clearcoat `0.95`, clearcoatRoughness `0.022`, envMapIntensity `2.35`).
  - Lighting: 3 directional lights + ambient fill with `RoomEnvironment` PMREM reflections.
  - Scroll velocity reaction: Tracks scroll delta per frame and smooths with `smoothedSpeed += (rawSpeed - smoothedSpeed) * 0.35` (reproducing the exact reverse-engineered formula `W = lerp(W, l, 0.35)` from `DNZzL8F-.js`).
- Large interactive email contact link, studio location metadata (Catania & Milan), and social footer links.

### 5. /:slug (Project Case Study)
- **Expanding Hero Image**:
  - GSAP entrance expands the hero image from `width: 85vw, height: 60vh, borderRadius: 16px` to full-bleed `width: 100vw, height: 85vh, borderRadius: 0px` over `1.5s expo.inOut`.
- **Media Items Parallax Offset**:
  - 3 detail media cards initialized with vertical offsets `[60, 200, 340]px`, scrubbed to `y: 0` as the section scrolls into view from `top bottom` to `center center`.

### 6. Bilingual EN/IT Switching
- Language switch (`IT / EN`) switches routing between `/en/*` and `/it/*`.
- Fetches localized content from backend REST API (`/api/projects?lang=en` vs `/api/projects?lang=it`).

---

## Milestone 5: /works 3D Rebuild (Three.js Curved Cylinder Scene)

### 1. Header & Controls Redesign
- **Top Center Navigation**:
  - Implemented the centered glass pill switch (`GRID` / `LIST`) matching the home page `RINGS / SPIRAL` pill.
  - Active button highlights with sliding pill indicator (`0.42s cubic-bezier(0.22, 1, 0.36, 1)`).
- **Navigation Chrome**:
  - Logo on the left (`STUDIO`).
  - Desktop nav links (`ALL WORKS`, `STUDIO`, `CONTACT`) + language switch (`IT / EN`) right-aligned.
  - Language switch underlines removed (`text-decoration: none`).
- **Bottom Category Filter Dropdown**:
  - Centered bottom glass pill showing active category dot + name with count (e.g., `• ALL (20)`).
  - Clicking expands an accordion list (`ALL`, `BRANDING`, `DIGITAL`, `SPATIAL`) with smooth transition and `×` close button.

### 2. Layout, Grid & Cylinder Geometry
- **4 Columns Centered on Desktop (1440px)**:
  - Card width set to `13.5%` of viewport width units (`cardW = vWidthUnits * 0.135`).
  - Aspect ratio: `3/4` portrait (`cardH = cardW / 0.75`).
  - Column pitch: `23%` of viewport width units (`pitchX = vWidthUnits * 0.23`).
  - Row pitch: `1.55x` card height (`pitchY = cardH * 1.55`).
  - Cards scroll smoothly beneath the fixed top navigation bar.
- **Scroll Physics, Coordinates & Infinite Recycling Loop (`Un()`)**:
  - Removed hard bounding clamps on scroll accumulator `te`: continuous wheel or touch gestures now increment or decrement indefinitely without stopping.
  - Implemented dynamic virtual row recycling matching bundle function `Un()`:
    - Pre-allocates buffer rows (`Uo = 5` desktop, `zo = 2` mobile, `Ko = 3` tablet) above and below visible frustum bounds.
    - Uses modulo project lookup `Pt(row, col) = projects[((row * cols + col) % total + total) % total]` to seamlessly repeat project covers across cycles.
    - When topmost rows move beyond upper threshold (`frustumH / 2 + strideY * (bufferRows - 1)`), they teleport to the bottom (`homeY = lowestHomeY - strideY`), updating textures and project data.
    - When bottommost rows move beyond lower threshold (`-(frustumH / 2 + strideY * (bufferRows - 1))`), they teleport to the top (`homeY = highestHomeY + strideY`).
    - Both **Grid View** and **List View** now support uninterrupted infinite looping scrolling in both directions.
  - Integrates smooth damping via `0.08` lerp and drives parabolic bend distortion (`uBendV`).
- **Mobile (390px)**:
  - 2-column layout (`pitchX = vWidthUnits * 0.46`, `cardW = vWidthUnits * 0.38`).
- **Soft Cylindrical Curvature & Velocity Distortion**:
  - Radius: `cylRadius = 9.5` on desktop, `14.0` on mobile.
  - Cards tilt smoothly along cylinder arch (`rotation.y = -angle * 0.92`).
  - Outer columns top edge slopes subtly toward the center.
  - Scroll velocity dynamically drives vertical parabolic bend (`uBendV` clamped to `[-0.34, 0.34]` with `Fn = 0.013`).

### 3. Textures & Background
- **Textures**:
  - Removed all artificial labels, numbers, borders, and debug gradients.
  - Directly maps project `coverImage` URLs via `THREE.TextureLoader` (`crossOrigin = 'anonymous'`, `colorSpace = SRGBColorSpace`).
  - `preserveDrawingBuffer: true` configured on `THREE.WebGLRenderer` to ensure WebGL frame persistence during full-page screenshotting.
- **Background**:
  - Deeper blue scene color (`#0e009e`).
  - Faint dark background grid (`color: 0x050040`, `opacity: 0.35`) curved along the same cylindrical arch as the cards.

### 5. Navigation Bar Layout & Center Controls Alignment
- **Positioning**:
  - The navigation bar (`.nav`) uses `padding: 38px var(--margin)` and `display: flex; justify-content: space-between`.
  - Left: logo (`STUDIO`).
  - Right: navigation items (`ALL WORKS`, `STUDIO`, `CONTACT`) grouped together with the language toggle (`IT / EN`) with `gap: 50px`.
  - Center: Glass pills (`RINGS / SPIRAL` on `/` and `GRID / LIST` on `/works`) are fixed at `top: 25px` and horizontally centered (`left: 50%; transform: translateX(-50%)`) on the exact same horizontal axis as the nav items without any text collision.
- **WebGL Context Robustness**:
  - Attached `webglcontextlost` listeners and fallbacks to handle context recreation gracefully during rapid hot-reloading or multi-tab usage.
  - Added thorough disposal (`renderer.dispose()`, `renderer.forceContextLoss()`, geometry, textures, and PMREM maps) on component unmount.




