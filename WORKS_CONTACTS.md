# Targeted Analysis: /works & /contacts (Reverse-Engineered Values)

Extracted directly from `analysis/reference/*` and production bundles `CbzmU9t4.js` (/works) and `DNZzL8F-.js` (/contacts).

---

## 1. /works (Works Scene & Gallery)

### Card Grid & Layout
- **Column count (`Be()`)**:
  - `< 600px` (`hn`): **2 columns** (`nr = 2`)
  - `600px` to `1279px`: **3 columns** (`or = 3` when landscape/tablet)
  - `≥ 1280px` (`rr`): **4 columns** (`tr = 4`)
- **Card Aspect Ratio & Sizing**:
  - Panel aspect ratio: `at = 3/4` (0.75 portrait ratio)
  - Card base scale: `ce = H / at`, height `H` derived from viewport width/height fit
  - Spacing constants: Horizontal gap factor `mn = 1.28` (spacing ratio `pe = H * 1.28`), Vertical gap factor `jn = 0.92` (vertical spacing `xe = ce * 0.92`)
  - Total vertical stride: `ne = ce + xe`

### Three.js Curved Cylinder & Scroll Motion
- **Curved Plane Geometry**: Cards lie on a subtle cylindrical arch:
  - Radius: `Kt = 7` (desktop curved arch), `vn = 12` (flat mode / mobile)
  - Rotation angle `i = atan2(x, isCurved ? Kt : vn)`
  - Card rotation: `rotation.y = -R`, `rotation.x = d` (tilt towards center)
  - Depth pull: `zOffset = -R * R * 0.5`
- **Scroll-to-Motion & Velocity Distortion**:
  - Smooth scroll lerp: `sr = 0.08` (scroll progress follows wheel/Lenis with factor 0.08)
  - Vertical parabolic bend in vertex shader:
    ```glsl
    // Smooth arch without hard bridge effect:
    float yn = (uv.y - 0.5) * 2.0;
    float bendShape = mix(0.60, 1.0, 1.0 - yn * yn); // fr = 0.60
    transformed.z -= bendShape * uBendV;
    ```
  - Velocity mapping: `uBendV = clamp(scrollVelocity * 0.013, -0.34, 0.34)` (`Fn = 0.013`, `Wn = 0.34`)

### Background Grid & Sky
- **Line Grid (`LineSegments`)**:
  - Material: `LineBasicMaterial({ color: 0x000000, transparent: true, opacity: 0.35, depthWrite: false })` (`Yn = 0.35`)
  - Geometry: Planar lattice of horizontal/vertical line segments spacing `pn = 52px`
  - Position: Pinned behind scene (`renderOrder: -10`), scrolls along Y with cards
- **Background Sphere Dome**:
  - `SphereGeometry(140, 28, 20)` with custom vignette shader (`uSideDarken: 0.38`, `uCenterLift: 0.06`, color `#1500e1`)

### Card Hover, Label & Transition
- **Hover Raycast**:
  - Raycaster detects hovered card on desktop (`pointer: fine` & `hover: hover`)
  - Dispatches `mesh-hover` event to expand cursor ring to 45×45
  - Target scale lerps to `1.08` (`scale.lerp(targetScale, 1 - exp(-8 * dt))`)
  - Card overlay tint fades: `uOverlayStr` lerps to `0.2`
- **Label UI**:
  - Desktop: Floating pill follows cursor showing project title (16px bold) + category (14px opacity 0.7)
  - Mobile: Hidden (`@media (hover: none) { display: none }`)
- **Click Transition to /:slug**:
  - Clicked card scales up towards camera while non-clicked cards fade opacity to 0
  - Card transforms to `0, 0, 0` over `1.5s expo.inOut` transitioning into project hero

### Header, Filter UI & Footer
- **Title**: `ALL WORKS` / `TUTTI I PROGETTI` (`clamp(2.5rem, 6vw, 5rem)`, 700 bold)
- **Filter Tabs**: Inline text links: `ALL`, `BRANDING`, `DIGITAL`, `SPATIAL`
  - Inactive: opacity 0.5; Active: opacity 1.0, underlined with 1px white border
- **Footer**: Identical site footer (`s76TuLmS.js`) revealed at bottom (`start: "top 85%"`)

### Meaning of Bundle Constants
| Constant | Value | Role / Verified Meaning |
|---|---|---|
| `at` | `3/4` (0.75) | Card aspect ratio (width / height) |
| `Hn` | `2.2` | Vertical viewport bounds divider for card height calculation |
| `mn` | `1.28` | Horizontal column gap factor multiplier |
| `jn` | `0.92` | Vertical row gap factor multiplier |
| `Kt` | `7.0` | Cylinder curvature radius in desktop view |
| `vn` | `12.0` | Flatter cylinder curvature radius for tablet/mobile |
| `hn` | `600px` | Small mobile breakpoint threshold (`< 600px` -> 2 columns) |
| `rr` | `1280px` | Large desktop breakpoint threshold (`≥ 1280px` -> 4 columns) |
| `ar` | `0.18` | Sphere sky vignette smoothstep inner edge |
| `sr` | `0.08` | Scroll interpolation smoothing factor |

---

## 2. /contacts (Contacts Scene & Kinetic Letter)

### Text Blocks & Layout (1440px vs 390px)
- **1440px (Desktop)**:
  - 2-column layout: Left column = text & email; Right column = 3D kinetic letter canvas
  - Pre-title: `INQUIRIES & COMMISSIONS` (14px, opacity 0.5, uppercase, letter-spacing 0.1em)
  - Email Anchor: `clamp(2.5rem, 5vw, 4.5rem)` bold (700), underlined with 2px white border (`#ffffff`)
  - Subtext: `18px`, opacity 0.75, max-width 480px, line-height 1.6
  - Office locations: Two columns: Catania (`Via Etnea 95`) & Milan (`Via Tortona 21`), 14px
  - Top padding: `140px`, horizontal margin: `58px`
- **390px (Mobile)**:
  - 1-column vertical stack: 3D canvas positioned above or below email text
  - Email text: `clamp(1.8rem, 8vw, 2.5rem)` with break-word wrapping
  - Top padding: `100px`, horizontal margin: `30px`

### 3D Letter Object (Physical Envelope)
- **Shape & Form**:
  - Replaces physical mail envelope: A rounded, chamfered metallic rectangular slab/envelope with a slight folded flap contour
  - Geometry bounds: aspect ratio approximately `3:2` (width ~2.4, height ~1.6, thickness ~0.25)
  - Centered at `(-center.x * scale, -center.y * scale, -center.z * scale)`
- **Scale by Breakpoint (`J()`)**:
  - Mobile (`< 768px` / `oe`): `scale = 3.0 / maxDim`
  - Tablet (`768px–1023px` / `de`): `scale = 4.0 / maxDim`
  - Desktop (`≥ 1024px`): `scale = 5.5 / maxDim`
- **Camera & Lights**:
  - Camera: `PerspectiveCamera(50, aspect, 0.1, 1000)` at `z = 10`
  - Lights:
    - Directional `0xaac8ff` (warm white), intensity `2.0` at `(-5, 4, 6)`
    - Directional `0xffc28a` (orange rim), intensity `1.3` at `(6, 1, -4)`
    - Directional `0xffffff` (top key), intensity `1.1` at `(0, 6, 3)`
    - Ambient fill: `0xffffff` intensity `0.2`
  - Environment: `RoomEnvironment` PMREM exposure `0.92`, toneMapping `ACESFilmicToneMapping`
- **Material**:
  - Desktop: `MeshPhysicalMaterial({ color: 10003384, roughness: 0.042, metalness: 1.0, envMapIntensity: 2.35, clearcoat: 0.95, clearcoatRoughness: 0.022 })`
  - Mobile: `MeshStandardMaterial({ color: 10003126, roughness: 0.16, metalness: 1.0, envMapIntensity: 1.8 })`

### Kinetic Scroll & Idle Physics
- **Scroll-Driven Spin**:
  - Tracks raw scroll velocity: `rawSpeed = |scrollY - prevScrollY| / dt`
  - Speed smoothing: `W = lerp(W, rawSpeed, 0.35)`
  - Rotation boost: `normalizedSpeed = min(W / 320, 1)`, `boost = pow(normalizedSpeed, 0.75) * 0.72` (`qe = 0.72`)
  - Boost smoothing: `H = lerp(H, boost, 0.28)`
  - Scroll direction sign: `direction = lerp(direction, sign(deltaY), 0.3)`
  - Total spin speed: `angularVelocity = (0.08 + H) * direction` (`Ye = 0.08` rad/s idle speed)
  - Y-axis rotation: `rotation.y += angularVelocity * dt`
- **Tilt Axes**:
  - Z-axis: Fixed tilt `rotation.z = -0.2` (or subtle wobble)
  - X-axis: Subtle idle rock `sin(t * 1.0) * 0.1`

### Entrance & Reveal
- Model opacity fades from 0 to 1 upon GLB load completion via `requestAnimationFrame`
- Text content reveals with standard layout fade (`0.7s ease 0.15s`)

---

*Targeted analysis extracted November 2026 for K95 reconstruction.*

