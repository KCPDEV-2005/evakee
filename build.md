# BUILD.md: K95-style portfolio (learning project, MERN)

## Rules
- Do NOT re-analyze the site. Use ANALYSIS.md and analysis/screenshots as the
  only reference. Where something is UNCONFIRMED, pick a sensible value and
  write it to DECISIONS.md.
- Never copy their assets: no fonts, no rosa.glb / letter.glb, no images, no
  text. Use my own placeholders (font: Inter, 3D object: chrome torus knot,
  covers: placeholder images, brand: "STUDIO", color is OK to keep).
- After each milestone: screenshot mine vs analysis/screenshots at 1440 and
  390, list differences, fix at most 2 rounds, then stop and report.
- All animation numbers live in client/src/config/animations.js.
- Respect prefers-reduced-motion. Mobile-first.

## Stack
/client: React + Vite, gsap (+ScrollTrigger), lenis, three, react-router-dom
/server: Express + Mongoose + dotenv + cors. Repo root has both.

## M1: Scaffold + backend
- Routes: /en and /it prefixes for /, /works, /studio, /contacts, /:slug
- Project model: title, slug, category[], coverImage, description, order,
  lang. GET /api/projects?lang=, GET /api/projects/:slug. Seed 20 placeholder
  projects (12 shown on the home gallery).
- Lenis: lerp 0.05, smoothWheel, syncTouch true, syncTouchLerp 0.05,
  own requestAnimationFrame loop (not the GSAP ticker), disabled if
  reduced motion.

## M2: Tokens + UI chrome
CSS variables:
  --color-bg:#1500e1; --color-white:#fff; --color-glass:rgba(28,28,28,.1);
  --color-glass-border:hsla(0,0%,100%,.2);
  --margin:58px (>=1024), 40px (768-1023), 30px (<=767); --margin-big:110px
  type scale em: 35=2.188, 28=1.75, 25=1.563, 20=1.25, 18=1.125, 16=1, 14=.875
Nav (desktop): logo left, ALL WORKS / STUDIO / CONTACT, IT / EN at right,
  14px uppercase. Text-roll hover per character: each char has .char-top and
  .char-bot, 0.35s cubic-bezier(.4,0,.2,1), delay calc(var(--i)*40ms), both
  translateY(-100%) on hover. Active-link dot: enter .26s
  cubic-bezier(.22,1,.36,1), exit .5s cubic-bezier(.4,0,.2,1).
Lang switch: buttons and "/" at opacity .5, hover 1, active 1 with
  pointer-events none.
Mobile (<=768px): hide links, show glass "MENU" pill (top-right), full-screen
  overlay, links 13vw uppercase line-height 1.2, characters animate in
  0.6s cubic-bezier(.4,0,.2,1) delay calc(.15s + var(--j)*40ms).
Toggle pill RINGS/SPIRAL: >1300px top:31px centered; <=1300px bottom:24px
  left:var(--margin). Sliding pill: bg #ffffff1f, radius 999px, inset 5px,
  width calc(50% - 7px), is-spiral => translate(calc(100% + 4px)), 0.42s
  cubic-bezier(.22,1,.36,1). Button color #ffffff8c, active white, 0.22s.
  Fade-in: .7s ease .15s.
Footer on home: 3 columns (left text, center "12 / 20 selected Works" link,
  right "© 2026"). <=1300px hide left and right; center goes bottom-right
  (right: var(--margin), padding-bottom 43px). <=767px hide "selected".
  Reveal on scroll: y 0, opacity 1, 1s expo.out, stagger .05, start
  "top 85%", once.
Cursor (desktop only, hidden on hover:none): 15px white circle, fixed,
  mix-blend-mode difference, pointer-events none, z-index max,
  transition width/height/background/border .3s ease. Over a, button,
  [data-hover], or a 'mesh-hover' event: transparent bg, 1px white border,
  45x45. Position follows the mouse with a light lerp (my choice, log it).
Boot loader: full-screen overlay with a counter 0 to 100 over ~2.2s. Then a
  patch expands 1s expo.inOut, then the overlay fades with
  opacity 0 + blur(28px), 0.9s cubic-bezier(.22,1,.36,1). Dispatch
  app:loading:end when done. Skip if reduced motion.

## M3: Home 3D gallery (Three.js)
Scene: 5 ring groups x 12 cards = 60 meshes (cycle through project covers).
Camera/layout by viewport:
 >=1024: fov50 z13 radius7.8 panel1.4x1.9 (x1.1) rowSpacing7.0
 <1024 landscape: fov60 z11 r6.5 panel1.2x1.6 rs4.0
 <1024 portrait: fov65 z9 r5.5 panel1.0x1.4 rs6.5
 <768: fov70 z9.5 r4.6 panel1.0x1.4 rs3.8
 <500: fov70 z7.5 r4.5 panel1.0x1.4 rs5.5
Per card (row c 0-4, col S 0-11):
 thetaRing=(S+0.5c)/12*2PI, thetaSpiral=S/12*2PI,
 ySpiral=(S/12-0.5)*rowSpacing.
Each ring GROUP keeps position.y = c*rowSpacing-(5-1)*rowSpacing/2, so the
 5 groups stack into one continuous helix in spiral mode.
Morph(e): radius=R*(1-0.28e); theta=thetaRing+(thetaSpiral-thetaRing)*e;
 x=cos(theta)*radius; z=sin(theta)*radius; card y=ySpiral*e;
 rotation.y=-(theta-PI/2); card scale lerps 1 to 1.26 (desktop) /
 0.88 (mobile portrait <768).
Toggle: target J (0 rings, 1 spiral); each frame
 ee += (J-ee)*(1-exp(-3.2*dt)); morph(ee). No GSAP.
Physics: wheel and touch: Re -= dy*0.005; L += dy*0.004 (clamp +-2).
 Frame: De += (Re-De)*0.1; velocity=De-prev; L *= 0.92^(dt*60);
 Te += (0.08+L)*dt. Wrap WHOLE groups: total=5*rowSpacing;
 if group.y > total/2+rowSpacing then y -= total; if < -total/2-rowSpacing
 then y += total. Textures never change on wrap.
Touch: preventDefault on touchmove, same multipliers, inertia on touchend.
Shaders: vertex bends horizontally by rotational velocity (uBendH) and
 vertically by scroll velocity (uBendV), parabolic, clamped 0.15-0.25, plus
 idle wave: dz = sin(uv.y*6.283+t*.55+phase)*sin(uv.x*3.14+t*.35+1.3*phase)
 *0.016. Fragment: texture, uOpacity, depth fade into #1500e1 with
 smoothstep(uDepthNear, uDepthFar, viewZ). Skip the 9-tap blur (uBlur is
 always 0 on the original).
Entrance: each card fades uOpacity 0 to 1 after delay 840+random*980 ms.
Raycaster: hover a card dispatches 'mesh-hover' and shows a floating label
 (title 16px bold, category 14px opacity .7, glass pill) only on hover:hover.
 Click opens /:slug. DPR max 2 desktop, 1.5 mobile.
Center object (replaces rosa): chrome torus knot, scale target by viewport
 (portrait<768: 6.5, <500: 3.5, <768: 4.0, <1024: 4.5, else 6.5), rotation.z
 -0.2, rotation.y = -Te*2, ignores the toggle. Material desktop:
 MeshPhysicalMaterial color #98A3B8 roughness .042 metalness 1 clearcoat .95
 clearcoatRoughness .022 envMapIntensity 2.35. Mobile:
 MeshStandardMaterial color #98A2B6 roughness .16 metalness 1
 envMapIntensity 1.8. envMap: PMREM from RoomEnvironment (sigma .04). Lights:
 Directional #AAC8FF 2.0 at (-5,4,6); #FFC28A 1.3 at (6,1,-4);
 #FFFFFF 1.1 at (0,6,3); Ambient white 0.2.
 On mobile, init the scene after a 1400ms delay.

## M4: Other pages
Reusable reveal: clip-path inset(100% 0 0 0) to inset(0), 1.2s expo.out,
 inner media scale 1.5 to 1 over 2s, start "top 88%", once.
/works: simple grid of project cards with the reveal and a distort or hover
 effect (my own design, log it).
/studio: hero pinned with scrub .12, pin length innerHeight*max(1.5,
 sections*.62); image parallax yPercent 8 to -30 scrub; service/award lines
 scaleX 0 to 1, 1.1s expo.out, stagger .12 / .08.
/contacts: big email text, footer links, placeholder 3D object rotating with
 scroll speed (lerp .35).
/:slug: hero image expands to full-bleed (1.5s expo.inOut); 3 media items
 parallax starting at y 60/200/340 then to 0 (scrub).
EN/IT toggle switches the content language via the API.

Read WORKS_CONTACTS.md and DECISIONS.md. Do M5 only, then stop.

M5: /works. Rebuild it as a Three.js scene like the original, not a CSS
grid. Reuse my existing Lenis, card shader (bend, depth fade), cursor,
'mesh-hover' event and floating label. Follow WORKS_CONTACTS.md. Cards
come from /api/projects. Click goes to /:lang/:slug with the hero expand
transition. Add the background grid. Include the mobile version.
Compare with analysis/reference/works_* at 1440 and 390, fix max 2
rounds. Log choices in DECISIONS.md. Then wait.

Do M6: /contacts. Follow WORKS_CONTACTS.md for layout, text and the
scroll-driven 3D object. Use my own placeholder 3D object (not
letter.glb) but match its size, position, camera and scroll-speed
rotation. Compare with analysis/reference/contacts_* at 1440 and 390,
fix max 2 rounds. Log choices in DECISIONS.md.

## Done = for each milestone: it runs, screenshots compared, DECISIONS.md
updated, and a short list of known differences.