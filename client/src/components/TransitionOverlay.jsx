/**
 * TransitionOverlay — module-level shared-element transition.
 * Mounted once in App above <Routes>. Survives route changes.
 *
 * Spec rule 1: same vertex+fragment shader as project image planes
 *              (bend toward center + cover-fit texture).
 *              Uses COVER texture only — no hero dissolve.
 * Spec rule 4: 4 corners lerp startRect → targetRect over 1.1 s power3.inOut.
 *              targetRect = real hero <img> getBoundingClientRect once mounted,
 *              fallback = 30 % vw centered.
 * Spec rule 5: uBend = 0.07 × clamp(|dp/dt| / peak, 0, 1) × sin(p π)
 * Spec rule 6: hand-off at p = 1 in the SAME frame.
 */

import React, { createContext, useContext, useRef, useEffect } from 'react';
import * as THREE from 'three';
import { gsap } from 'gsap';
import { ANIMATIONS, NEXT_PROJECT, PROJECT_OPEN } from '../config/animations';
import { loadDecodedImage } from '../three/textureLoader.js';
import { imageUrl } from '../config/api.js';

// ─── Vertex Shader — pixel-space orthographic camera, parabolic bend ──────────
// Identical bend formula to the project image planes:
//   x pulled toward plane center by yN²  (yN = vertical signed distance from center)
const overlayVert = /* glsl */ `
  uniform float uBend;
  uniform vec2  uViewport;
  varying vec2  vUv;

  void main() {
    vUv = uv;
    vec4 wp = modelMatrix * vec4(position, 1.0);

    float cx  = uViewport.x * 0.5;
    float yN  = (wp.y - uViewport.y * 0.5) / max(uViewport.y * 0.5, 1.0);
    wp.x = cx + (wp.x - cx) * (1.0 - uBend * yN * yN);

    gl_Position = projectionMatrix * viewMatrix * wp;
  }
`;

// ─── Fragment Shader — cover-fit + RGB split (same as project planes) ─────────
const overlayFrag = /* glsl */ `
  uniform sampler2D uTex;
  uniform float     uPlaneAspect;
  uniform float     uTexAspect;
  uniform float     uSplit;
  varying vec2      vUv;

  vec2 coverUv(vec2 uv, float pa, float ta) {
    vec2 s = vec2(uv.x, 1.0 - uv.y);
    if (pa > ta) return vec2(s.x, (s.y - 0.5) * (ta / pa) + 0.5);
    return vec2((s.x - 0.5) * (pa / ta) + 0.5, s.y);
  }

  void main() {
    vec2 uvc = coverUv(vUv, uPlaneAspect, uTexAspect);
    // RGB chromatic split proportional to scroll velocity
    float r = texture2D(uTex, uvc + vec2( uSplit, 0.0)).r;
    float g = texture2D(uTex, uvc                     ).g;
    float b = texture2D(uTex, uvc - vec2( uSplit, 0.0)).b;
    gl_FragColor = vec4(r, g, b, 1.0);
    #include <colorspace_fragment>
  }
`;

// ─── Module-level singleton — immune to React lifecycle ───────────────────────
const TS = {
  // GL objects (created once on mount)
  renderer:  null,
  scene:     null,
  camera:    null,
  mesh:      null,
  uniforms:  null,
  canvas:    null,

  // Runtime flight state
  active:         false,
  landed:         false,
  slug:           null,
  lang:           'en',
  startRect:      null,   // { cx, cy, w, h } at click moment (screen px)
  texAspect:      0.737,
  coverTex:       null,
  startTime:      0,
  arrivedFromNext: false, // set true when navigating via next-project click

  // Hero registration
  heroCb:    null,   // set by ProjectDetail, returns getBoundingClientRect()

  // Project data cache (so ProjectDetail can skip a fetch)
  cachedProjects: new Map(),
};

// prevP / prevT for dp/dt
let _prevP  = 0;
let _prevT  = 0;

// ─── GL init (called once) ────────────────────────────────────────────────────
function initGL(canvas) {
  if (TS.renderer) return;
  TS.canvas = canvas;

  const renderer = new THREE.WebGLRenderer({ canvas, alpha: true, antialias: false });
  renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
  renderer.setSize(window.innerWidth, window.innerHeight, false);

  const scene  = new THREE.Scene();
  // Orthographic camera: pixel-space, origin top-left (matches project page)
  const camera = new THREE.OrthographicCamera(
    0, window.innerWidth,
    0, window.innerHeight,
    -1000, 1000,
  );
  camera.position.z = 100;

  const geo  = new THREE.PlaneGeometry(1, 1, 1, 32); // 32 segments for smooth bend
  const dummy = new THREE.DataTexture(new Uint8Array([34, 34, 34, 255]), 1, 1, THREE.RGBAFormat);
  dummy.needsUpdate = true;

  const uniforms = {
    uTex:         { value: dummy },
    uBend:        { value: 0 },
    uSplit:       { value: 0 },
    uPlaneAspect: { value: 1 },
    uTexAspect:   { value: 0.737 },
    uViewport:    { value: new THREE.Vector2(window.innerWidth, window.innerHeight) },
  };

  const mat = new THREE.ShaderMaterial({
    vertexShader:   overlayVert,
    fragmentShader: overlayFrag,
    uniforms,
    transparent:    false,
    toneMapped:     false,
    side: THREE.DoubleSide,
  });

  const mesh = new THREE.Mesh(geo, mat);
  mesh.visible = false;
  scene.add(mesh);

  renderer.compile(scene, camera);

  TS.renderer = renderer;
  TS.scene    = scene;
  TS.camera   = camera;
  TS.mesh     = mesh;
  TS.uniforms = uniforms;
}

// ─── Helper: target rect ──────────────────────────────────────────────────────
function getTarget(aspect) {
  const vw = window.innerWidth;
  const vh = window.innerHeight;

  // Try real hero rect first (once project page has mounted)
  if (TS.heroCb) {
    const r = TS.heroCb();
    if (r && r.width > 10) {
      return { cx: r.left + r.width * 0.5, cy: r.top + r.height * 0.5, w: r.width, h: r.height };
    }
  }

  // Fallback: 30 % vw centered
  const w = vw * 0.30;
  const h = w / (aspect || 0.737);
  return { cx: vw * 0.5, cy: vh * 0.5, w, h };
}

// ─── Flight ticker ────────────────────────────────────────────────────────────
function tick() {
  if (!TS.active) {
    gsap.ticker.remove(tick);
    return;
  }

  const cfg     = PROJECT_OPEN || ANIMATIONS.transition;
  const delayMs = (cfg.travelDelay ?? 0) * 1000;
  const durMs   = (cfg.travelDuration ?? cfg.flightDuration ?? 1.4) * 1000;
  const totalElapsed = performance.now() - TS.startTime;

  // Initial delay before card travel begins
  const elapsed = Math.max(0, Math.min(totalElapsed - delayMs, durMs));
  const tNorm   = durMs > 0 ? elapsed / durMs : 1.0;

  // Easing: power3.inOut (long, soft start and long, soft landing)
  const p = tNorm < 0.5
    ? 4 * tNorm * tNorm * tNorm
    : 1 - Math.pow(-2 * tNorm + 2, 3) / 2;

  // dp/dt for bend
  const now = performance.now();
  const dt  = _prevT > 0 ? Math.max((now - _prevT) / 1000, 1e-4) : 0.016;
  const dpdt = Math.abs(p - _prevP) / dt;
  _prevP = p;
  _prevT = now;

  const maxSpeed = cfg.peakSpeed || 2.0;
  const uBend    = cfg.bendMax * THREE.MathUtils.clamp(dpdt / maxSpeed, 0, 1) * Math.sin(p * Math.PI);

  const tgt    = getTarget(TS.texAspect);
  const start  = TS.startRect;

  // Overshoot: width peaks at p = 0.62 → ~32 % vw, then settles
  const overshootEnv = Math.sin(Math.min(p / 0.95, 1.0) * Math.PI);
  const overshoot    = 1.0 + (cfg.overshootAmt || 0.03) * overshootEnv;

  const curW  = (start.w  + (tgt.w  - start.w)  * p) * overshoot;
  const curH  = (start.h  + (tgt.h  - start.h)  * p) * overshoot;
  const curCx = start.cx + (tgt.cx - start.cx) * p;
  const curCy = start.cy + (tgt.cy - start.cy) * p;
  const curA  = curW / Math.max(curH, 1);

  const vw = window.innerWidth;
  const vh = window.innerHeight;

  if (TS.uniforms) {
    TS.uniforms.uBend.value        = uBend;
    TS.uniforms.uSplit.value       = cfg.splitMax * THREE.MathUtils.clamp(dpdt / maxSpeed, 0, 1);
    TS.uniforms.uPlaneAspect.value = curA;
    TS.uniforms.uTexAspect.value   = TS.texAspect;
    TS.uniforms.uViewport.value.set(vw, vh);
  }

  if (TS.mesh) {
    TS.mesh.position.set(curCx, curCy, 0);
    TS.mesh.scale.set(curW, curH, 1);
  }

  if (TS.renderer && TS.scene && TS.camera) {
    TS.renderer.render(TS.scene, TS.camera);
  }

  if (tNorm >= 1.0 && totalElapsed >= (delayMs + durMs)) {
    gsap.ticker.remove(tick);
    land();
  }
}

// ─── Land (hand-off at p = 1) ─────────────────────────────────────────────────
function land() {
  TS.landed = true;

  // Seamless hand-off: show hero plane first, keep overlay visible until hero confirms render
  if (TS.heroCb) {
    TS.heroCb('hand-off');
  }

  // Double rAF ensures the hero plane has executed its WebGL draw call before overlay turns off
  requestAnimationFrame(() => {
    requestAnimationFrame(() => {
      window.dispatchEvent(new CustomEvent('project-transition-landed'));
      hideOverlay();
      cleanup();
    });
  });
}

function hideOverlay() {
  TS.active = false;
  if (TS.mesh)   TS.mesh.visible = false;
  if (TS.canvas) TS.canvas.style.display = 'none';
}

function cleanup() {
  TS.arrivedFromNext = false;
  document.body.classList.remove('is-transitioning');
  document.body.style.pointerEvents = 'auto';
  document.dispatchEvent(new CustomEvent('mesh-hover', { detail: false }));
  if (window.__lenis) window.__lenis.start();
  window.dispatchEvent(new CustomEvent('project-transition-complete'));
  if (window.__pageContainer) {
    gsap.set(window.__pageContainer, { opacity: 1, clearProps: 'opacity' });
  }
}

// ─── Public API ───────────────────────────────────────────────────────────────

/**
 * Called when clicking "next project" at the bottom of ProjectDetail.
 * Shared-element handoff conforming to NEXT_PROJECT specs.
 */
export async function startNextProjectTransition({ slug, panelRect, coverUrl, aspect, lang, projectData, navigate }) {
  if (TS.active) return;

  if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) {
    if (navigate) navigate(`/${lang || 'en'}/projects/${slug}`);
    return;
  }

  const cfg = NEXT_PROJECT;

  // 1. Lock input, stop Lenis
  if (window.__lenis) window.__lenis.stop();
  document.body.style.pointerEvents = 'none';

  // 2. Preload + decode next project cover texture BEFORE moving anything
  let imgSource = null;
  try {
    imgSource = await loadDecodedImage(coverUrl);
  } catch (e) {
    console.warn('[startNextProjectTransition] Failed to decode image before flight:', e);
  }

  const tex = new THREE.Texture();
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.minFilter = THREE.LinearMipmapLinearFilter;
  tex.magFilter = THREE.LinearFilter;
  tex.generateMipmaps = true;
  if (imgSource) {
    tex.image = imgSource;
    tex.needsUpdate = true;
  }

  const imgAspect = (imgSource?.width && imgSource?.height)
    ? imgSource.width / imgSource.height
    : (aspect || 0.737);

  // 3. Fade out old page content (hero, text, etc. except fixed nav)
  if (window.__pageContainer) {
    gsap.to(window.__pageContainer, {
      opacity: 0,
      duration: cfg.fadeOutDuration,
      ease: cfg.fadeOutEase,
    });
  }

  // 4. Setup flight with exact DOM panelRect
  const { left, top, width, height } = panelRect;
  const corners = [
    { x: left,         y: top },
    { x: left + width, y: top },
    { x: left + width, y: top + height },
    { x: left,         y: top + height },
  ];

  TS.arrivedFromNext = true;
  if (slug && projectData) TS.cachedProjects.set(slug, projectData);

  // Use startProjectTransition pipeline for flight ticker
  startProjectTransition({
    slug,
    corners,
    coverTex: tex,
    aspect: imgAspect,
    lang,
    projectData,
    navigate,
  });
}

/**
 * Called from Gallery3D and WorksScene3D click handlers.
 * { slug, corners, coverTex, aspect, lang, projectData, navigate }
 */
export function startProjectTransition({ slug, corners, coverTex, aspect, lang, projectData, navigate }) {
  if (TS.active) return; // guard: ignore double-clicks

  const cfg = PROJECT_OPEN || ANIMATIONS.transition;

  // Reduced motion: instant navigate, no overlay
  if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) {
    if (navigate) navigate(`/${lang || 'en'}/projects/${slug}`);
    return;
  }

  TS.active  = false; // will be set true after setup
  TS.landed  = false;
  TS.slug    = slug;
  TS.lang    = lang || 'en';
  TS.heroCb  = null;
  TS.texAspect = aspect || 0.737;
  TS.coverTex  = coverTex;
  if (slug && projectData) TS.cachedProjects.set(slug, projectData);

  // Compute startRect from projected corners
  const xs = corners.map(c => c.x);
  const ys = corners.map(c => c.y);
  const minX = Math.min(...xs), maxX = Math.max(...xs);
  const minY = Math.min(...ys), maxY = Math.max(...ys);
  TS.startRect = {
    cx: (minX + maxX) * 0.5,
    cy: (minY + maxY) * 0.5,
    w:  Math.max(maxX - minX, 10),
    h:  Math.max(maxY - minY, 10),
  };

  // Initialize GL uniforms / mesh at the clicked card position
  if (TS.uniforms) {
    TS.uniforms.uTex.value         = coverTex;
    TS.uniforms.uPlaneAspect.value = TS.startRect.w / Math.max(TS.startRect.h, 1);
    TS.uniforms.uTexAspect.value   = TS.texAspect;
    TS.uniforms.uBend.value        = 0;
    TS.uniforms.uSplit.value       = 0;
    TS.uniforms.uViewport.value.set(window.innerWidth, window.innerHeight);
  }
  if (TS.mesh) {
    TS.mesh.position.set(TS.startRect.cx, TS.startRect.cy, 0);
    TS.mesh.scale.set(TS.startRect.w, TS.startRect.h, 1);
    TS.mesh.visible = true;
  }
  if (TS.canvas) TS.canvas.style.display = 'block';

  // Global UI state
  document.body.classList.add('is-transitioning');
  document.dispatchEvent(new CustomEvent('mesh-hover', { detail: true }));
  if (window.__lenis) window.__lenis.stop();
  window.dispatchEvent(new CustomEvent('project-transition-start', { detail: { slug } }));

  // Navigate ~0.5 s after click (once fade-out is well under way)
  if (navigate) {
    setTimeout(() => navigate(`/${lang || 'en'}/projects/${slug}`), cfg.navigateDelayMs ?? 500);
  }

  // Start flight
  _prevP = 0;
  _prevT = 0;
  TS.startTime = performance.now();
  TS.active    = true;
  gsap.ticker.add(tick);
}

/**
 * Called by ProjectDetail on mount.
 * cb() → returns getBoundingClientRect() of the hero <img>
 * cb('hand-off') → shows the hero GL plane in the same frame
 */
export function registerProjectHero(slug, cb) {
  if (TS.slug !== slug) return;
  TS.heroCb = cb;
  // If flight already finished before hero mounted, hand off now
  if (TS.landed) {
    cb('hand-off');
    requestAnimationFrame(() => {
      requestAnimationFrame(() => {
        hideOverlay();
      });
    });
  }
}

// Keep transitionState shape so ProjectDetail can read .active / .slug / .cachedProjects
export const transitionState = TS;

// preloadProjectAssets — load cover texture early on hover
export function preloadProjectAssets(project) {
  if (!project?.slug) return;
  const rawUrl = project.coverImage?.urlLarge || project.coverImage?.url || project.coverImage || '';
  const url = imageUrl(rawUrl);
  if (!url || TS._preloadSet?.has(url)) return;
  if (!TS._preloadSet) TS._preloadSet = new Set();
  TS._preloadSet.add(url);
  const img = new Image();
  img.crossOrigin = 'anonymous';
  img.src = url;
}

// ─── React Context (so Gallery/Works components can call startProjectTransition) ─
const Ctx = createContext({ startProjectTransition, startNextProjectTransition, registerProjectHero, transitionState });

export function useProjectTransition() { return useContext(Ctx); }

export function TransitionProvider({ children }) {
  return (
    <Ctx.Provider value={{ startProjectTransition, startNextProjectTransition, registerProjectHero, transitionState }}>
      {children}
    </Ctx.Provider>
  );
}

// ─── Canvas component — mounted once in App above <Routes> ───────────────────
export default function TransitionOverlay() {
  const ref = useRef(null);
  useEffect(() => {
    if (ref.current) initGL(ref.current);
  }, []);

  return (
    <canvas
      ref={ref}
      data-scene="overlay"
      style={{
        position:      'fixed',
        inset:         0,
        width:         '100vw',
        height:        '100vh',
        pointerEvents: 'none',
        zIndex:        200,   // above page content, below cursor (cursor is typically 9999)
        display:       'none',
      }}
      aria-hidden="true"
    />
  );
}
