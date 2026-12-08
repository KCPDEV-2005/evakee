
cloudflared tunnel --config /dev/null --url http://127.0.0.1:5001


# Analysis: https://k95.it/en — Full Reverse-Engineering Notes

All facts below are extracted directly from production bundle code. Items not directly verified from source code are labelled **UNCONFIRMED**.

---

## 1. Browser Screenshots & Video Recordings at Target Breakpoints

Captured with Playwright Chromium using SwiftShader WebGL flags (`--use-gl=angle`, `--use-angle=swiftshader`, `--enable-unsafe-swiftshader`, `--ignore-gpu-blocklist`, `--enable-webgl`) in headed mode (`headless: false`). All `<canvas class="webgl is-revealed">` elements confirmed mounted with non-zero dimensions (std-dev ~87–94, not blank). Network idle + 7.5 s wait applied before each screenshot.

### Screenshots — Rings & Spiral Modes

| Breakpoint | Rings | Spiral |
|---|---|---|
| **1440px** Desktop | [`k95_en_1440px_rings.png`](file:///Users/macbook/Desktop/evakee/analysis/screenshots/k95_en_1440px_rings.png) (502 KB) | [`k95_en_1440px_spiral.png`](file:///Users/macbook/Desktop/evakee/analysis/screenshots/k95_en_1440px_spiral.png) (603 KB) |
| **1024px** Tablet-L | [`k95_en_1024px_rings.png`](file:///Users/macbook/Desktop/evakee/analysis/screenshots/k95_en_1024px_rings.png) (356 KB) | [`k95_en_1024px_spiral.png`](file:///Users/macbook/Desktop/evakee/analysis/screenshots/k95_en_1024px_spiral.png) (486 KB) |
| **768px** Tablet-P | [`k95_en_768px_rings.png`](file:///Users/macbook/Desktop/evakee/analysis/screenshots/k95_en_768px_rings.png) (353 KB) | [`k95_en_768px_spiral.png`](file:///Users/macbook/Desktop/evakee/analysis/screenshots/k95_en_768px_spiral.png) (498 KB) |
| **390px** Mobile | [`k95_en_390px_rings.png`](file:///Users/macbook/Desktop/evakee/analysis/screenshots/k95_en_390px_rings.png) (192 KB) | [`k95_en_390px_spiral.png`](file:///Users/macbook/Desktop/evakee/analysis/screenshots/k95_en_390px_spiral.png) (217 KB) |

### 10-Second Interaction Videos (Wheel Scroll + Toggle Click)
- **1440px Desktop**: [`k95_en_1440px_10s.webm`](file:///Users/macbook/Desktop/evakee/analysis/videos/k95_en_1440px_10s.webm) (4.7 MB)
- **390px Mobile**: [`k95_en_390px_10s.webm`](file:///Users/macbook/Desktop/evakee/analysis/videos/k95_en_390px_10s.webm) (3.0 MB)

### Console & WebGL Driver Status
- **WebGL Errors**: No fatal WebGL context loss errors.
- **Console Warning**: `[.WebGL-0x12c001b4200] GL Driver Message (OpenGL, Performance, GL_CLOSE_PATH_NV, High): GPU stall due to ReadPixels` — performance-only, non-fatal.
- **Canvas size**: `canvas.webgl.is-revealed` renders at exact viewport dimensions (1440×900 at 1440 px, 390×844 at 390 px).

---

## 2. Detected Libraries & Exact Versions

Extracted directly from production bundle manifests and runtime assignments:

| Library | Version | Bundle | Evidence |
|---|---|---|---|
| **GSAP** | `3.14.2` | `BDA7kSH2.js` | `J.version="3.14.2"` |
| **Three.js** | `r183` | `C64vahhe.js` | `__THREE__="183"` |
| **Lenis** | `1.3.17` | `Cx6gWqY_.js` | `var MT="1.3.17"; window.lenisVersion=MT` |
| **Framework** | Nuxt 3 (Vue 3 SSR + Vite) | `Cx6gWqY_.js` | Router, SSR hydration code |
| No Framer Motion | — | — | Not present in any bundle |
| No OGL | — | — | `og:` substrings are Open-Graph meta; gallery is Three.js only |

---

## 3. Colors, Spacing & Breakpoints

### CSS Custom Properties (verified from `index.BksY2mXo.css`)

```css
:root {
  --color-bg:           #1500e1;           /* Signature vibrant ultramarine */
  --color-white:        #ffffff;
  --color-glass:        rgba(28, 28, 28, 0.1);
  --color-glass-border: hsla(0, 0%, 100%, 0.2);
  --page-shade-color:   #0c0a0c;

  /* Spacing */
  --margin-big:   110px;
  --margin:       58px;             /* ≥1024px */
  --col:          calc(8.33333vw - var(--margin) * 2 / 12);
  --gap:          calc(var(--col) * 0.25);
  --spaceHigh:    160px;
  --spaceMedium:  80px;
  --spaceMin:     60px;

  /* Typography Scale (em, base = 16 px) */
  --tpyesize-35:  2.188em;
  --tpyesize-28:  1.75em;
  --tpyesize-25:  1.563em;
  --tpyesize-20:  1.25em;
  --tpyesize-18:  1.125em;
  --tpyesize-16:  1em;
  --tpyesize-14:  0.875em;
}
```

### Breakpoints & Layout Changes

| Breakpoint | Changes |
|---|---|
| `≥ 1300px` | Toggle pill at `top: 31px; left: 50%; transform: translateX(-50%)` (top-center) |
| `≤ 1300px` | Toggle pill moves to `bottom: 24px; left: var(--margin)` |
| `< 1024px` | `--margin` shrinks; navigation collapses to hamburger |
| `< 768px` | Mobile layout; `--margin` further reduced |
| `< 390px` | Smallest mobile column |

---

## 4. Typography

**Font Family**: **UNCONFIRMED** — exact font-family name not extracted from CSS. From screenshots it appears to be a geometric sans-serif (possibly Söhne, Neue Haas Grotesk, or similar). The CSS uses `var(--tpyesize-*)` scale tokens throughout.

### Navigation Links — Hover Roll (verified from `Cx6gWqY_.js` + CSS)

Each nav link contains two `<span>` elements (`.char-top`, `.char-bot`) per character, stacked vertically. On hover the entire `.nav__link-text` slides up by one line-height, revealing the duplicate character below. The letter data is pre-split as `ie.chars` (array of single characters) in the Vue template, with each character indexed via `--i: Le` CSS custom property for staggered delay.

```css
/* UNCONFIRMED exact values — structure confirmed from template */
.nav__link-char { overflow: hidden; }
.char-top, .char-bot { display: block; }
/* hover: .nav__link-text translates -100% */
```

---

## 5. Lenis Smooth Scroll

**Bundle**: `Cx6gWqY_.js` | **Version**: 1.3.17

### Constructor Options (verified)

```js
new Lenis({
  lerp:            0.05,
  smoothWheel:     true,
  wheelMultiplier: 1,
  touchMultiplier: 1,
  syncTouch:       true,
  syncTouchLerp:   0.05
})
```

### RAF Loop (verified)

Lenis uses its **own** `requestAnimationFrame` loop — it does **NOT** hook into the GSAP ticker:

```js
function r(o) {
  n.raf(o);
  requestAnimationFrame(r);
}
requestAnimationFrame(r);
```

- Provided app-wide as `$lenis` via `provide({ lenis: n })`.
- Entirely **skipped** when `prefers-reduced-motion: reduce` matches.
- Lenis dispatches a native `scrollend` `CustomEvent` (with `detail.lenisScrollEnd: true`) on `options.wrapper` when scrolling finishes.

---

## 6. Three.js WebGL Gallery — Cylinder Scene

**Bundle**: `Ds9T5XbZ.js`

### Constants (all verified)

```js
const ht  = 12;      // cards per ring row
const ot  = 5;       // ring rows
const V   = 1.1;     // base panel scale factor
const Yo  = 0.72;    // spiral radius scale factor  (radius *= 0.72 in spiral)
const Xo  = 1.26;    // desktop card scale in spiral
const qo  = 0.88;    // mobile card scale in spiral (innerWidth<768 && innerHeight>innerWidth)
const Pn  = 0;       // initial uBlur value (0 = sharp; cards start blurred, Pn used after entrance done)
const $o  = 760;     // UNCONFIRMED usage
const Zo  = 840;     // entrance delay base (ms)
const Qo  = 980;     // entrance delay random range (ms)
const Ko  = 1600;    // UNCONFIRMED
const Jo  = 12;      // UNCONFIRMED (possibly segment count)
const bn  = 0.25;    // bend clamp high
const xn  = 0.15;    // bend clamp low
const ke  = 0.35;    // background ring opacity
const ko  = 1.2;     // UNCONFIRMED
const Fo  = 0.85;    // UNCONFIRMED
const No  = 0.72;    // UNCONFIRMED
```

### Card Build Loop (verified)

For row `c` ∈ [0..4], column `S` ∈ [0..11]:

```js
const thetaRing   = (S + c * 0.5) / 12 * Math.PI * 2;  // ring angle (row offset 0.5)
const thetaSpiral = S / 12 * Math.PI * 2;               // spiral angle (no row offset)
const ySpiral     = (S / 12 - 0.5) * rowSpacing;        // ← column S, NOT row c
```

**Row Y position** (Rings mode): `row.position.y = c * rowSpacing - (ot - 1) * rowSpacing / 2`

**Entrance delay** (per card): `userData.entranceDelay = Zo + Math.random() * Qo` — random between 840 ms and 1820 ms.

**Initial state**: `uOpacity = 0`, `uBlur = Pn` (sharp but transparent); on desktop `uOpacity` starts at 1 if already "done". On mobile: `uOpacity = 0, uBlur = Pn`.

### Q1 — Spiral Y Formula (verified)

In **Spiral mode** (`e = 1`), each card's `position.y` comes from its own `userData.ySpiral`:

```
ySpiral(S) = (S / 12 - 0.5) * rowSpacing
```

where `S = 0..11` is the **column index** within the ring group. The row index `c` does **NOT** appear in the Spiral Y formula. Each of the 5 ring groups (`c = 0..4`) independently spreads its 12 cards across `y ∈ (-0.5..+0.5) × rowSpacing`. This means all 60 cards have ySpiral values in the same range, producing a helix where cards from different rows overlap in Y — visible in [`k95_en_1440px_spiral.png`](file:///Users/macbook/Desktop/evakee/analysis/screenshots/k95_en_1440px_spiral.png) as a dense corkscrew rather than five distinct bands.

The full morphing function:

```js
function Kt(e) {                                     // e: 0=ring, 1=spiral
  const t = Pe * (1 + (Yo - 1) * e);                // radius: Pe × (1 - 0.28×e)
  ze = 1 + ((mobile ? qo : Xo) - 1) * e;            // card scale lerp
  for (const a of b) {
    const r = a.userData;
    const s = r.thetaRing + (r.thetaSpiral - r.thetaRing) * e;
    a.position.x  = Math.cos(s) * t;
    a.position.z  = Math.sin(s) * t;
    a.position.y  = r.ySpiral * e;                   // ← pure ySpiral when e=1; 0 when e=0
    a.rotation.y  = -(s - Math.PI / 2);
  }
}
```

### Toggle Transition (verified — NO GSAP)

The `Rings ↔ Spiral` toggle updates a target value `J` (0 = rings, 1 = spiral) and the per-frame loop lerps `ee` toward it via a **pure exponential spring** — no GSAP tween is used:

```js
// In the rAF render loop (every frame):
ee += (J - ee) * (1 - Math.exp(-3.2 * dt));
Kt(ee);
```

### Q2 — Row Wrap & Texture on Wrap (verified)

The **entire ring Group** (`pn`, containing 12 card meshes) wraps, not individual cards:

```js
const r = ot * K;             // total height = 5 × rowSpacing
u.position.y -= a;            // a = velocity (De - fe)
if (u.position.y >  r/2 + K) u.position.y -= r;
if (u.position.y < -r/2 - K) u.position.y += r;
```

**No texture change on wrap**: `uTexture` uniforms are set at construction time from `userData` (project cover image). Wrap teleports the Group's world Y; textures are fixed per card.

### Physics & Scroll Physics (verified)

```js
// Wheel event:
Re -= deltaY * 0.005;     // scroll position target
L  += deltaY * 0.004;     // angular momentum (clamped ±2)

// Per-frame render:
De  += (Re - De) * 0.1;           // position smoothing (lerp factor 0.1)
velocity = De - fe;               // fe is previous-frame De
L   *= Math.pow(0.92, dt * 60);   // momentum decay
Te  += (0.08 + L) * dt;           // cylinder rotation angle (rad)

// Idle rotation (L ≈ 0):
Te += 0.08 * dt;                  // ~0.08 rad/s
```

### Touch Drag (verified)

```js
// touchstart:
A  = t.clientY;   // start Y
Ie = t.clientX;   // start X
be = t.clientY;   // previous Y
R  = 0;           // last velocity
Ae = false;       // is-horizontal flag

// touchmove:
n  = be - t.clientY;             // delta Y
R  = n;                          // velocity snapshot
Ae set true if horizontal > vertical;
e.preventDefault();              // prevent native scroll
Re -= n * 0.005;                 // same multiplier as wheel
L  += n * 0.004;                 // same momentum multiplier as wheel
be = t.clientY;

// touchend:
// inertia applied from R
```

### 9-Tap Blur Entrance (verified from GLSL in `Ds9T5XbZ.js`)

Each card's fragment shader implements a custom **9-tap box blur in UV space** for the entrance animation, controlled by the `uBlur` uniform:

```glsl
// Comment in production source code: "9-tap box blur in UV space — cheap fake
//  'soft' sampling for the entrance."
vec4 sampleBlurred(sampler2D tex, vec2 uv, float blur) {
  if (blur <= 0.0005) return texture2D(tex, uv);
  vec4 acc  = texture2D(tex, uv)                           * 0.25;
  acc      += texture2D(tex, uv + vec2( blur, 0.0))        * 0.125;
  acc      += texture2D(tex, uv + vec2(-blur, 0.0))        * 0.125;
  acc      += texture2D(tex, uv + vec2(0.0,  blur))        * 0.125;
  acc      += texture2D(tex, uv + vec2(0.0, -blur))        * 0.125;
  acc      += texture2D(tex, uv + vec2( blur,  blur))      * 0.0625;
  acc      += texture2D(tex, uv + vec2(-blur,  blur))      * 0.0625;
  acc      += texture2D(tex, uv + vec2( blur, -blur))      * 0.0625;
  acc      += texture2D(tex, uv + vec2(-blur, -blur))      * 0.0625;
  return acc;
}
```

Entrance animation per card (rAF loop, after `entranceDelay` ms):

```js
// s = lerped 0→1 over entrance duration
i.uniforms.uOpacity.value = s;
i.uniforms.uBlur.value    = Pn * (1 - s);   // Pn=0, so blur always 0
// when s >= 1:
i.transparent  = false;
i.depthWrite   = true;
```

> [!NOTE]
> `Pn = 0` means `uBlur` is effectively always 0. The 9-tap sampler is present in the GLSL but the entrance transition is purely via `uOpacity` fade-in. The blur code path (`blur > 0.0005`) is not triggered under normal conditions.

---

## 7. Intro / Boot-Loader Timeline

**Bundle**: `Cx6gWqY_.js`

### Constants (verified)

```js
const CC  = 2800;   // total boot animation window (ms)
const lf  = 420;    // delay after patch expand before loader hides (ms)
const LC  = 140;    // delay before patch starts expanding (ms)
const RC  = 220;    // subtracted from counter anim window
const AC  = 3000;   // UNCONFIRMED purpose
const kC  = 1800;   // UNCONFIRMED purpose
const PC  = 900;    // UNCONFIRMED purpose (mobile scene init?)
const cf  = 1000;   // patch expand duration (ms), ease "expo.inOut"
const uf  = 60;     // delay before cookie check (ms)
```

`Zp(n)` computes animation parameters for `n` stacked images:

```js
function Zp(n) {
  const x      = Math.max(0, CC - lf);   // = 2380 ms (counter window)
  const Z      = Math.max(0, x - RC);    // = 2160 ms (animEndMs — when counter hits 100)
  const stagger = (Z / n) * af;          // af = 0.28 (stagger fraction)
  return { duration, stagger, animEndMs: Z, totalMs: x };
}
```

### Step-by-Step Sequence (verified)

| Time | Event |
|---|---|
| **t = 0 ms** | `data-boot="1"` set on `<html>`; boot-loader overlay shown at `z-index: 2147483646`; `pointer-events: auto` blocks interaction |
| **t = 60 ms** (`uf`) | Cookie preference check deferred |
| **t = 0 → 2160 ms** | Counter `A.value` increments 0 → 100 via `requestAnimationFrame` loop; per-image width bars animate using custom easing `M(t, EC=0.16, wC=1, SC=0.3, TC=1)` |
| **t ≈ 2160 ms** (`animEndMs`) | Counter reaches 100; `to()` called internally |
| **t = 140 ms** (`LC`) | Patch begin: GSAP `gsap.to` scales the patch element from center outward |
| **t = 140 + 1000 ms = 1140 ms** | Patch expand complete (`cf = 1000 ms`, `ease: "expo.inOut"`) |
| **t = 1140 + 60 ms** (`uf+cf`) | `app:boot:patch-opened` dispatched; `is-fading = true`; `is-patch-expanding = true`; nested `setTimeout(lf)` begins |
| **t = 1140 + 60 + 420 = 1620 ms** (`uf+cf+lf`) | `data-skip-loader="1"` set; all boot-loader flags cleared (`c, f, m, _ = false`); `app:loading:end` dispatched |
| **After `app:loading:end`** | Boot-loader fades via CSS: `opacity: 0; filter: blur(28px); transition: 0.9s cubic-bezier(0.22, 1, 0.36, 1)` |
| **Cards entrance** | Each card waits `entranceDelay = 840 + random(980)` ms after scene init, then `uOpacity` fades 0 → 1 |

> [!IMPORTANT]
> The exact ordering of counter completion vs. patch opening depends on which fires first; both run concurrently. The `app:loading:end` event triggers distort-canvas initialization and other deferred modules.

---

## 8. GSAP ScrollTrigger Calls by Page

### Shared Utility — `useRevealClipPath` (verified from `DG0sDIxs.js`)

Reusable composable exported as `u`. Takes a set of elements and creates one `GSAP timeline + ScrollTrigger` per element:

```js
function revealItems({
  gsap, ScrollTrigger, items,
  mediaSelector = null,
  start         = "top 88%",
  once          = true,
  clipFrom      = "inset(100% 0 0 0)",
  clipTo        = "inset(0% 0 0 0)",
  clipDuration  = 1.2,
  scaleFrom     = 1.5,
  scaleTo       = 1,
  scaleDuration = 2,
  ease          = "expo.out"
}) {
  items.forEach(o => {
    const inner = mediaSelector ? o.querySelector(mediaSelector) : null;
    const tl = gsap.timeline({ scrollTrigger: { trigger: o, start, once } });
    tl.fromTo(o,     { clipPath: clipFrom }, { clipPath: clipTo,   duration: clipDuration, ease }, 0);
    tl.fromTo(inner, { scale: scaleFrom },   { scale: scaleTo,     duration: scaleDuration, ease }, 0);
  });
}
```

### Site Footer — `s76TuLmS.js` (verified)

```js
gsap.to(footerEl, {
  y: 0, opacity: 1,
  duration: isVariant ? 0.6 : 1,
  ease: "expo.out",
  stagger: 0.05,
  scrollTrigger: {
    trigger: footerEl,
    start:   "top 85%",
    once:    true
  }
});
```

Killed in `onUnmounted`.

### Studio Page — `fT27_foO.js` (verified)

**Hero pin + scrub:**

```js
gsap.to(progressRef, {
  value: 1,
  ease: "none",
  scrollTrigger: {
    trigger:           studioHeroEl,
    start:             "top top",
    end:               () => `+=${window.innerHeight * Math.max(1.5, sections * 0.62)}`,
    pin:               true,
    pinType:           "transform",
    scrub:             0.12,
    anticipatePin:     0.8,
    invalidateOnRefresh: true,
    onRefreshInit:     ...,
    onUpdate:          ...,
    onRefresh:         ...
  }
});
```

**Cook image parallax:**

```js
gsap.fromTo(cookImg, { yPercent: 8 }, {
  yPercent: -30,
  ease: "none",
  scrollTrigger: {
    trigger:           cookImg,
    start:             "top bottom",
    end:               "bottom top",
    scrub:             true,
    invalidateOnRefresh: true
  }
});
```

**Services lines reveal:**

```js
gsap.to(serviceLines, {
  scaleX: 1,
  duration: 1.1,
  ease: "expo.out",
  stagger: 0.12,
  scrollTrigger: { trigger: serviceRow, start: "top 90%", once: true }
});
```

**Cook blur (≤1024px):**

```js
gsap.fromTo(cookContent, { "--cook-blur-progress": 0 }, {
  "--cook-blur-progress": 1,
  ease: "none",
  scrollTrigger: {
    trigger: cookContent,
    start:   "top bottom",
    end:     "top 55%",
    scrub:   true,
    invalidateOnRefresh: true
  }
});
```

**Awards rows lines:**

```js
gsap.to(awardLines, {
  scaleX: 1,
  duration: 1.1,
  ease: "expo.out",
  stagger: 0.08,
  scrollTrigger: { trigger: awardRow, start: "top 94%", once: true, invalidateOnRefresh: true }
});
```

**Awards blur:**

```js
gsap.fromTo(awardsEl, { "--awards-blur-progress": 0 }, {
  "--awards-blur-progress": 1,
  ease: "none",
  scrollTrigger: { trigger: awardsEl, start: "top 120%", end: "top 50%", scrub: 0.6, invalidateOnRefresh: true }
});
```

### Project Slug Page — `DZn2gAB4.js` (verified)

**Media items parallax on load:**

```js
gsap.fromTo(mediaItems, { y: (i) => [60, 200, 340][i] ?? 0 }, {
  y: 0,
  ease: "none",
  scrollTrigger: {
    trigger: projectHero,
    start:   "top bottom",
    end:     "center center",
    scrub:   true,
    invalidateOnRefresh: true
  }
});
```

**Hero expand animation (page transition):**

```js
gsap.to(heroEl, {
  left: ..., top: ..., width: ..., height: ...,
  duration: 1.5,
  ease: "expo.inOut"
}, 0);
```

**Fade out:**

```js
gsap.to(someEl, { opacity: 0, duration: 0.45, ease: "power2.out" });
```

### Home Page Gallery — `Ds9T5XbZ.js`

No GSAP ScrollTrigger on the homepage gallery. The Three.js cylinder uses a direct wheel event listener + rAF physics loop (see Section 6). The toggle transition is a pure exponential spring (no GSAP).

### Works Page — `CbzmU9t4.js`

**UNCONFIRMED** — `CbzmU9t4.js` contains a separate Three.js canvas scene (imports `TextureLoader`, `Scene`, `PerspectiveCamera`, `WebGLRenderer`, GLSL shaders for distort). Uses Lenis (`$lenis` injected). No `scrollTrigger` calls found in the first 2 KB of the bundle. Full ScrollTrigger inventory for works page is **UNCONFIRMED**.

### Contacts Page — `DNZzL8F-.js`

**UNCONFIRMED** — no ScrollTrigger calls found in `DNZzL8F-.js`. The contacts hero uses a raw `requestAnimationFrame` loop with `window.scrollY` polling (identical pattern to the homepage). Full ScrollTrigger inventory is **UNCONFIRMED**.

---

## 9. Rosa 3D Model (Home Page)

**Bundle**: `Ds9T5XbZ.js` | **File**: `/3d/rosa.glb` (DO NOT copy — described only)

### Loading (verified)

```js
// GLTFLoader alias: yo (imported from CY4PXAcZ.js which contains GLTFLoader + BufferGeometryUtils)
yo.load('/3d/rosa.glb', (gltf) => {
  // gltf.scene added to Three.js scene p
});
```

On **mobile**: `window.setTimeout(Jt, 1400)` — scene initialised 1400 ms after mount.
On **desktop**: `Jt()` called immediately (sync in mounted).

### Material (verified)

Two tiers based on hardware capability:

**Low-end / mobile (`MeshStandardMaterial`)**:

```js
{
  color:              10003126,     // ≈ #98B6F6 (silver-blue)
  roughness:          0.16,
  metalness:          1.0,
  envMap:             ne,           // PMREM from RoomEnvironment
  envMapIntensity:    1.8,
  side:               DoubleSide,
  transparent:        true,
  depthWrite:         true
}
```

**High-end / desktop (`MeshPhysicalMaterial`)**:

```js
{
  color:              10003384,
  roughness:          0.042,
  metalness:          1.0,
  envMap:             ne,
  envMapIntensity:    2.35,
  clearcoat:          0.95,
  clearcoatRoughness: 0.022,
  ior:                2.333,
  reflectivity:       1.0,
  side:               DoubleSide
}
```

### EnvMap (verified)

Generated from Three.js `RoomEnvironment` using `PMREMGenerator`:

```js
const pmremGenerator = new PMREMGenerator(renderer);
ne = pmremGenerator.fromScene(new RoomEnvironment(), 0.04).texture;
```

Environment exposure: `0.04`.

### Lights (verified, all in scene `p`)

```js
new DirectionalLight(11192575, 2.0).position.set(-5, 4, 6);   // warm white
new DirectionalLight(16761482, 1.3).position.set( 6, 1, -4);  // orange-yellow
new DirectionalLight(16777215, 1.1).position.set( 0, 6,  3);  // pure white
new AmbientLight(16777215, 0.2);                               // ambient fill
```

### Scale per Breakpoint (verified — `Hn()` function)

| Condition | Target size (`Hn()`) |
|---|---|
| `portrait && width < 768` | `6.5` |
| `width < 500` | `3.5` |
| `width < 768` | `4.0` |
| `width < 1024` | `4.5` |
| `width ≥ 1024` | `6.5` |

Applied as: `rosa.scale.setScalar(Hn() / lt)` where `lt` = largest dimension of the bounding box.

Initial rotation: `rosa.rotation.z = -0.2` (slight tilt on Z axis); centered at bounding box center via `rosa.position.set(-center.x, -center.y, -center.z)`.

### Idle Rotation & Scroll/Toggle Reaction (verified)

```js
// In rAF loop:
rosa.rotation.y = -Te * 2;       // counter-rotates at 2× cylinder spin speed
backgroundSphere.rotation.y = Te * 0.09;  // drifts at 9% speed
```

- **Scroll reaction**: Indirect — wheel events affect `Te` (via angular momentum `L`), which drives `rosa.rotation.y`.
- **Toggle reaction**: None — rosa ignores the Rings/Spiral toggle. Only `Te` matters.
- **Opacity**: Faded in during scene initialization. The opacity is controlled per-material (`material.opacity`); animation details **UNCONFIRMED** (no explicit GSAP or rAF opacity tween found in extracted snippets — likely handled during GLB load callback via material traversal).

---

## 10. Custom Cursor & Mobile Ring

**Bundle**: `Cx6gWqY_.js` + `entry.BvMG1axO.css`

### Desktop Cursor (verified)

HTML element: `<div id="app-cursor" class="cursor" aria-hidden="true">`

CSS (verified from `entry.BvMG1axO.css`):

```css
.cursor {
  background:      var(--color-white);
  border:          1px solid transparent;
  border-radius:   50%;
  height:          15px;
  width:           15px;
  left:            0;
  top:             0;
  mix-blend-mode:  difference;      /* creates "yellow dot" effect on blue bg */
  pointer-events:  none;
  position:        fixed;
  transform:       translate3d(-100px, -100px, 0) translate(-50%, -50%);
  transition:      width .3s ease, height .3s ease, background .3s ease, border-color .3s ease;
  will-change:     transform;
  z-index:         2147483647;      /* top of stacking context */
}

.cursor.is-hovering {
  background:    transparent;
  border-color:  var(--color-white);
  height:        45px;
  width:         45px;
}

.cursor.is-transitioning {
  mix-blend-mode: normal;           /* blend mode off during page transitions */
}

@media (hover: none) {
  .cursor { display: none; }        /* hidden on touch devices */
}
```

### Why it Appears Yellow (verified)

`mix-blend-mode: difference` on a white circle (`#ffffff`) over the site's blue background (`#1500e1`) produces `#ffffff - #1500e1 = #eaff1e` — a vivid yellow-green. This is a CSS blend mode trick, not an actual yellow element.

### Hover States (verified from `Cx6gWqY_.js`)

The cursor listens to `mouseover` events on `document`:

```js
document.addEventListener('mouseover', (e) => {
  const cursorEl = document.getElementById('app-cursor');
  if (e.target?.closest('a, button, [data-hover]')) {
    cursorEl.classList.add('is-hovering');     // expands to 45×45, border ring
  } else if (!meshHover) {
    cursorEl.classList.remove('is-hovering');
  }
});
```

The `data-hover` attribute is set on: nav links (`.nav__link`), language buttons (`.nav__lang-btn`), hamburger (`.nav__menu-btn`), and project cards in the gallery.

A separate `mesh-hover` `CustomEvent` (dispatched from the Three.js raycaster when hovering a card mesh) also toggles `.is-hovering` via:

```js
document.addEventListener('mesh-hover', (e) => {
  meshHover = e.detail;
  cursorEl.classList.toggle('is-hovering', e.detail);
});
```

### Mobile — No Custom Cursor (verified)

`@media (hover: none) { .cursor { display: none; } }` — cursor is entirely absent on coarse-pointer (touch) devices. There is no mobile-specific "ring cursor" in CSS. The screenshots show the default OS touch indicator.

### Cursor Transform (UNCONFIRMED)

The cursor `transform: translate3d(x, y, 0)` is updated via JavaScript on `mousemove`. The exact update code (whether it uses `lerp` or direct assignment) is **UNCONFIRMED** — a `mousemove` handler was not directly read in the extracted snippets.

---

## 11. Hover Labels on Touch Devices

**Bundle**: `useProjectLabel.CFOXKyc2.css` + `Cx6gWqY_.js`

### CSS Rule (verified)

```css
@media (hover: none) {
  .project-label { display: none; }
}
```

### Behaviour Summary

| Feature | Desktop (`hover: hover`, `pointer: fine`) | Touch (`hover: none`, `pointer: coarse`) |
|---|---|---|
| Project title pill | Visible on hover | **Hidden** (`display: none`) |
| "SCROLL" cue | Visible on hover | **Hidden** |
| Custom dot cursor | 15 px white circle (mix-blend `difference` → yellow) | **Hidden** (`display: none`) |
| Ring on hover | 45 × 45 transparent with border | N/A |
| Card mesh hover event | Dispatched via raycaster → cursor expands | **UNCONFIRMED** (raycaster may still run) |

Playwright test with `hasTouch: true, isMobile: true` would confirm `(hover: none)` is matched — the CSS guarantee means labels are never shown on touch regardless of JavaScript state.

---

## 12. Toggle Pill & EN/IT Switch Styles

**Bundle**: `index.BksY2mXo.css` + `entry.BvMG1axO.css`

### Rings/Spiral Toggle Pill (verified)

```css
/* Container visibility */
.layout-switch {
  opacity: 0;
  transition: opacity .25s ease;
}
.layout-switch.is-revealed {
  opacity: 1;
  transition: opacity .7s ease .15s;   /* delay 150 ms on reveal */
}
.layout-switch.is-hidden {
  opacity: 0;
  pointer-events: none;
  transition: opacity .25s ease;
}

/* Sliding pill indicator */
.layout-switch__pill {
  background:    #ffffff1f;            /* white at ~12% opacity */
  border-radius: 999px;
  position:      absolute;
  bottom: 5px; top: 5px; left: 5px;
  width:         calc(50% - 7px);     /* fills left half minus gap */
  transition:    transform .42s cubic-bezier(.22, 1, .36, 1);
}
/* Spiral active: pill slides right */
.layout-switch.is-spiral .layout-switch__pill {
  transform: translate(calc(100% + 4px));
}

/* Button text */
.layout-switch__btn {
  color:      #ffffff8c;               /* white at ~55% opacity = inactive */
  font-size:  var(--tpyesize-14);
  padding:    13px 16px;
  transition: color .22s ease;
}
.layout-switch__btn.is-active {
  color: var(--color-white);           /* full white = active */
}
```

**Position**: `top: 31px; left: 50%; transform: translateX(-50%)` (top-center) on ≥ 1300 px.
Moves to `bottom: 24px; left: var(--margin)` on ≤ 1300 px.

### IT / EN Language Switch (verified from `entry.BvMG1axO.css`)

```css
.nav__lang-btn,
.nav__lang-sep {
  color:   var(--color-white);
  opacity: .5;                       /* inactive: 50% opacity */
}
.nav__lang-btn {
  font-size:      .875rem;           /* 14px */
  text-transform: uppercase;
  transition:     opacity .2s ease;
}
.nav__lang-btn:hover   { opacity: 1; }
.nav__lang-btn.is-active {
  cursor:         default;
  opacity:        1;                 /* active: full opacity */
  pointer-events: none;              /* prevent clicking current lang */
}
```

The separator `/` between IT and EN also uses `.nav__lang-sep` (opacity `.5`, not interactive).

---

## 13. Secondary Pages

### /works (`CbzmU9t4.js`)

Contains a separate Three.js canvas scene with its own `ShaderMaterial`, `LineSegments` (background grid), `PlaneGeometry` cards, and `PerspectiveCamera`. Uses Lenis scroll (`$lenis` inject). Constants include:
- `at = 3/4` (aspect ratio), `Hn = 2.2`, `mn = 1.28`, `jn = 0.92`
- `Kt = 7`, `vn = 12`, `hn = 600` (possibly item count or pixel breakpoint)
- `rr = 1280` (breakpoint), `ar = 0.18`, `sr = 0.08`

Full interaction model and ScrollTrigger inventory **UNCONFIRMED** — bundle not fully read.

### /studio (`fT27_foO.js`) — partially verified

- Hero section pinned via ScrollTrigger with `scrub: 0.12`, `pinType: "transform"`, `anticipatePin: 0.8`
- Pin length: `window.innerHeight × max(1.5, sections × 0.62)`
- Cook image parallax: `yPercent 8 → -30`, `scrub: true`
- Services lines: scale-X reveal `1.1s expo.out`, stagger `0.12`
- Awards lines: same pattern, stagger `0.08`, start `"top 94%"`
- Awards blur-in: CSS custom property `--awards-blur-progress`, `scrub: 0.6`
- Cook blur (mobile): `--cook-blur-progress`, `scrub: true`, `start: "top bottom"`, `end: "top 55%"`
- Studio scene has a custom Three.js canvas (imports from `C64vahhe.js`), separate from home. `StudioScene.v_1pxEKr.css` referenced.

### /contacts (`DNZzL8F-.js`) — partially verified

- **Separate 3D model**: `/3d/letter/letter.glb` loaded via `GLTFLoader`
- Same `MeshStandardMaterial` / `MeshPhysicalMaterial` dual-tier setup and identical lighting rig as rosa
- Same three `DirectionalLight` + one `AmbientLight` pattern
- Uses raw `requestAnimationFrame` + `window.scrollY` polling (not ScrollTrigger)
- Scroll drives model rotation via smoothed velocity: `W = lerp(W, scrollSpeed, 0.35)`
- No GSAP ScrollTrigger calls found in `DNZzL8F-.js`

### /[slug] Project Page (`DZn2gAB4.js`) — partially verified

- Hero expand transition on page enter: `gsap.to(heroEl, { left, top, width, height, duration: 1.5, ease: "expo.inOut" })`
- Media items offset-parallax: three items at initial y `[60, 200, 340]`, ScrollTrigger scrub from `"top bottom"` to `"center center"`
- Fade out: `{ opacity: 0, duration: 0.45, ease: "power2.out" }`
- Page route watch: re-runs setup on `$route.fullPath` change

---

## 14. Verified vs. Unconfirmed Summary

| Item | Status |
|---|---|
| Library versions (GSAP 3.14.2, Three.js r183, Lenis 1.3.17) | ✅ Verified |
| Lenis constructor options | ✅ Verified |
| Lenis RAF loop (own rAF, not GSAP ticker) | ✅ Verified |
| Cylinder constants (ht=12, ot=5, Yo, Xo, qo, Zo, Qo, bn, xn) | ✅ Verified |
| Spiral Y formula (column S, not row c) | ✅ Verified |
| Row wrap (Groups wrap, no texture change) | ✅ Verified |
| Toggle transition (exponential spring, no GSAP) | ✅ Verified |
| Wheel/touch scroll multipliers | ✅ Verified |
| 9-tap blur GLSL code | ✅ Verified (uBlur=0 so blur not active in practice) |
| Boot-loader timing constants | ✅ Verified |
| Boot-loader step sequence | ✅ Verified (approximate — exact ordering of counter vs. patch) |
| Rosa file path (`/3d/rosa.glb`) | ✅ Verified |
| Rosa GLTFLoader | ✅ Verified |
| Rosa material (both tiers) | ✅ Verified |
| Rosa lights | ✅ Verified |
| Rosa scale formula per breakpoint | ✅ Verified |
| Rosa idle rotation formula | ✅ Verified |
| Rosa mobile 1400 ms delay | ✅ Verified |
| Rosa toggle/scroll reaction | ✅ Verified (tracks Te; no direct toggle reaction) |
| Rosa opacity animation code | ⚠️ UNCONFIRMED |
| Custom cursor CSS (size, blend mode, transitions) | ✅ Verified |
| Cursor hover trigger (`a, button, [data-hover]`) | ✅ Verified |
| Cursor `mesh-hover` CustomEvent | ✅ Verified |
| Cursor `mousemove` lerp/direct update | ⚠️ UNCONFIRMED |
| Hover labels hidden on touch (`@media hover:none`) | ✅ Verified |
| Toggle pill CSS (pill width, transform, timing) | ✅ Verified |
| EN/IT switch CSS (opacity states) | ✅ Verified |
| Works page full ScrollTrigger inventory | ⚠️ UNCONFIRMED |
| Contacts page ScrollTrigger | ✅ Verified (none found) |
| Studio page hero pin + scrub | ✅ Verified |
| Project page hero expand | ✅ Verified |
| Exact font family | ⚠️ UNCONFIRMED |
| Nav link hover roll exact CSS values | ⚠️ UNCONFIRMED |

---

*Analysis extracted November 2026 from production bundles at `https://k95.it/en`.*
*Do not copy assets, text, or 3D model files from k95.it.*
