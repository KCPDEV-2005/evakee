import React, { useEffect, useRef, useState } from 'react';
import * as THREE from 'three';
import { useNavigate, useParams } from 'react-router-dom';
import { gsap } from 'gsap';
import { ANIMATIONS, WORKS_TO_PROJECT } from '../config/animations';
import { sharedTextureCache, loadDecodedImage } from '../three/textureLoader.js';
import { imageUrl } from '../config/api.js';
import { useProjectTransition, preloadProjectAssets } from './TransitionOverlay';

// ─── Exact Constants from CbzmU9t4.js ──────────────────────────────────────
const KT = 7;           // Kt = 7 (desktop curved cylinder radius)
const VN = 12;          // vn = 12 (flat / mobile cylinder radius)
const HN_BP = 600;      // hn = 600px mobile breakpoint
const RR_BP = 1280;     // rr = 1280px large desktop breakpoint
const NR = 2;           // nr = 2 columns mobile
const OR = 3;           // or = 3 columns tablet
const TR = 4;           // tr = 4 columns desktop
const AT = 3 / 4;       // at = 3/4 aspect ratio
const MN = 1.28;        // mn = 1.28 horizontal spacing multiplier
const JN = 0.92;        // jn = 0.92 vertical spacing multiplier
const HN = 2.2;         // Hn = 2.2 height target divider
const PN = 52;          // pn = 52 vertical FOV
const KT_CAM = 10;      // kt = 10 camera Z
const VO = 0.58;        // Vo = 0.58
const NO = 0.22;        // No = 0.22
const QO_ZOOM = 72;     // qo = 72
const ZO = 34;          // Zo = 34
const YN = 0.35;        // Yn = 0.35 grid opacity
const AR = 0.18;        // ar = 0.18 grid parallax ratio
const SR = 0.08;        // sr = 0.08 grid lerp
const CR = 13.5;        // cr = 13.5 bend multiplier
const WN = 0.34;        // Wn = 0.34 bend clamp
const UR = 0.12;        // ur = 0.12 bend lerp
const FR = 0.60;        // fr = 0.60 bend floor
const LR = 0.55;        // lr = 0.55 hover bend lift
const JO = 0.014;       // Jo = 0.014 wheel multiplier
const FN_TOUCH = 0.013; // Fn = 0.013 touch multiplier
const UO_DESKTOP = 5;   // Uo = 5 buffer rows desktop
const ZO_MOBILE = 2;    // zo = 2 buffer rows mobile
const KO_TABLET = 3;    // Ko = 3 buffer rows tablet
const ER_TOUCH = 12;    // er = 12 touch displacement threshold
const GR_ENTRANCE = 1200; // gr = 1200ms stagger
const PR_ENTRANCE = 900;  // pr = 900ms duration
const EE_SCALE = new THREE.Vector3(1.1, 1.1, 1);

// ─── Shaders ────────────────────────────────────────────────────────────────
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

    float xn = (uv.x - 0.5) * 2.0;
    float yn = (uv.y - 0.5) * 2.0;

    float archX = 1.0 - xn * xn;
    float archY = 1.0 - yn * yn;
    pos.z -= archX * uBendH;

    float bendShape = mix(0.60, 1.0, 1.0 - yn * yn);
    pos.z -= bendShape * uBendV;

    pos.z += sin(uv.y * 6.283 + uTime * 0.55 + uPhase)
           * sin(uv.x * 3.14  + uTime * 0.35 + uPhase * 1.3) * 0.016;

    vec4 mvPos = modelViewMatrix * vec4(pos, 1.0);
    vViewZ = -mvPos.z;
    gl_Position = projectionMatrix * mvPos;
  }
`;

const fragmentShader = `
  uniform sampler2D uTexture;
  uniform float     uOpacity;
  uniform float     uDepthNear;
  uniform float     uDepthFar;
  uniform vec3      uDepthColor;
  uniform float     uDepthStrength;
  uniform float     uOverlayStr;
  uniform vec3      uOverlayColor;
  varying vec2      vUv;
  varying float     vViewZ;

  vec3 linearToSRGB(vec3 c) {
    return pow(max(c, 0.0), vec3(1.0 / 2.2));
  }

  void main() {
    vec4 col = texture2D(uTexture, vUv);
    float depthT = smoothstep(uDepthNear, uDepthFar, vViewZ);
    float luma   = dot(col.rgb, vec3(0.2126, 0.7152, 0.0722));
    vec3  toned  = mix(col.rgb, vec3(luma), depthT * 0.12);
    toned        = mix(toned, uDepthColor, depthT * uDepthStrength);
    toned        = mix(toned, uOverlayColor, uOverlayStr);
    col.rgb      = linearToSRGB(toned);
    col.a       *= uOpacity;
    gl_FragColor = col;
  }
`;

export default function WorksScene3D({ projects = [], filter = 'ALL', viewMode = 'grid' }) {
  const containerRef = useRef(null);
  const navigate = useNavigate();
  const { lang = 'en' } = useParams();
  const { startProjectTransition } = useProjectTransition() || {};
  const startTransitionRef = useRef(startProjectTransition);
  startTransitionRef.current = startProjectTransition;

  const viewModeRef = useRef(viewMode);
  useEffect(() => {
    viewModeRef.current = viewMode;
  }, [viewMode]);

  const filterRef = useRef(filter);
  const applyFilterRef = useRef(null);
  useEffect(() => {
    filterRef.current = filter;
    if (applyFilterRef.current) {
      applyFilterRef.current(filter);
    }
  }, [filter]);

  const [hoveredProject, setHoveredProject] = useState(null);
  const [labelPos, setLabelPos] = useState({ x: -200, y: -200 });

  useEffect(() => {
    const container = containerRef.current;
    if (!container) return;

    let destroyed = false;
    let animId;

    const w = window.innerWidth;
    const h = window.innerHeight;
    const isMobile = w < HN_BP;
    const isTablet = w >= HN_BP && w < RR_BP;
    const isCurved = !isMobile && !isTablet;
    const cylRadius = isCurved ? KT : VN;
    const F_cols = isMobile ? NR : isTablet ? OR : TR;

    // 1. Scene, Camera, Renderer with fallback and context loss handling
    const scene = new THREE.Scene();
    scene.background = new THREE.Color(0x000000);

    const camera = new THREE.PerspectiveCamera(PN, w / h, 0.1, 300);
    camera.position.set(0, 0, KT_CAM);

    const canvas = document.createElement('canvas');
    canvas.setAttribute('data-scene', 'works');
    container.appendChild(canvas);

    let renderer;
    try {
      renderer = new THREE.WebGLRenderer({
        canvas,
        antialias: true,
        alpha: true,
        preserveDrawingBuffer: true,
        powerPreference: 'high-performance',
      });
    } catch (e) {
      console.warn('WorksScene3D WebGL init failed, retrying with fallback:', e);
      try {
        renderer = new THREE.WebGLRenderer({
          canvas,
          antialias: false,
          alpha: true,
          preserveDrawingBuffer: true,
          powerPreference: 'default',
        });
      } catch (err2) {
        console.error('Fatal: Could not create WebGL context for WorksScene3D:', err2);
        return;
      }
    }

    const handleContextLost = (event) => {
      event.preventDefault();
      console.warn('WorksScene3D: WebGL context lost.');
    };
    canvas.addEventListener('webglcontextlost', handleContextLost, false);

    renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, isMobile ? 1.5 : 2));
    renderer.setSize(w, h);
    renderer.toneMapping = THREE.NoToneMapping;

    // 2. Exact Card Dimensions (from bundle Wt function)
    const fovRad = (PN * Math.PI) / 180;
    const frustumH = 2 * Math.tan(fovRad / 2) * KT_CAM;
    const frustumW = frustumH * camera.aspect;

    let H_cardW, ce_cardH, pe_gapX, xe_gapY, ne_strideY;

    if (isMobile) {
      // Measured exactly from reference screenshot:
      // Side margin = 5.83% of screen (28px on 472px)
      // Card width  = 40.47% of screen (191px on 472px)
      // Gap between = 7.42% of screen (35px on 472px, 18.32% of card width)
      // Card height = Card width / (3/4) (254.7px on 472px)
      // Gap vertical = 10.63% of card height (27px on 472px)
      H_cardW = 0.40466 * frustumW;
      ce_cardH = H_cardW / AT;
      pe_gapX = 0.07415 * frustumW;
      xe_gapY = ce_cardH * 0.1063;
      ne_strideY = ce_cardH + xe_gapY;
    } else if (isTablet) {
      const marginW = (ZO / Math.max(w, 1)) * frustumW;
      const innerW = frustumW - 2 * marginW;
      const gapXRatio = 0.7;
      const gapYRatio = 0.24;
      const targetRows = 4.0;
      const ke = innerW / (F_cols + (F_cols - 1) * gapXRatio);
      const st = (frustumH / targetRows / (1 + gapYRatio)) * AT;
      H_cardW = Math.min(ke, st);
      ce_cardH = H_cardW / AT;
      pe_gapX = H_cardW * gapXRatio;
      xe_gapY = ce_cardH * gapYRatio;
      ne_strideY = ce_cardH + xe_gapY;
    } else {
      // Desktop: 4 columns
      const marginW = (ZO / Math.max(w, 1)) * frustumW;
      const innerW = frustumW - 2 * marginW;
      const padX = (QO_ZOOM * 2 / Math.max(w, 1)) * frustumW;
      const availW = Math.max(innerW - padX, 1e-4);
      const d = (frustumH / (HN + (HN - 1) * JN)) * AT;
      const c = availW / (F_cols + (F_cols - 1) * MN);
      H_cardW = Math.min(d, c);

      // Yt curvature projection check
      const r_half = frustumW * 0.5 - (84 / Math.max(w, 1)) * frustumW;
      const i_stride = H_cardW * MN;
      const x_max = (F_cols * H_cardW + (F_cols - 1) * i_stride) * 0.5 - H_cardW * 0.5;
      const w_ang = Math.atan2(x_max, KT);
      const R_depth = KT * (1 - Math.cos(w_ang));
      const d_proj = KT_CAM / Math.max(KT_CAM - R_depth, 1e-4);
      const c_edge = H_cardW * 0.5 * EE_SCALE.x * Math.cos(w_ang);
      const p_edge = (x_max + c_edge) * d_proj;
      if (p_edge > r_half && r_half > 0) {
        H_cardW = H_cardW * (r_half / p_edge);
      }

      ce_cardH = H_cardW / AT;
      pe_gapX = H_cardW * MN;
      xe_gapY = ce_cardH * JN;
      ne_strideY = ce_cardH + xe_gapY;
    }

    // 3. Curved Cylinder Background Grid (from Nt function)
    let gridLines = null;
    let gridBuf = null;
    let gridMat = null;
    let gridCellH = 3;

    const buildGridGeometry = (viewportW, viewportH) => {
      if (gridLines) {
        scene.remove(gridLines);
        gridBuf?.dispose();
        gridLines = null;
      }

      const aspect = viewportH / Math.max(viewportW, 1);
      const isPortrait = aspect > 1;
      const gridRadius = isPortrait ? 30 : 34;

      // Base half height and ring count
      const baseHalfH = isPortrait ? Math.max(50, 36 * Math.min(aspect, 2.5)) : 36;
      const baseR = isPortrait ? 32 : 24;
      gridCellH = (baseHalfH * 2) / baseR;

      // Ensure geometry extends beyond frustum top and bottom edges (accounting for camera fov and curve)
      const halfFovRad = (PN / 2) * (Math.PI / 180);
      const maxDistance = KT_CAM + gridRadius;
      const maxVisibleHalfH = Math.tan(halfFovRad) * maxDistance;

      // Add extra cells beyond top and bottom edges so no gaps can ever show
      const minHalfH = maxVisibleHalfH + gridCellH * 2;
      const safeHalfH = Math.max(baseHalfH, minHalfH);
      const gridR = Math.ceil((safeHalfH * 2) / gridCellH);
      const gridHalfH = (gridR * gridCellH) / 2;

      const gridVerts = [];

      // Vertical line segments around cylinder (full height plus extra margin)
      const w_segments = 80;
      for (let p = 0; p < w_segments; p++) {
        const angle = (p / w_segments) * Math.PI * 2;
        const gx = Math.cos(angle) * gridRadius;
        const gz = Math.sin(angle) * gridRadius;
        gridVerts.push(gx, -gridHalfH, gz, gx, gridHalfH, gz);
      }

      // Horizontal rings (including extra cell rings at top and bottom)
      const ringSegs = 200;
      for (let p = 0; p <= gridR; p++) {
        const ringY = -gridHalfH + p * gridCellH;
        for (let q = 0; q < ringSegs; q++) {
          const a1 = (q / ringSegs) * Math.PI * 2;
          const a2 = ((q + 1) / ringSegs) * Math.PI * 2;
          gridVerts.push(Math.cos(a1) * gridRadius, ringY, Math.sin(a1) * gridRadius);
          gridVerts.push(Math.cos(a2) * gridRadius, ringY, Math.sin(a2) * gridRadius);
        }
      }

      gridBuf = new THREE.BufferGeometry();
      gridBuf.setAttribute('position', new THREE.Float32BufferAttribute(gridVerts, 3));

      if (!gridMat) {
        const rootStyles = getComputedStyle(document.documentElement);
        const accentCss = rootStyles.getPropertyValue('--accent').trim() || '#BFD16A';
        const gridOpacity = parseFloat(rootStyles.getPropertyValue('--grid-opacity').trim()) || 0.09;
        gridMat = new THREE.ShaderMaterial({
          uniforms: {
            uColor: { value: new THREE.Color(accentCss) },
            uOpacity: { value: gridOpacity },
          },
          vertexShader: 'void main() { gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }',
          fragmentShader: 'uniform vec3 uColor; uniform float uOpacity; void main() { gl_FragColor = vec4(uColor, uOpacity); }',
          transparent: true,
          depthWrite: false,
        });
      }

      gridLines = new THREE.LineSegments(gridBuf, gridMat);
      gridLines.renderOrder = -10;
      scene.add(gridLines);
    };

    buildGridGeometry(w, h);

    // 4. Texture Loader with Queueing and Shared Cache
    const texCache = sharedTextureCache;

    const loadQueue = [];
    let activeLoads = 0;
    const MAX_CONCURRENT = 4;

    const processQueue = () => {
      while (activeLoads < MAX_CONCURRENT && loadQueue.length > 0) {
        const { url, tex } = loadQueue.shift();
        activeLoads++;
        loadDecodedImage(url)
          .then((imgSource) => {
            if (destroyed || !imgSource) return;
            tex.image = imgSource;
            tex.needsUpdate = true;
          })
          .catch((err) => {
            console.warn(`[WorksScene3D] Failed to load texture ${url}:`, err);
          })
          .finally(() => {
            activeLoads--;
            processQueue();
          });
      }
    };

    const getTexture = (rawUrl) => {
      if (!rawUrl) return null;
      const url = imageUrl(rawUrl);
      if (texCache.has(url)) return texCache.get(url);
      const t = new THREE.Texture();
      t.colorSpace = THREE.SRGBColorSpace;
      t.minFilter = THREE.LinearMipmapLinearFilter;
      t.magFilter = THREE.LinearFilter;
      t.generateMipmaps = true;
      texCache.set(url, t);
      loadQueue.push({ url, tex: t });
      return t;
    };

    // 5. Build Cards using be(row, col), St(row), and Pt(row, col) infinite recycling
    // Never remove, reorder or duplicate items because of the filter
    const visibleProjects = projects;
    const matchesFilter = (proj, activeFilter) => {
      if (!activeFilter || activeFilter === 'ALL') return true;
      return Array.isArray(proj?.category) && proj.category.some((c) => typeof c === 'string' && c.trim().toUpperCase() === activeFilter);
    };

    const bufferRows = isMobile ? ZO_MOBILE : isTablet ? KO_TABLET : UO_DESKTOP;
    const baseMeshScale = isMobile
      ? new THREE.Vector3(1, 1, 1)
      : EE_SCALE;
    const frustumRows = Math.ceil(frustumH / Math.max(ne_strideY, 1e-4));
    const planeGeo = new THREE.PlaneGeometry(H_cardW, ce_cardH, 12, 10);
    const depthColor = new THREE.Color(0x000000).convertSRGBToLinear();

    const allCards = [];

    // be(row, col): returns horizontal center X
    function be(row, col) {
      const isOdd = ((row % 2) + 2) % 2 === 1;
      const i = -((F_cols * H_cardW + (F_cols - 1) * pe_gapX) / 2) + H_cardW / 2;
      const h_offset = isOdd ? (H_cardW + pe_gapX) * 0 : 0;
      return i + col * (H_cardW + pe_gapX) + h_offset;
    }

    // St(row): returns baseline Y (cards positioned downward)
    function St(row) {
      return frustumH / 2 - ce_cardH / 2 - xe_gapY * 0.3 - row * ne_strideY;
    }

    // Pt(row, col): modulo index into visibleProjects
    function Pt(row, col) {
      if (!visibleProjects.length) return null;
      const total = visibleProjects.length;
      const idx = ((row * F_cols + col) % total + total) % total;
      return visibleProjects[idx];
    }

    // Apply curvature & cylinder rotation to mesh based on homeX & homeY
    function updateCardCurvature(mesh) {
      const homeX = mesh.userData.homeX;
      const homeY = mesh.userData.homeY;

      const i_ang = Math.atan2(homeX, isCurved ? KT : VN);
      const h_dist = isCurved
        ? THREE.MathUtils.clamp(
          Math.abs(homeX) / Math.max(((F_cols - 1) * (H_cardW + pe_gapX)) / 2, 1e-4),
          0,
          1
        )
        : 1;
      const x_smooth = isCurved ? THREE.MathUtils.smoothstep(h_dist, NO, 1) : 1;
      const w_lerp = isCurved ? THREE.MathUtils.lerp(1, VO, x_smooth) : 1;
      const R_rotY = i_ang * w_lerp;
      const d_rotX = isCurved ? 0 : Math.atan2(homeY, VN);

      mesh.rotation.y = -R_rotY;
      mesh.rotation.x = d_rotX;

      const p_depth = (isCurved ? KT : VN) * (1 - Math.cos(R_rotY) * Math.cos(d_rotX));
      const zLayer = (((mesh.userData.vRow % 1000) + 1000) % 1000) * 1e-4;
      mesh.position.z = p_depth + zLayer;
    }

    // on(): Syncs cylinder curvature rotation and Z position for all cards on mobile/curved
    function on() {
      allCards.forEach(({ mesh }) => {
        updateCardCurvature(mesh);
      });
    }

    // Instantiate buffer rows: from -bufferRows to frustumRows + bufferRows
    if (visibleProjects.length > 0) {
      for (let r = -bufferRows; r < frustumRows + bufferRows; r++) {
        for (let c = 0; c < F_cols; c++) {
          const proj = Pt(r, c);
          if (!proj) continue;

          const homeX = be(r, c);
          const homeY = St(r);

          const tex = getTexture(proj.coverImage);
          const mat = new THREE.ShaderMaterial({
            uniforms: {
              uTexture: { value: tex },
              uBendH: { value: 0 },
              uBendV: { value: 0 },
              uTime: { value: 0 },
              uPhase: { value: Math.random() * Math.PI * 2 },
              uOpacity: { value: 0.0 },
              uDepthNear: { value: 8.0 },
              uDepthFar: { value: 25.0 },
              uDepthColor: { value: depthColor },
              uDepthStrength: { value: 0.16 },
              uOverlayStr: { value: matchesFilter(proj, filterRef.current) ? 0 : 0.9 },
              uOverlayColor: { value: new THREE.Color(0x000000) },
            },
            vertexShader,
            fragmentShader,
            side: THREE.DoubleSide,
            transparent: true,
            depthWrite: true,
            toneMapped: false,
          });

          const isMatch = matchesFilter(proj, filterRef.current);
          const mesh = new THREE.Mesh(planeGeo, mat);
          mesh.userData = {
            ...proj,
            vRow: r,
            col: c,
            homeX,
            homeY,
            isInteractive: isMatch,
            targetOverlay: isMatch ? 0 : 0.9,
            baseScale: baseMeshScale.clone(),
            targetScale: baseMeshScale.clone(),
            hoverBend: 0,
            entranceDelay: Math.random() * GR_ENTRANCE,
            entranceDone: false,
          };

          mesh.position.set(homeX, homeY, 0);
          updateCardCurvature(mesh);
          mesh.scale.copy(baseMeshScale);
          mesh.frustumCulled = false;

          scene.add(mesh);
          allCards.push({ mesh, vRow: r, col: c });
        }
      }
    }

    // Process queued textures
    processQueue();

    // Un(): Recycles topmost and bottommost rows beyond viewport frustum boundaries
    function Un() {
      if (!allCards.length) return;
      const topThreshold = frustumH / 2 + ne_strideY * (bufferRows - 1);
      const bottomThreshold = -(frustumH / 2 + ne_strideY * (bufferRows - 1));

      // Group cards by vRow
      const rowMap = new Map();
      allCards.forEach((item) => {
        const row = item.mesh.userData.vRow;
        if (!rowMap.has(row)) rowMap.set(row, []);
        rowMap.get(row).push(item);
      });

      const sortedRows = Array.from(rowMap.keys()).sort((a, b) => a - b);
      const topRow = sortedRows[0];
      const bottomRow = sortedRows[sortedRows.length - 1];

      // If top row scrolled above top threshold, teleport it to the bottom
      if (rowMap.get(topRow)[0].mesh.position.y > topThreshold) {
        const nextVRow = bottomRow + 1;
        const lowestHomeY = rowMap.get(bottomRow)[0].mesh.userData.homeY;
        rowMap.get(topRow).forEach((item) => {
          const c = item.mesh.userData.col;
          const nextProj = Pt(nextVRow, c);
          if (nextProj) {
            item.mesh.userData.homeX = be(nextVRow, c);
            item.mesh.userData.homeY = lowestHomeY - ne_strideY;
            item.mesh.position.x = item.mesh.userData.homeX;
            item.mesh.position.y = item.mesh.userData.homeY;
            item.mesh.material.uniforms.uTexture.value = getTexture(nextProj.coverImage);
            processQueue();
            item.mesh.material.needsUpdate = true;
            Object.assign(item.mesh.userData, nextProj, { vRow: nextVRow, col: c });
            const isMatch = matchesFilter(nextProj, filterRef.current);
            item.mesh.userData.isInteractive = isMatch;
            item.mesh.userData.targetOverlay = isMatch ? 0 : 0.9;
            item.vRow = nextVRow;
            updateCardCurvature(item.mesh);
          }
        });
        return;
      }

      // If bottom row scrolled below bottom threshold, teleport it to the top
      if (rowMap.get(bottomRow)[0].mesh.position.y < bottomThreshold) {
        const prevVRow = topRow - 1;
        const highestHomeY = rowMap.get(topRow)[0].mesh.userData.homeY;
        rowMap.get(bottomRow).forEach((item) => {
          const c = item.mesh.userData.col;
          const prevProj = Pt(prevVRow, c);
          if (prevProj) {
            item.mesh.userData.homeX = be(prevVRow, c);
            item.mesh.userData.homeY = highestHomeY + ne_strideY;
            item.mesh.position.x = item.mesh.userData.homeX;
            item.mesh.position.y = item.mesh.userData.homeY;
            item.mesh.material.uniforms.uTexture.value = getTexture(prevProj.coverImage);
            processQueue();
            item.mesh.material.needsUpdate = true;
            Object.assign(item.mesh.userData, prevProj, { vRow: prevVRow, col: c });
            const isMatch = matchesFilter(prevProj, filterRef.current);
            item.mesh.userData.isInteractive = isMatch;
            item.mesh.userData.targetOverlay = isMatch ? 0 : 0.9;
            item.vRow = prevVRow;
            updateCardCurvature(item.mesh);
          }
        });
      }
    }

    applyFilterRef.current = (activeFilter) => {
      allCards.forEach(({ mesh }) => {
        const isMatch = matchesFilter(mesh.userData, activeFilter);
        mesh.userData.isInteractive = isMatch;
        mesh.userData.targetOverlay = isMatch ? 0 : 0.9;
      });
    };

    // 6. Physics & Infinite Momentum
    let te = 0; // infinite scroll target accumulator
    let I_scroll = 0; // smoothed scroll
    let l_bend = 0; // smoothed vertical bend
    let ge_grid = 0;

    const handleWheel = (e) => {
      if (viewModeRef.current === 'grid') {
        te += e.deltaY * JO;
      }
    };

    let touchStartY = 0;
    let touchLastY = 0;
    let touchDeltaY = 0;
    let isTouchDragging = false;

    const isElementBlocked = (cx, cy) => {
      const navEl = document.querySelector('.nav');
      if (navEl) {
        const r = navEl.getBoundingClientRect();
        if (cx >= r.left && cx <= r.right && cy >= r.top && cy <= r.bottom) return true;
      }
      const topControls = document.querySelector('.works-controls-top');
      if (topControls) {
        const r = topControls.getBoundingClientRect();
        if (cx >= r.left && cx <= r.right && cy >= r.top && cy <= r.bottom) return true;
      }
      const bottomControls = document.querySelector('.works-controls-bottom');
      if (bottomControls) {
        const r = bottomControls.getBoundingClientRect();
        if (cx >= r.left && cx <= r.right && cy >= r.top && cy <= r.bottom) return true;
      }
      return false;
    };

    // 7. Raycaster & Pointer
    const raycaster = new THREE.Raycaster();
    const mouse = new THREE.Vector2(-100, -100);
    let hoveredMesh = null;

    const handleTouchStart = (e) => {
      if (viewModeRef.current !== 'grid') return;
      const t = e.touches[0];
      if (!t || isElementBlocked(t.clientX, t.clientY)) return;
      touchStartY = t.clientY;
      touchLastY = t.clientY;
      touchDeltaY = 0;
      isTouchDragging = false;
    };

    const handleTouchMove = (e) => {
      if (viewModeRef.current !== 'grid') return;
      const t = e.touches[0];
      if (!t || isElementBlocked(t.clientX, t.clientY)) return;
      e.preventDefault();

      const totalDist = Math.abs(t.clientY - touchStartY);
      if (!isTouchDragging && totalDist <= ER_TOUCH) {
        touchLastY = t.clientY;
        touchDeltaY = 0;
        return;
      }

      const diff = touchLastY - t.clientY;
      touchDeltaY = diff;
      isTouchDragging = true;
      te += diff * FN_TOUCH;
      touchLastY = t.clientY;
    };

    const handleTouchEnd = (e) => {
      if (viewModeRef.current !== 'grid') return;
      if (!isTouchDragging) {
        // Tap on card on mobile
        const t = e.changedTouches?.[0];
        if (!t || isElementBlocked(t.clientX, t.clientY)) return;
        const rect = canvas.getBoundingClientRect();
        const normX = ((t.clientX - rect.left) / rect.width) * 2 - 1;
        const normY = -((t.clientY - rect.top) / rect.height) * 2 + 1;
        raycaster.setFromCamera(new THREE.Vector2(normX, normY), camera);
        const cardMeshes = allCards.map((c) => c.mesh);
        const hits = raycaster.intersectObjects(cardMeshes, false);
        if (hits.length > 0) {
          hoveredMesh = hits[0].object;
          handleClick();
        }
        return;
      }
      // Momentum flick release
      te += touchDeltaY * FN_TOUCH * 5;
      touchDeltaY = 0;
      isTouchDragging = false;
    };

    window.addEventListener('wheel', handleWheel, { passive: true });
    window.addEventListener('touchstart', handleTouchStart, { passive: true });
    window.addEventListener('touchmove', handleTouchMove, { passive: false });
    window.addEventListener('touchend', handleTouchEnd, { passive: true });

    const handleMouseMove = (e) => {
      mouse.x = (e.clientX / window.innerWidth) * 2 - 1;
      mouse.y = -(e.clientY / window.innerHeight) * 2 + 1;
      setLabelPos({ x: e.clientX, y: e.clientY });
    };

    const handleClick = () => {
      if (hoveredMesh?.userData?.slug) {
        const hit = hoveredMesh;
        const slug = hit.userData.slug;
        const tex = hit.material?.uniforms?.uTexture?.value;

        // SPEC G: ALL WORKS -> PROJECT OPEN
        // 1. t=0: click on card C. Lenis stopped, pointer-events off, further clicks ignored.
        // The grid keeps rendering (no unmount, no freeze). Its drift/tilt eases to velocity 0 over 0.5s, power2.out.
        if (window.__lenis) window.__lenis.stop();
        document.body.style.pointerEvents = 'none';

        // Ease scroll target te to current I_scroll over 0.5s power2.out
        gsap.to({ val: te }, {
          val: I_scroll,
          duration: WORKS_TO_PROJECT.driftDuration,
          ease: WORKS_TO_PROJECT.driftEase,
          onUpdate: function () {
            te = this.targets()[0].val;
          },
        });

        // 2. t=0 to 0.7s: ALL cards (C included) fade opacity 1->0, stagger 0.03 by distance from C, power2.inOut.
        // Opacity only, no scale, no blur, no expanding card.
        const hitX = hit.position.x;
        const hitY = hit.position.y;

        allCards.forEach(({ mesh }) => {
          if (!mesh.material?.uniforms?.uOpacity) return;
          const dist = Math.hypot(mesh.position.x - hitX, mesh.position.y - hitY);
          const staggerDelay = dist * (WORKS_TO_PROJECT.cardsStagger * 0.3);

          gsap.to(mesh.material.uniforms.uOpacity, {
            value: 0,
            duration: WORKS_TO_PROJECT.cardsFadeDuration,
            delay: staggerDelay,
            ease: WORKS_TO_PROJECT.cardsFadeEase,
          });
        });

        // Preload project assets and texture
        preloadProjectAssets(hit.userData);

        // 3. t=0.7s: navigate() to the project. The route mounts with the shell untouched.
        setTimeout(() => {
          document.body.style.pointerEvents = 'auto';
          // Mark navigation source as works for ProjectDetail
          sessionStorage.setItem('fromWorksToProject', 'true');
          navigate(`/${lang}/projects/${slug}`);
        }, WORKS_TO_PROJECT.cardsFadeDuration * 1000);
      }
    };

    window.addEventListener('mousemove', handleMouseMove, { passive: true });
    window.addEventListener('click', handleClick);

    // 8. Resize Handling: ResizeObserver on container with 100ms debounce
    let lastW = container.clientWidth || window.innerWidth;
    let lastH = container.clientHeight || window.innerHeight;
    let resizeTimer = null;

    const performResize = (newW, newH) => {
      camera.aspect = newW / newH;
      camera.updateProjectionMatrix();
      renderer.setSize(newW, newH);
      renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 1.5));
      buildGridGeometry(newW, newH);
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
    const handleTransitionStart = () => {
      setTimeout(() => {
        isRendering = false;
      }, 420);
    };
    const handleTransitionComplete = () => {
      isRendering = true;
    };
    window.addEventListener('project-transition-start', handleTransitionStart);
    window.addEventListener('project-transition-complete', handleTransitionComplete);

    // 8. Animation Loop
    let lastTime = performance.now();
    let startTime = performance.now();
    let totalTime = 0;
    let entranceActive = true;

    const animate = (now) => {
      if (destroyed) return;
      animId = requestAnimationFrame(animate);
      if (!isRendering) return;

      // ── Skip heavy card & raycast work when list view is active ──
      if (viewModeRef.current !== 'grid') return;

      const dt = Math.min((now - lastTime) / 1000, 0.05);
      lastTime = now;
      totalTime += dt;

      // Card entrance animation: cubic ease out with random stagger (gr = 1200ms, pr = 900ms)
      if (entranceActive) {
        const elapsed = now - startTime;
        let allDone = true;
        allCards.forEach(({ mesh }) => {
          if (mesh.userData.entranceDone) return;
          const cardElapsed = elapsed - (mesh.userData.entranceDelay || 0);
          if (cardElapsed <= 0) {
            allDone = false;
            return;
          }
          const prog = Math.min(1, cardElapsed / PR_ENTRANCE);
          const cubicEase = 1 - Math.pow(1 - prog, 3);
          mesh.material.uniforms.uOpacity.value = cubicEase;
          if (prog >= 1) {
            mesh.userData.entranceDone = true;
            mesh.material.uniforms.uOpacity.value = 1.0;
          } else {
            allDone = false;
          }
        });
        if (allDone) {
          entranceActive = false;
          allCards.forEach(({ mesh }) => {
            mesh.userData.entranceDone = true;
            mesh.material.uniforms.uOpacity.value = 1.0;
          });
        }
      }

      // Scroll smoothing: Qo = 0.08
      const r_prev = I_scroll;
      I_scroll += (te - I_scroll) * 0.08 * (dt * 60);
      const h_vel = I_scroll - r_prev;

      // Velocity bend: cr = 13.5, clamp Wn = 0.34, ur = 0.12
      const w_targetBend = THREE.MathUtils.clamp(h_vel * CR, -WN, WN);
      l_bend += (w_targetBend - l_bend) * UR;

      // When scrolled, shift card positions & invoke recycling Un() and on()
      if (Math.abs(h_vel) > 5e-5) {
        allCards.forEach(({ mesh }) => {
          mesh.userData.homeY += h_vel;
          mesh.position.y += h_vel;
        });
        Un();
        on();
      }

      // Update uniforms & scale
      const expLerp = 1 - Math.exp(-8 * dt);
      allCards.forEach(({ mesh }) => {
        const u = mesh.userData;
        mesh.material.uniforms.uBendV.value = l_bend + (u.hoverBend || 0);
        mesh.material.uniforms.uTime.value = totalTime;

        u.targetScale = hoveredMesh === mesh ? baseMeshScale.clone().multiplyScalar(1.05) : baseMeshScale;
        mesh.scale.lerp(u.targetScale, expLerp);

        const curOv = mesh.material.uniforms.uOverlayStr.value;
        const targetOv = u.targetOverlay ?? (hoveredMesh === mesh ? 0.15 : 0);
        mesh.material.uniforms.uOverlayStr.value = curOv + (targetOv - curOv) * 0.06;
      });

      // Grid line parallax: offset horizontal lines by the scroll value wrapped by one cell height
      // offset = ((scroll % cell) + cell) % cell (works for negative scroll too)
      if (gridLines && gridCellH > 0) {
        const rawScroll = -I_scroll * AR;
        const cell = gridCellH;
        const offset = ((rawScroll % cell) + cell) % cell;
        gridLines.position.y = offset;
      }

      // Raycasting
      if (viewModeRef.current === 'grid') {
        raycaster.setFromCamera(mouse, camera);
        const cardMeshes = allCards.map((c) => c.mesh);
        const hits = raycaster.intersectObjects(cardMeshes, false);

        if (hits.length > 0 && hits[0].object.userData.isInteractive !== false) {
          const hit = hits[0].object;
          if (hoveredMesh !== hit) {
            hoveredMesh = hit;
            setHoveredProject(hit.userData);
            preloadProjectAssets(hit.userData);
            document.dispatchEvent(new CustomEvent('mesh-hover', { detail: true }));
          }
        } else if (hoveredMesh) {
          hoveredMesh = null;
          setHoveredProject(null);
          document.dispatchEvent(new CustomEvent('mesh-hover', { detail: false }));
        }
      }

      renderer.render(scene, camera);
    };

    animId = requestAnimationFrame(animate);

    return () => {
      destroyed = true;
      cancelAnimationFrame(animId);

      window.removeEventListener('wheel', handleWheel);
      window.removeEventListener('touchstart', handleTouchStart);
      window.removeEventListener('touchmove', handleTouchMove);
      window.removeEventListener('touchend', handleTouchEnd);
      window.removeEventListener('mousemove', handleMouseMove);
      window.removeEventListener('click', handleClick);
      clearTimeout(resizeTimer);
      resizeObserver.disconnect();
      window.removeEventListener('project-transition-start', handleTransitionStart);
      window.removeEventListener('project-transition-complete', handleTransitionComplete);

      document.dispatchEvent(new CustomEvent('mesh-hover', { detail: false }));
      setHoveredProject(null);

      canvas.removeEventListener('webglcontextlost', handleContextLost);
      planeGeo.dispose();
      gridBuf?.dispose();
      gridMat?.dispose();

      allCards.forEach(({ mesh }) => {
        mesh.material.dispose();
      });

      renderer.dispose();
      renderer.forceContextLoss();
      if (container.contains(canvas)) {
        container.removeChild(canvas);
      }
    };
  }, [projects, navigate, lang]);

  return (
    <div
      className="gallery-canvas-wrapper"
      style={{
        opacity: viewMode === 'grid' ? 1 : 0,
        transition: 'opacity 0.4s cubic-bezier(0.22, 1, 0.36, 1)',
        pointerEvents: viewMode === 'grid' ? 'auto' : 'none',
        zIndex: 1,
      }}
    >
      <div ref={containerRef} style={{ width: '100%', height: '100%' }} />

      {hoveredProject && viewMode === 'grid' && (
        <div
          className="project-label"
          style={{
            position: 'fixed',
            left: labelPos.x + 18,
            top: labelPos.y + 18,
            pointerEvents: 'none',
            zIndex: 1500,
            background: 'var(--color-glass)',
            border: '1px solid var(--color-glass-border)',
            backdropFilter: 'blur(14px) saturate(1.4)',
            WebkitBackdropFilter: 'blur(14px) saturate(1.4)',
            borderRadius: '999px',
            padding: '10px 18px',
            display: 'flex',
            alignItems: 'baseline',
            gap: '10px',
            color: 'var(--color-white)',
            boxShadow: '0 8px 32px rgba(0,0,0,0.25)',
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
    </div>
  );
}
