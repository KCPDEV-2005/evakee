import React, { useEffect, useRef, useState, useImperativeHandle, forwardRef } from 'react';
import * as THREE from 'three';
import { SVGLoader } from 'three/examples/jsm/loaders/SVGLoader.js';
import { useNavigate } from 'react-router-dom';
import { gsap } from 'gsap';
import { setupBrandEnvironment, createBrandMaterial } from '../three/brandEnv.js';
import { sharedTextureCache, loadDecodedImage } from '../three/textureLoader.js';
import { imageUrl } from '../config/api.js';
import { useProjectTransition, preloadProjectAssets } from './TransitionOverlay';
import { usePageTransition } from './PageTransition';
import { ANIMATIONS, PROJECT_OPEN, HOVER_SLOW } from '../config/animations';

const V = 1.1;
const CARDS_PER_ROW = 12;
const ROWS = 5;
const YO = 0.72; // spiral radius factor
const XO = 1.26; // desktop spiral scale factor
const QO = 0.88; // mobile portrait spiral scale factor
const BN = 0.25; // max horizontal bend clamp
const XN = 0.15; // max vertical bend clamp

// Module-level caches so revisiting the page is instantaneous with zero reload lag
let cachedSymbolGeometry = null;
let cachedSymbolMaxDim = 1;
const globalTextureCache = sharedTextureCache;

// Vertex Shader with parabolic arch bend and subtle idle wave
const vertexShader = `
  uniform float uBendH;
  uniform float uBendV;
  uniform float uTime;
  uniform float uPhase;
  varying vec2  vUv;
  varying float vViewZ;

  void main() {
    vUv = uv;
    vec3 pos = position;

    // UV-space coords centered on 0 (-1 to +1)
    float xn = (uv.x - 0.5) * 2.0;
    float yn = (uv.y - 0.5) * 2.0;

    // Parabolic arch: 1 at center, 0 at edges
    float archX = 1.0 - xn * xn;
    float archY = 1.0 - yn * yn;

    pos.z -= archX * uBendH;
    pos.z -= archY * uBendV;

    // Subtle idle wave per panel
    pos.z += sin(uv.y * 6.283 + uTime * 0.55 + uPhase)
           * sin(uv.x * 3.14  + uTime * 0.35 + uPhase * 1.3) * 0.016;

    vec4 mvPos = modelViewMatrix * vec4(pos, 1.0);
    vViewZ = -mvPos.z;
    gl_Position = projectionMatrix * mvPos;
  }
`;

// Fragment Shader (original image colors everywhere, front and back)
const fragmentShader = `
  uniform sampler2D uTexture;
  uniform float     uOpacity;
  varying vec2      vUv;

  vec3 linearToSRGB(vec3 c) {
    return pow(max(c, 0.0), vec3(1.0 / 2.2));
  }

  void main() {
    vec4 col = texture2D(uTexture, vUv);
    col.rgb  = linearToSRGB(col.rgb);
    col.a   *= uOpacity;
    gl_FragColor = col;
  }
`;

function getLayoutConfig() {
  const w = window.innerWidth;
  const isPortrait = window.innerHeight > w;

  if (w < 768 && !isPortrait) {
    return { fov: 50, cameraZ: 13, radius: 7.8, panelW: 1.4 * V, panelH: 1.9 * V, rowSpacing: 7 };
  } else if (w < 500) {
    return { fov: 70, cameraZ: 7.5, radius: 4.5, panelW: 1 * V, panelH: 1.4 * V, rowSpacing: 5.5 };
  } else if (w < 768) {
    return { fov: 70, cameraZ: 9.5, radius: 4.6, panelW: 1 * V, panelH: 1.4 * V, rowSpacing: 3.8 };
  } else if (w < 1024 && isPortrait) {
    return { fov: 65, cameraZ: 9, radius: 5.5, panelW: 1 * V, panelH: 1.4 * V, rowSpacing: 6.5 };
  } else if (w < 1024) {
    return { fov: 60, cameraZ: 11, radius: 6.5, panelW: 1.2 * V, panelH: 1.6 * V, rowSpacing: 4 };
  } else {
    return { fov: 50, cameraZ: 13, radius: 7.8, panelW: 1.4 * V, panelH: 1.9 * V, rowSpacing: 7 };
  }
}

function getObjectScale() {
  const w = window.innerWidth;
  if (w < 500) return 2.9;
  if (w < 768) return 3.4;
  if (w < 1024) return 4.5;
  return 6.5;
}

const Gallery3D = forwardRef(function Gallery3D({ projects = [], mode = 'rings', currentLang = 'en' }, ref) {
  const containerRef = useRef(null);
  const navigate = useNavigate();
  const { startProjectTransition } = useProjectTransition() || {};
  const startTransitionRef = useRef(startProjectTransition);
  startTransitionRef.current = startProjectTransition;

  const { navigateWithTransition, isNavigating, beginNavigation, homeCanvas } = usePageTransition();
  const navigateWithTransitionRef = useRef(navigateWithTransition);
  navigateWithTransitionRef.current = navigateWithTransition;

  // Track mode in a ref so changes don't rebuild the scene
  const modeRef = useRef(mode);

  // Floating Label state (only updates when hoveredProject identity changes, position uses direct DOM transform)
  const [hoveredProject, setHoveredProject] = useState(null);
  const labelRef = useRef(null);

  // Idle spin speed multiplier ref (smoothly drops to HOVER_SLOW.scale when card is hovered)
  const spinScaleRef = useRef(1.0);
  const isDebug = typeof window !== 'undefined' && new URLSearchParams(window.location.search).get('debug') === '1';

  // Sync modeRef whenever mode prop changes (no scene rebuild)
  useEffect(() => {
    modeRef.current = mode;
  }, [mode]);

  useImperativeHandle(ref, () => ({
    // exposed methods if needed
  }));

  useEffect(() => {
    const container = containerRef.current;
    if (!container) return;

    let destroyed = false;
    let animId;

    const isMobile = window.innerWidth < 768 || window.matchMedia('(hover: none)').matches;
    const canHover = window.matchMedia('(hover: hover)').matches;

    // 1. Scene, Camera, Renderer
    const scene = new THREE.Scene();
    scene.background = new THREE.Color(0x000000);

    const layout = getLayoutConfig();
    const camera = new THREE.PerspectiveCamera(layout.fov, window.innerWidth / window.innerHeight, 0.1, 100);
    camera.position.set(0, 0, layout.cameraZ);

    const maxDpr = isMobile ? 1.5 : 2;
    const dpr = Math.min(window.devicePixelRatio || 1, maxDpr);
    window.__currentDPR = dpr;

    const urlParams = new URLSearchParams(window.location.search);
    const antialiasSetting = urlParams.get('aa') !== '0';

    // 1. Canvas & WebGLRenderer with Context Loss Handling
    const canvas = document.createElement('canvas');
    canvas.setAttribute('data-scene', 'home');
    container.appendChild(canvas);

    let renderer;
    try {
      renderer = new THREE.WebGLRenderer({
        canvas,
        antialias: antialiasSetting,
        alpha: false,
        powerPreference: 'high-performance',
      });
    } catch (e) {
      console.warn('WebGL initialization failed, retrying with fallback options:', e);
      try {
        renderer = new THREE.WebGLRenderer({
          canvas,
          antialias: false,
          alpha: false,
          powerPreference: 'default',
        });
      } catch (err2) {
        console.error('Fatal: Could not create WebGL context:', err2);
        return;
      }
    }

    homeCanvas.current = canvas;
    if (isNavigating.current) canvas.style.pointerEvents = 'none';
    window.__webglRendererInfo = renderer.info;

    const handleContextLost = (event) => {
      event.preventDefault();
      console.warn('Gallery3D: WebGL context lost.');
    };
    canvas.addEventListener('webglcontextlost', handleContextLost, false);

    renderer.setPixelRatio(dpr);
    renderer.setSize(window.innerWidth, window.innerHeight);

    // 2. Brand Environment, Tone Mapping & Lights
    const brandEnv = setupBrandEnvironment(renderer, scene);
    const envTexture = brandEnv.envTexture;

    const orbitPointLight = new THREE.PointLight(0xffffff, 22, 14);
    scene.add(orbitPointLight);

    // 2b. Soft Shadow behind logo at z=-3
    const shadowCanvas = document.createElement('canvas');
    shadowCanvas.width = 256;
    shadowCanvas.height = 256;
    const shadowCtx = shadowCanvas.getContext('2d');
    const shadowGrad = shadowCtx.createRadialGradient(128, 128, 0, 128, 128, 128);
    shadowGrad.addColorStop(0, 'rgba(0,0,0,1)');
    shadowGrad.addColorStop(0.5, 'rgba(0,0,0,0.6)');
    shadowGrad.addColorStop(1, 'rgba(0,0,0,0)');
    shadowCtx.fillStyle = shadowGrad;
    shadowCtx.fillRect(0, 0, 256, 256);
    const shadowTex = new THREE.CanvasTexture(shadowCanvas);

    const shadowGeo = new THREE.PlaneGeometry(8, 8);
    const shadowMat = new THREE.MeshBasicMaterial({
      map: shadowTex,
      transparent: true,
      opacity: 0.32,
      depthWrite: false,
      blending: THREE.NormalBlending,
    });
    const shadowMesh = new THREE.Mesh(shadowGeo, shadowMat);
    shadowMesh.position.set(0, 0, -3);
    scene.add(shadowMesh);

    // 3. Curved Background Grid (from original ThreeBackgroundGrid)
    // Sized larger than viewport so no edge or empty band appears during mobile overscroll/toolbar shifts
    const aspect = window.innerHeight / Math.max(window.innerWidth, 1);
    const isPortrait = aspect > 1;
    const gridRadius = isPortrait ? 30 : 34;
    const gridHalfH = isPortrait ? Math.max(50, 36 * Math.min(aspect, 2.5)) : 36;
    const gridR = isPortrait ? 32 : 24;
    const gridVerts = [];

    const w_segments = 80;
    for (let p = 0; p < w_segments; p++) {
      const angle = (p / w_segments) * Math.PI * 2;
      const gx = Math.cos(angle) * gridRadius;
      const gz = Math.sin(angle) * gridRadius;
      gridVerts.push(gx, -gridHalfH, gz, gx, gridHalfH, gz);
    }

    const ringSegs = 200;
    for (let p = 0; p <= gridR; p++) {
      const ringY = -gridHalfH + (p / gridR) * gridHalfH * 2;
      for (let q = 0; q < ringSegs; q++) {
        const a1 = (q / ringSegs) * Math.PI * 2;
        const a2 = ((q + 1) / ringSegs) * Math.PI * 2;
        gridVerts.push(Math.cos(a1) * gridRadius, ringY, Math.sin(a1) * gridRadius);
        gridVerts.push(Math.cos(a2) * gridRadius, ringY, Math.sin(a2) * gridRadius);
      }
    }

    const gridBuf = new THREE.BufferGeometry();
    gridBuf.setAttribute('position', new THREE.Float32BufferAttribute(gridVerts, 3));
    const rootStyles = getComputedStyle(document.documentElement);
    const accentCss = rootStyles.getPropertyValue('--accent').trim() || '#BFD16A';
    const gridOpacity = parseFloat(rootStyles.getPropertyValue('--grid-opacity').trim()) || 0.09;
    const gridMat = new THREE.ShaderMaterial({
      uniforms: {
        uColor: { value: new THREE.Color(accentCss) },
        uOpacity: { value: gridOpacity },
      },
      vertexShader: 'void main() { gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }',
      fragmentShader: 'uniform vec3 uColor; uniform float uOpacity; void main() { gl_FragColor = vec4(uColor, uOpacity); }',
      transparent: true,
      depthWrite: false,
    });
    const gridLines = new THREE.LineSegments(gridBuf, gridMat);
    gridLines.renderOrder = -10;
    scene.add(gridLines);

    // 5. Center Evakee Symbol (Cached geometry for instant appearance)
    const symbolGroup = new THREE.Group();
    let maxDim = cachedSymbolMaxDim || 1;

    const symbolMat = createBrandMaterial(envTexture, isMobile);

    if (cachedSymbolGeometry) {
      const mesh = new THREE.Mesh(cachedSymbolGeometry, symbolMat);
      symbolGroup.add(mesh);
      const targetScale = getObjectScale() / cachedSymbolMaxDim;
      symbolGroup.scale.setScalar(targetScale);
    } else {
      const svgLoader = new SVGLoader();
      svgLoader.load('/brand/evakee-symbol.svg', (data) => {
        if (destroyed) return;
        const shapes = [];
        data.paths.forEach((path) => {
          const fillColor = path.userData?.node?.getAttribute('fill') || path.color?.getHexString?.() || '';
          if (fillColor === '#000000' || fillColor === 'black' || fillColor === '000000') {
            return;
          }
          shapes.push(...SVGLoader.createShapes(path));
        });

        if (shapes.length > 0) {
          let minX = Infinity, minY = Infinity, maxX = -Infinity, maxY = -Infinity;
          shapes.forEach((s) => {
            const pts = s.getPoints();
            pts.forEach((pt) => {
              if (pt.x < minX) minX = pt.x;
              if (pt.x > maxX) maxX = pt.x;
              if (pt.y < minY) minY = pt.y;
              if (pt.y > maxY) maxY = pt.y;
            });
          });
          const svgW = isFinite(maxX - minX) ? maxX - minX : 1;
          const svgH = isFinite(maxY - minY) ? maxY - minY : 1;
          const size = Math.max(svgW, svgH);

          const geom = new THREE.ExtrudeGeometry(shapes, {
            depth: size * 0.12,
            bevelThickness: size * 0.02,
            bevelSize: size * 0.014,
            bevelOffset: 0,
            bevelSegments: 10,
            curveSegments: 48,
            bevelEnabled: true,
          });
          geom.scale(1, -1, 1);
          geom.center();
          geom.computeVertexNormals();
          geom.computeBoundingBox();

          const bbox = geom.boundingBox;
          cachedSymbolMaxDim = Math.max(bbox.max.x - bbox.min.x, bbox.max.y - bbox.min.y, bbox.max.z - bbox.min.z);
          cachedSymbolGeometry = geom;
          maxDim = cachedSymbolMaxDim;

          const mesh = new THREE.Mesh(geom, symbolMat);
          symbolGroup.add(mesh);

          const targetScale = getObjectScale() / maxDim;
          symbolGroup.scale.setScalar(targetScale);
        }
      });
    }

    symbolGroup.rotation.x = 0.18;
    scene.add(symbolGroup);

    // 5. 5 Ring Groups x 12 Cards = 60 Meshes
    const ringGroups = [];
    const allCards = [];

    const textureLoader = new THREE.TextureLoader();
    const loadedTextures = new Map();

    // Staggered texture loading — prioritized visible cards first, then batch rest in groups of 4
    const highPriQueue = [];
    const lowPriQueue = [];
    let activeLoads = 0;
    const MAX_CONCURRENT = 4;

    // Texture pre-upload queue for idle frames
    const uploadQueue = [];
    let isUserActive = false;
    let userActiveTimer = null;
    const markUserActive = () => {
      isUserActive = true;
      clearTimeout(userActiveTimer);
      userActiveTimer = setTimeout(() => {
        isUserActive = false;
      }, 300);
    };

    const processQueue = () => {
      while (activeLoads < MAX_CONCURRENT && (highPriQueue.length > 0 || lowPriQueue.length > 0)) {
        const item = highPriQueue.length > 0 ? highPriQueue.shift() : lowPriQueue.shift();
        const { url, tex } = item;
        activeLoads++;
        loadDecodedImage(url)
          .then((imgSource) => {
            if (destroyed || !imgSource) return;
            tex.image = imgSource;
            tex.needsUpdate = true;
            uploadQueue.push(tex);
          })
          .catch((err) => {
            console.warn(`[Gallery3D] Error loading texture ${url}:`, err);
          })
          .finally(() => {
            activeLoads--;
            processQueue();
          });
      }
    };

    const getTexture = (rawUrl, isVisibleFirst = false) => {
      if (!rawUrl) return null;
      const url = imageUrl(rawUrl);
      if (globalTextureCache.has(url)) return globalTextureCache.get(url);
      if (loadedTextures.has(url)) return loadedTextures.get(url);
      // Create placeholder texture with full crisp rendering settings
      const tex = new THREE.Texture();
      tex.colorSpace = THREE.SRGBColorSpace;
      tex.minFilter = THREE.LinearMipmapLinearFilter;
      tex.magFilter = THREE.LinearFilter;
      tex.generateMipmaps = true;
      loadedTextures.set(url, tex);
      globalTextureCache.set(url, tex);

      if (isVisibleFirst) {
        highPriQueue.push({ url, tex });
      } else {
        lowPriQueue.push({ url, tex });
      }
      return tex;
    };

    // Card plane geometry with subdivisions for parabolic bending
    const planeGeo = new THREE.PlaneGeometry(layout.panelW, layout.panelH, 12, 8);
    const depthColor = new THREE.Color(0x5235CC).convertSRGBToLinear();

    // Fill rows
    for (let c = 0; c < ROWS; c++) {
      const group = new THREE.Group();
      group.position.y = c * layout.rowSpacing - ((ROWS - 1) * layout.rowSpacing) / 2;

      for (let S = 0; S < CARDS_PER_ROW; S++) {
        const projIndex = (c * CARDS_PER_ROW + S) % (projects.length || 1);
        const proj = projects[projIndex] || {
          title: `Project ${projIndex + 1}`,
          category: ['Concept'],
          slug: `project-${projIndex + 1}`,
          coverImage: '',
        };

        const thetaRing = ((S + c * 0.5) / CARDS_PER_ROW) * Math.PI * 2;
        const thetaSpiral = (S / CARDS_PER_ROW) * Math.PI * 2;
        const ySpiral = (S / CARDS_PER_ROW - 0.5) * layout.rowSpacing;

        // Front-facing visible cards at default view (center row c=2, front angles S ≈ 2..4)
        const isVisibleFirst = (c === 2 && S >= 2 && S <= 4) || (c === 1 && S === 3) || (c === 3 && S === 3);

        const mat = new THREE.ShaderMaterial({
          uniforms: {
            uTexture: { value: getTexture(proj.coverImage, isVisibleFirst) },
            uBendH: { value: 0 },
            uBendV: { value: 0 },
            uTime: { value: 0 },
            uPhase: { value: Math.random() * Math.PI * 2 },
            uOpacity: { value: 0 },
            uDepthNear: { value: layout.cameraZ * 0.58 },
            uDepthFar: { value: layout.cameraZ * 1.85 },
            uDepthColor: { value: depthColor },
            uDepthStrength: { value: 0.22 },
          },
          vertexShader,
          fragmentShader,
          side: THREE.DoubleSide,
          transparent: true,
          depthWrite: true,
          toneMapped: false,
        });

        const card = new THREE.Mesh(planeGeo, mat);
        card.frustumCulled = false;
        card.userData = {
          ...proj,
          thetaRing,
          thetaSpiral,
          ySpiral,
          targetScale: new THREE.Vector3(1, 1, 1),
          entranceDelay: Math.random() * 200,
          entranceStart: null,
          entranceDone: false,
        };

        group.add(card);
        allCards.push(card);
      }

      ringGroups.push(group);
      scene.add(group);
    }

    // Start staggered texture loading after all cards queued
    processQueue();

    // 6. Morph Function
    let ee = modeRef.current === 'spiral' ? 1 : 0;
    let ze = 1;

    function morph(val) {
      const isMobPortrait = isMobile && window.innerHeight > window.innerWidth;
      const targetSpiralScale = isMobPortrait ? QO : XO;
      ze = 1 + (targetSpiralScale - 1) * val;
      const currentRadius = layout.radius * (1 - 0.28 * val);

      allCards.forEach((card) => {
        const u = card.userData;
        const theta = u.thetaRing + (u.thetaSpiral - u.thetaRing) * val;
        card.position.x = Math.cos(theta) * currentRadius;
        card.position.z = Math.sin(theta) * currentRadius;
        card.position.y = u.ySpiral * val;
        card.rotation.y = -(theta - Math.PI / 2);
        card.scale.setScalar(ze);
      });
    }
    morph(ee);

    // 7. Physics State
    let Re = 0; // scroll target
    let De = 0; // scroll smoothed
    let prevDe = 0;
    let gridSmoothRotY = 0; // independently smoothed grid rotation
    let L = 0; // angular momentum
    let Te = 0; // total cylinder spin angle
    let Be = 0; // smoothed bend horizontal
    let Ge = 0; // smoothed bend vertical
    let lastTime = 0;
    let totalElapsed = 0;
    let lastHoveredTime = -1000; // for hover slowdown grace period (0.12s)
    let fadeTimer;

    // Release velocity mode check (?vel=new opts into rolling window; default is legacy single-event)
    const urlParamsObj = new URLSearchParams(window.location.search);
    const useNewVelocity = urlParamsObj.get('vel') === 'new';

    // Input accumulation refs: collected from events, applied once inside tick
    let pendingWheelDeltaY = 0;
    let pendingTouchDeltaY = 0;

    // Wheel Scroll
    const handleWheel = (e) => {
      if (isNavigating.current) return;
      markUserActive();
      pendingWheelDeltaY += e.deltaY;
    };

    // Touch Drag & Tap
    let touchStartY = 0;
    let touchStartX = 0;
    let touchPrevY = 0;
    let touchVelocity = 0;
    let isTouchDragging = false;
    const ER_TOUCH = 10; // Drag threshold in px

    // Rolling window history for smooth release velocity (80-100ms)
    const touchHistory = [];

    const overCanvas = (x, y) =>
      !isNavigating.current && document.elementFromPoint(x, y) === canvas;
    let touchId = null;
    const cancelTouch = () => {
      touchId = null;
      isTouchDragging = false;
      touchHistory.length = 0;
    };

    const handleTouchStart = (e) => {
      if (isNavigating.current) return;
      if (e.touches.length > 0) {
        const t = e.touches[0];
        if (e.target !== canvas || e.touches.length !== 1 || !overCanvas(t.clientX, t.clientY)) return cancelTouch();
        touchId = t.identifier;
        touchStartX = t.clientX;
        touchStartY = t.clientY;
        touchPrevY = touchStartY;
        touchVelocity = 0;
        isTouchDragging = false;
        touchHistory.length = 0;
        touchHistory.push({ time: performance.now(), y: touchStartY });
        markUserActive();
      }
    };

    const handleTouchMove = (e) => {
      if (isNavigating.current) return;
      if (e.touches.length > 0) {
        const t = e.touches[0];
        if (t.identifier !== touchId || !overCanvas(t.clientX, t.clientY)) return cancelTouch();

        const totalDist = Math.hypot(t.clientX - touchStartX, t.clientY - touchStartY);
        if (!isTouchDragging && totalDist <= ER_TOUCH) {
          touchPrevY = t.clientY;
          return;
        }

        isTouchDragging = true;
        markUserActive();
        const currentY = t.clientY;
        const dy = touchPrevY - currentY;
        touchVelocity = dy;
        touchPrevY = currentY;

        // Record rolling touch history
        const nowMs = performance.now();
        touchHistory.push({ time: nowMs, y: currentY });
        while (touchHistory.length > 0 && nowMs - touchHistory[0].time > 100) {
          touchHistory.shift();
        }

        // Accumulate input for single-frame tick application
        pendingTouchDeltaY += dy;
        e.preventDefault();
      }
    };

    const handleTouchEnd = (e) => {
      if (isNavigating.current) return;
      const end = e.changedTouches?.[0];
      if (!end || end.identifier !== touchId || !overCanvas(end.clientX, end.clientY)) return cancelTouch();
      touchId = null;
      if (!isTouchDragging) {
        const hit = hitAt(end.clientX, end.clientY);
        if (hit) {
          triggerProjectOpen(hit);
          return;
        }
      }

      // Calculate release velocity: default is old single-event; ?vel=new opts into rolling window
      let releaseVelocity = touchVelocity;
      if (useNewVelocity && touchHistory.length >= 2) {
        const first = touchHistory[0];
        const last = touchHistory[touchHistory.length - 1];
        const dtWindow = (last.time - first.time) / 1000;
        if (dtWindow > 0.015) {
          const totalDy = first.y - last.y;
          releaseVelocity = (totalDy / dtWindow) * (1 / 60);
        }
      }

      L += releaseVelocity * 0.008;
      L = THREE.MathUtils.clamp(L, -2, 2);
      isTouchDragging = false;
      touchHistory.length = 0;
    };

    window.addEventListener('wheel', handleWheel, { passive: true });
    canvas.addEventListener('touchstart', handleTouchStart, { passive: true });
    canvas.addEventListener('touchmove', handleTouchMove, { passive: false });
    canvas.addEventListener('touchend', handleTouchEnd, { passive: true });

    canvas.addEventListener('touchcancel', cancelTouch);

    // 8. Raycaster & Pointer Hover
    const raycaster = new THREE.Raycaster();
    const mouse = new THREE.Vector2(-100, -100);
    let currentHoveredMesh = null;
    let pointerMoved = false;

    let lastPointerClientX = -200;
    let lastPointerClientY = -200;

    const clearHover = () => {
      pointerMoved = false;
      lastPointerClientX = lastPointerClientY = -200;
      lastHoveredTime = -1000;
      spinScaleRef.current = 1;
      if (!currentHoveredMesh) return;
      currentHoveredMesh = null;
      setHoveredProject(null);
      document.dispatchEvent(new CustomEvent('mesh-hover', { detail: false }));
    };

    const handleMouseMove = (e) => {
      if (e.target !== canvas || !overCanvas(e.clientX, e.clientY)) return clearHover();
      mouse.x = (e.clientX / window.innerWidth) * 2 - 1;
      mouse.y = -(e.clientY / window.innerHeight) * 2 + 1;
      lastPointerClientX = e.clientX;
      lastPointerClientY = e.clientY;
      pointerMoved = true;
    };

    const triggerProjectOpen = (mesh) => {
      if (!mesh || !mesh.userData?.slug || isNavigating.current) return;
      const hit = mesh;
      const slug = hit.userData.slug;
      const tex = hit.material?.uniforms?.uTexture?.value;
      const imgAspect = (tex?.image?.width && tex?.image?.height)
        ? tex.image.width / tex.image.height
        : 0.737;

      // The shared router handles the phone transition and instant desktop fallbacks.
      if (window.innerWidth <= 767 || !startTransitionRef.current || !tex ||
          window.matchMedia('(prefers-reduced-motion: reduce)').matches) {
        navigateWithTransitionRef.current('/' + currentLang + '/projects/' + slug);
        return;
      }

      const cfg = PROJECT_OPEN || ANIMATIONS.transition;
      if (!beginNavigation()) return;
      currentHoveredMesh = null;
      setHoveredProject(null);
      if (labelRef.current) {
        labelRef.current.style.opacity = '0';
        labelRef.current.style.display = 'none';
      }
      document.dispatchEvent(new CustomEvent('mesh-hover', { detail: false }));

      // Project the 4 corners of the clicked mesh to screen pixels
      const halfW = layout.panelW * 0.5;
      const halfH = layout.panelH * 0.5;
      const localCorners = [
        new THREE.Vector3(-halfW, halfH, 0),
        new THREE.Vector3(halfW, halfH, 0),
        new THREE.Vector3(halfW, -halfH, 0),
        new THREE.Vector3(-halfW, -halfH, 0),
      ];
      hit.updateWorldMatrix(true, false);
      const corners = localCorners.map((pt) => {
        const wp = pt.clone().applyMatrix4(hit.matrixWorld);
        const proj = wp.project(camera);
        return {
          x: ((proj.x + 1) * 0.5) * window.innerWidth,
          y: ((-proj.y + 1) * 0.5) * window.innerHeight,
        };
      });

      // Hide clicked mesh — overlay takes over in same frame
      hit.visible = false;

      // Fade all OTHER cards (power1.inOut, starting immediately)
      allCards.forEach((c) => {
        if (c !== hit && c.material?.uniforms?.uOpacity) {
          gsap.to(c.material.uniforms.uOpacity, {
            value: 0,
            duration: cfg.fadeOtherDuration,
            ease: cfg.fadeOtherEase || 'power1.inOut',
          });
        }
      });

      // Fade center 3D symbol
      if (symbolMat) {
        symbolMat.transparent = true;
        gsap.to(symbolMat, {
          opacity: 0,
          duration: cfg.fadeSymbolDuration,
          ease: cfg.fadeSymbolEase || 'power2.out',
        });
      }

      preloadProjectAssets(hit.userData);

      startTransitionRef.current({
        slug,
        corners,
        coverTex: tex,
        aspect: imgAspect,
        lang: currentLang,
        projectData: hit.userData,
        navigate,
      });

      // Stop home GL once fade is done (~0.45 s), free GPU
      clearTimeout(fadeTimer);
      fadeTimer = setTimeout(() => { isRendering = false; }, (cfg.fadeOtherDuration ?? 0.45) * 1000 + 400);
    };

    function hitAt(x, y) {
      const rect = canvas.getBoundingClientRect();
      mouse.set((x - rect.left) / rect.width * 2 - 1, 1 - (y - rect.top) / rect.height * 2);
      raycaster.setFromCamera(mouse, camera);
      return raycaster.intersectObjects(allCards, false)[0]?.object;
    }

    const handleClick = (event) => {
      // touchend already handles taps. Never activate a stale hover target.
      if (event.pointerType === 'touch' || event.sourceCapabilities?.firesTouchEvents ||
          event.target !== canvas || !overCanvas(event.clientX, event.clientY)) return;
      triggerProjectOpen(hitAt(event.clientX, event.clientY));
    };

    canvas.addEventListener('pointerleave', clearHover);
    canvas.addEventListener('mousemove', handleMouseMove, { passive: true });
    canvas.addEventListener('click', handleClick);

    // 9. Resize Handling: ResizeObserver on container with 100ms debounce
    // Only resize when width changes or height changes by more than 120px (ignores mobile address bar collapses)
    let lastW = container.clientWidth || window.innerWidth;
    let lastH = container.clientHeight || window.innerHeight;
    let resizeTimer = null;

    const performResize = (newW, newH) => {
      const newLayout = getLayoutConfig();
      camera.aspect = newW / newH;
      camera.fov = newLayout.fov;
      camera.position.z = newLayout.cameraZ;
      camera.updateProjectionMatrix();

      const newScale = getObjectScale() / maxDim;
      symbolGroup.scale.setScalar(newScale);

      renderer.setSize(newW, newH);
      renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 1.5));
      lastW = newW;
      lastH = newH;
    };

    const resizeObserver = new ResizeObserver((entries) => {
      if (!entries || !entries[0]) return;
      const { width: newW, height: newH } = entries[0].contentRect;
      if (!newW || !newH) return;

      const widthChanged = Math.abs(newW - lastW) > 1;
      const heightChangedLarge = Math.abs(newH - lastH) > 120;

      if (widthChanged || heightChangedLarge) {
        clearTimeout(resizeTimer);
        resizeTimer = setTimeout(() => {
          performResize(newW, newH);
        }, 100);
      }
    });
    resizeObserver.observe(container);

    let isRendering = true;
    let isTabHidden = document.hidden;
    let justReturnedFromHidden = false;

    const handleVisibilityChange = () => {
      isTabHidden = document.hidden;
      if (!isTabHidden) {
        justReturnedFromHidden = true;
      }
    };
    document.addEventListener('visibilitychange', handleVisibilityChange);

    let startTime = 0;
    const handleTransitionStart = () => {
      // Stop rendering the old scene once its fade ends
      fadeTimer = setTimeout(() => {
        isRendering = false;
      }, 850);
    };
    const handleTransitionComplete = () => {
      isRendering = true;
    };
    window.addEventListener('project-transition-start', handleTransitionStart);
    window.addEventListener('project-transition-complete', handleTransitionComplete);

    // Single Clock: Unified gsap.ticker callback driving physics, scene render & same-frame DOM writes
    const onTick = (time, deltaTime, frame) => {
      if (destroyed || !isRendering || isTabHidden) return;

      const nowSec = time;
      if (startTime === 0) startTime = nowSec;
      if (lastTime === 0) lastTime = nowSec;

      let dt = deltaTime / 1000;
      if (justReturnedFromHidden || dt > 0.05) {
        dt = 1 / 60;
        justReturnedFromHidden = false;
      }
      lastTime = nowSec;
      totalElapsed += dt;

      // Idle texture pre-upload: upload 1 texture to GPU per frame during idle periods
      if (!isUserActive && !isNavigating.current && uploadQueue.length > 0) {
        const texToUpload = uploadQueue.shift();
        if (texToUpload && renderer) {
          renderer.initTexture(texToUpload);
        }
      }

      // Toggle Morph Lerp — read modeRef so no scene rebuild on toggle
      const targetJ = modeRef.current === 'spiral' ? 1 : 0;
      if (Math.abs(targetJ - ee) > 1e-4) {
        ee += (targetJ - ee) * (1 - Math.exp(-5.5 * dt));
        morph(ee);
      }

      // Apply pending inputs inside the tick (not inside event callbacks)
      if (pendingWheelDeltaY !== 0) {
        Re -= pendingWheelDeltaY * 0.005;
        L += pendingWheelDeltaY * 0.004;
        L = THREE.MathUtils.clamp(L, -2, 2);
        pendingWheelDeltaY = 0;
      }
      if (pendingTouchDeltaY !== 0) {
        Re -= pendingTouchDeltaY * 0.005;
        L += pendingTouchDeltaY * 0.004;
        L = THREE.MathUtils.clamp(L, -2, 2);
        pendingTouchDeltaY = 0;
      }

      // Physics integration: time-based lerp & damping using 1 - pow(1 - f, dt * 60)
      const deLerp = 1 - Math.pow(1 - 0.1, dt * 60);
      De += (Re - De) * deLerp;
      const velocity = De - prevDe;
      prevDe = De;

      const isCardsMoving = Math.abs(velocity) > 0.0001 || Math.abs(L) > 0.001;

      // Hover slowdown evaluation (asymmetric damping + grace window)
      if (currentHoveredMesh) {
        lastHoveredTime = totalElapsed;
      }
      const isCardHovered = Boolean(currentHoveredMesh) || (totalElapsed - lastHoveredTime < HOVER_SLOW.releaseDelay);
      const isInteracting = isTouchDragging || isUserActive || isNavigating.current || pendingWheelDeltaY !== 0 || pendingTouchDeltaY !== 0;
      const targetScale = (!isInteracting && isCardHovered) ? HOVER_SLOW.scale : 1.0;

      const isSlowing = targetScale < spinScaleRef.current;
      const dur = isSlowing ? HOVER_SLOW.easeIn : HOVER_SLOW.easeOut;
      const f = 1 - Math.exp(-3 / (60 * dur));
      const damp = 1 - Math.pow(1 - f, dt * 60);
      spinScaleRef.current += (targetScale - spinScaleRef.current) * damp;

      if (!isNavigating.current) {
        L *= Math.pow(0.92, dt * 60);
        Te += (0.08 * spinScaleRef.current + L) * dt;

        // Bend factors driven by velocity and momentum
        const bendHLerp = 1 - Math.pow(1 - 0.08, dt * 60);
        const bendVLerp = 1 - Math.pow(1 - 0.12, dt * 60);
        Be += (THREE.MathUtils.clamp(L * 0.1, -BN, BN) - Be) * bendHLerp;
        Ge += (THREE.MathUtils.clamp(velocity * 8, -XN, XN) - Ge) * bendVLerp;
      }

      // Group Vertical Wrapping (optimized array traversal, no closure allocations)
      const totalH = ROWS * layout.rowSpacing;
      for (let i = 0; i < ringGroups.length; i++) {
        const grp = ringGroups[i];
        if (!isNavigating.current) grp.position.y -= velocity;
        if (grp.position.y > totalH / 2 + layout.rowSpacing) {
          grp.position.y -= totalH;
        }
        if (grp.position.y < -totalH / 2 - layout.rowSpacing) {
          grp.position.y += totalH;
        }
        grp.rotation.y = Te;
      }

      // Center Symbol Counter-rotation & Wobble
      symbolGroup.rotation.y = -Te * 2;
      symbolGroup.rotation.x = Math.sin(totalElapsed * 0.4) * 0.08;
      symbolGroup.rotation.z = -0.1;

      // Orbiting PointLight sweeping highlight across metal
      const sweepAngle = Te * 1.3;
      orbitPointLight.position.set(Math.cos(sweepAngle) * 4, Math.sin(sweepAngle * 0.5) * 1.5, Math.sin(sweepAngle) * 4);

      // Grid horizontal parallax on scroll: ultra-smooth, gentle damped ease
      const targetGridRotY = -De * 0.008;
      gridSmoothRotY += (targetGridRotY - gridSmoothRotY) * (1 - Math.exp(-2.5 * dt));
      gridLines.rotation.y = gridSmoothRotY;

      // Soft Shadow pulse
      shadowMat.opacity = 0.325 + Math.sin(totalElapsed * 0.8) * 0.075;

      // Card entrance fade & uniform updates (optimized for loop)
      const elapsedMs = (nowSec - startTime) * 1000;
      for (let i = 0; i < allCards.length; i++) {
        const card = allCards[i];
        const u = card.userData;
        if (!u.entranceDone) {
          if (elapsedMs >= u.entranceDelay) {
            if (!u.entranceStart) u.entranceStart = elapsedMs;
            const progress = Math.min((elapsedMs - u.entranceStart) / 280, 1);
            card.material.uniforms.uOpacity.value = progress;
            if (progress >= 1) {
              u.entranceDone = true;
            }
          }
        }

        card.material.uniforms.uBendH.value = Be;
        card.material.uniforms.uBendV.value = Ge;
        card.material.uniforms.uTime.value = totalElapsed;
      }

      // Raycasting for cards hover: at most once per frame, only when pointer or cards moved
      if (canHover && lastPointerClientX >= 0 && !overCanvas(lastPointerClientX, lastPointerClientY)) clearHover();
      if (canHover && lastPointerClientX >= 0 && (pointerMoved || isCardsMoving)) {
        pointerMoved = false;
        raycaster.setFromCamera(mouse, camera);
        const intersects = raycaster.intersectObjects(allCards, false);

        if (intersects.length > 0) {
          const hit = intersects[0].object;
          if (currentHoveredMesh !== hit) {
            currentHoveredMesh = hit;
            setHoveredProject(hit.userData);
            preloadProjectAssets(hit.userData);
            document.dispatchEvent(new CustomEvent('mesh-hover', { detail: true }));
          }
        } else {
          if (currentHoveredMesh !== null) {
            currentHoveredMesh = null;
            setHoveredProject(null);
            document.dispatchEvent(new CustomEvent('mesh-hover', { detail: false }));
          }
        }
      }

      renderer.render(scene, camera);

      // Same-frame DOM updates: position hover label immediately after scene render
      if (canHover && labelRef.current && lastPointerClientX > -100) {
        labelRef.current.style.transform = `translate3d(${lastPointerClientX + 18}px, ${lastPointerClientY + 18}px, 0)`;
      }
    };

    gsap.ticker.add(onTick);

    return () => {
      destroyed = true;
      homeCanvas.current = null;
      gsap.ticker.remove(onTick);

      window.removeEventListener('wheel', handleWheel);
      canvas.removeEventListener('touchstart', handleTouchStart);
      canvas.removeEventListener('touchmove', handleTouchMove);
      canvas.removeEventListener('touchend', handleTouchEnd);
      canvas.removeEventListener('mousemove', handleMouseMove);
      canvas.removeEventListener('pointerleave', clearHover);
      canvas.removeEventListener('touchcancel', cancelTouch);
      clearTimeout(fadeTimer);
      canvas.removeEventListener('click', handleClick);
      clearTimeout(resizeTimer);
      clearTimeout(userActiveTimer);
      resizeObserver.disconnect();
      document.removeEventListener('visibilitychange', handleVisibilityChange);
      window.removeEventListener('project-transition-start', handleTransitionStart);
      window.removeEventListener('project-transition-complete', handleTransitionComplete);

      document.dispatchEvent(new CustomEvent('mesh-hover', { detail: false }));

      canvas.removeEventListener('webglcontextlost', handleContextLost);
      shadowGeo.dispose();
      shadowMat.dispose();
      shadowTex.dispose();
      gridBuf.dispose();
      gridMat.dispose();
      brandEnv.dispose();
      planeGeo.dispose();
      symbolMat.dispose();

      allCards.forEach((c) => {
        c.geometry.dispose();
        c.material.dispose();
      });

      // Only dispose textures that are not currently in global cache or flight
      loadedTextures.forEach((t) => {
        let inGlobal = false;
        for (const [k, v] of globalTextureCache.entries()) {
          if (v === t) { inGlobal = true; break; }
        }
        if (!inGlobal) {
          t.dispose();
        }
      });
      loadedTextures.clear();

      renderer.dispose();
      renderer.forceContextLoss();
      if (container.contains(canvas)) {
        container.removeChild(canvas);
      }
    };
  }, [projects, currentLang, navigate, isNavigating, beginNavigation, homeCanvas]);

  return (
    <div className="gallery-canvas-wrapper">
      <div ref={containerRef} style={{ width: '100%', height: '100%' }} />

      {/* Floating Project Label (Glass Pill, hover:hover only, zero React re-render on mousemove) */}
      {hoveredProject && (
        <div
          ref={labelRef}
          className="project-label"
          style={{
            position: 'fixed',
            left: 0,
            top: 0,
            transform: 'translate3d(-200px, -200px, 0)',
            willChange: 'transform',
            pointerEvents: 'none',
            zIndex: 1500,
            background: 'var(--color-glass)',
            border: '1px solid var(--color-glass-border)',
            backdropFilter: 'blur(12px)',
            WebkitBackdropFilter: 'blur(12px)',
            borderRadius: '999px',
            padding: '10px 18px',
            display: 'flex',
            alignItems: 'baseline',
            gap: '10px',
            color: 'var(--color-white)',
            boxShadow: '0 8px 32px rgba(0,0,0,0.2)',
          }}
        >
          <span style={{ fontSize: '16px', fontWeight: 700, letterSpacing: '0.02em' }}>
            {hoveredProject.title}
          </span>
          <span style={{ fontSize: '14px', opacity: 0.7, textTransform: 'uppercase' }}>
            {Array.isArray(hoveredProject.category)
              ? hoveredProject.category.join(' / ')
              : hoveredProject.category}
          </span>
        </div>
      )}

      {/* Live Hover Slow tuner (?debug=1) */}
      {isDebug && (
        <div
          style={{
            position: 'fixed',
            top: 80,
            right: 20,
            zIndex: 99999,
            background: 'rgba(10, 10, 10, 0.88)',
            color: '#00ff88',
            fontFamily: 'monospace',
            fontSize: '11px',
            padding: '10px 14px',
            borderRadius: '8px',
            border: '1px solid #00ff8844',
            lineHeight: 1.6,
            boxShadow: '0 4px 20px rgba(0,0,0,0.5)',
            width: '240px',
          }}
        >
          <div style={{ fontWeight: 700, color: '#fff', borderBottom: '1px solid #333', paddingBottom: 4, marginBottom: 6 }}>
            HOVER SLOW TUNER (?debug=1)
          </div>
          <div style={{ display: 'flex', justifyContent: 'space-between', marginBottom: 4 }}>
            <span>HOVER_SLOW.scale:</span>
            <span id="hover-slow-debug-val" style={{ color: '#00ffcc' }}>{HOVER_SLOW.scale}</span>
          </div>
          <input
            type="range"
            min="0.05"
            max="0.6"
            step="0.01"
            defaultValue={HOVER_SLOW.scale}
            onChange={(e) => {
              const val = parseFloat(e.target.value);
              HOVER_SLOW.scale = val;
              const valEl = document.getElementById('hover-slow-debug-val');
              if (valEl) valEl.textContent = val.toFixed(2);
            }}
            style={{ width: '100%', cursor: 'pointer' }}
          />
        </div>
      )}
    </div>
  );
});

export default Gallery3D;

