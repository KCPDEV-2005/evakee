# WORKS_MOTION.md: Motion Analysis of /works

Extracted from frame-by-frame analysis of `analysis/frames/` (15 fps) and reverse-engineered bundle `CbzmU9t4.js`.

---

## 1. Page Load & Cards Entrance
- **Delay**: Staggered per card by `Math.random() * gr` (`gr = 1200ms`, `hr = 280ms`). On mobile, initial scene mount waits `wr = 1200ms`.
- **Duration & Curve**: `pr = 900ms` duration per card.
- **Opacity / Easing**: Cubic ease out `ke = 1 - pow(1 - progress, 3)` (easeOutCubic) transitioning `opacity: 0 -> 1`.
- **Scale / Blur**: No blur shader (`uBlur` is omitted/0). Card scale stays normalized at `(1, 1, 1)` with `depthWrite: true` and `transparent: false` upon completion.

## 2. GRID <-> LIST View Mode Switch
- **Pill Switch Indicator**:
  - Pill slides horizontally `calc(100% + 4px)` over `0.42s cubic-bezier(0.22, 1, 0.36, 1)`.
  - Button text color transitions `0.22s ease` (`#ffffff8c` -> active `#ffffff`).
- **Scene Exit / Enter Fade**:
  - Grid canvas wrap: `opacity` transitions with `0.56s cubic-bezier(0.22, 1, 0.36, 1)` with `0.4s` delay on enter, and `0.5s` immediate on exit (`.is-scene-out`).
  - List container: Cross-fades using Vue `<transition name="works-view-fade">` over `0.56s cubic-bezier(0.22, 1, 0.36, 1)` with `0.4s` enter delay.
  - View switch resets window scroll to `0` immediately (`scrollTo(0, { immediate: true })`).

## 3. List Item Hover & Sticky Preview Reveal
- **Item Hover**:
  - Non-hovered items dim to `color: rgba(255, 255, 255, 0.3)` or `0.45`.
  - Hovered item shifts `translateX(8px)` and transitions to white `rgba(255, 255, 255, 1.0)` over `0.22s ease`.
  - Cursor ring expands to 45×45 upon hover.
- **Sticky Preview Shell**:
  - Reveal: `opacity: 0 -> 1` and `transform: translate3d(0, 18px, 0) -> translateZ(0)` over `0.65s cubic-bezier(0.165, 0.84, 0.44, 1)` with `0.8s` initial entrance delay.
  - Texture crossfade: Switches image with subtle `0.3s ease` cross-fade.

## 4. Category Filter Pill: ALL (20)
- **Open / Close Transition**:
  - Pill expands from `border-radius: 999px` (`padding: 5px 18px`) to `border-radius: 24px` (`padding: 16px 18px 14px`).
  - Accordion height expansion: `padding 0.28s ease, max-height 0.28s ease, opacity 0.22s ease`.
  - Close `×` button: fades in (`opacity: 1`, `max-height: 28px`) with `0.22s ease`.
- **Category Select Response**:
  - Re-triggers card entrance sequence with `Math.random() * 1200ms` stagger.

## 5. Scroll Velocity, Parabolic Bend & Grid Lines
- **Scroll Smoothing**: `Qo = 0.08` lerp factor (`scroll += (target - scroll) * Qo`).
- **Velocity Distortion**:
  - Velocity mapped: `rawBend = clamp(velocity * cr, -Wn, Wn)` where `cr = 13.5` and `Wn = 0.34`.
  - Bend smoothing: `ur = 0.12` (`bendV += (targetBend - bendV) * ur`).
  - Parabolic arch: `bendShape = mix(fr, 1.0, 1.0 - yn * yn)` where `fr = 0.60`.
- **Hover Bend Lift**: Hovered card adds `lr = 0.55` vertex lift smoothed via `1 - exp(-8 * dt)`.
- **Background Grid**:
  - Curved `LineSegments` follow `cylRadius` (`9.5` desktop, `14.0` mobile).
  - Y position scrolls with cards at `ar = 0.18` parallax ratio (`gridY = scroll * ar`).

## 6. Card Click -> Project Page Transition
- **Interaction Lock**: `et = true` locks interaction for `900ms` (`Je = now + 900`).
- **Card Zoom**: Clicked card zooms towards camera while non-clicked elements fade to `opacity: 0`.
- **Route Navigation**: Coordinates smoothly hand off to `/:slug` hero expansion transition over `1.5s expo.inOut`.

## 7. Pill & Button Hover/Active States
- **Backdrop Filter**: `backdrop-filter: blur(14px) saturate(1.4); -webkit-backdrop-filter: blur(14px) saturate(1.4)`.
- **Active Pill Dot**: 7px white circle with `opacity: 1` on active category.
- **Glass Border & Gradient**: `border: 1px solid hsla(0, 0%, 100%, 0.18)` over `rgba(28, 28, 28, 0.1)` base.

