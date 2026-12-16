
import React, { useEffect, useState, useRef } from 'react';
import { useParams, Link, useNavigate } from 'react-router-dom';
import * as THREE from 'three';
import { gsap } from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';
import API_BASE, { imageUrl } from '../config/api';
import { ANIMATIONS, WORKS_TO_PROJECT, NEXT_PROJECT, GALLERY_BEND, PROJECT_OPEN, PROJECT_OPEN_STAGES, BEND_MODEL } from '../config/animations';
import SiteFooter from '../components/SiteFooter';
import ThreeBackgroundGrid from '../components/ThreeBackgroundGrid';
import { sharedTextureCache, loadDecodedImage } from '../three/textureLoader.js';
import { useProjectTransition, registerProjectHero, startNextProjectTransition, transitionState } from '../components/TransitionOverlay';
import { useSeo } from '../hooks/useSeo';
import '../styles/ProjectPage.css';

gsap.registerPlugin(ScrollTrigger);

const MOBILE_PROJECT_QUERY = '(max-width: 767px)';

// BEND SHADERS: 'k95' (travelling S-curve with smoothstep) and 'legacy' (screen-center symmetric parabola)
const vertexShader = `
  uniform float uBend;
  uniform float uBendMode; // 1.0 = k95, 0.0 = legacy
  uniform float uScrollDir; // +1.0 = scroll down, -1.0 = scroll up
  uniform float uPlaneWidth;
  uniform vec2  uViewport;
  varying vec2  vUv;

  void main() {
    vUv = uv;

    // Projected position in 2D pixel space (orthographic camera)
    vec4 worldPos = modelMatrix * vec4(position, 1.0);
    float pxX = worldPos.x;
    float pxY = worldPos.y;

    float h = max(uViewport.y, 1.0);
    float w = max(uViewport.x, 1.0);

    if (uBendMode > 0.5) {
      // K95 Reference S-curve model:
      // Monotone ramp / smooth hump with smoothstep, travelling along screen with scroll direction.
      // Maximum pull-in: 0.039 * viewportW (56px at 1440px width).
      float yN = clamp(pxY / h, 0.0, 1.0);
      float t = uScrollDir >= 0.0 ? yN : 1.0 - yN;
      float halfPlaneW = max(uPlaneWidth * 0.5, 1.0);
      float s = 0.039 * w * abs(uBend) * smoothstep(0.12, 0.88, t);
      // World X starts at the left edge of the viewport.
      float cx = w * 0.5;
      pxX = cx + (pxX - cx) * (1.0 - s / halfPlaneW);
    } else {
      // Legacy model: symmetric about viewport center
      float yN = (pxY - h * 0.5) / (h * 0.5);
      pxX = w * 0.5 + (pxX - w * 0.5) * (1.0 - uBend * yN * yN);
    }

    gl_Position = projectionMatrix * viewMatrix * vec4(pxX, pxY, worldPos.z, 1.0);
  }
`;

// Fragment Shader with cover fitting & bottom-to-top reveal & zoom
const fragmentShader = `
  uniform sampler2D uTex;
  uniform float     uReveal;
  uniform float     uScale;
  uniform float     uPlaneAspect;
  uniform float     uTexAspect;
  varying vec2      vUv;

  vec2 coverUv(vec2 uv, float planeAspect, float texAspect) {
    vec2 sUv = vec2(uv.x, 1.0 - uv.y);
    if (planeAspect > texAspect) {
      float scale = texAspect / planeAspect;
      return vec2(sUv.x, (sUv.y - 0.5) * scale + 0.5);
    } else {
      float scale = planeAspect / texAspect;
      return vec2((sUv.x - 0.5) * scale + 0.5, sUv.y);
    }
  }

  void main() {
    vec2 correctedUv = coverUv(vUv, uPlaneAspect, uTexAspect);

    // Zoom from center
    vec2 uv = (correctedUv - 0.5) / uScale + 0.5;

    // Bottom-to-top reveal: visible only where correctedUv.y > (1.0 - uReveal)
    if (correctedUv.y < (1.0 - uReveal) || uv.x < 0.0 || uv.x > 1.0 || uv.y < 0.0 || uv.y > 1.0) {
      discard;
    }

    gl_FragColor = texture2D(uTex, uv);
    #include <colorspace_fragment>
  }
`;

function TextRoll({ text }) {
  if (!text) return null;
  return (
    <span className="cat-wave">
      {text.split('').map((char, i) => (
        <span key={i} className="cat-char" style={{ '--i': i }}>
          <span className="cat-char-top">{char === ' ' ? '\u00A0' : char}</span>
          <span className="cat-char-bot" aria-hidden="true">
            {char === ' ' ? '\u00A0' : char}
          </span>
        </span>
      ))}
    </span>
  );
}

function MediaItem({ src, alt, aspect = null, className = '', isReveal = true }) {
  return (
    <div
      className={`project-media-wrapper ${isReveal ? 'reveal-item media-item' : ''} ${className}`}
      style={aspect ? { '--project-media-aspect': aspect } : undefined}
      data-hover=""
    >
      <img
        src={imageUrl(src)}
        alt={alt || ''}
        data-gl="true"
        loading="eager"
        crossOrigin="anonymous"
      />
    </div>
  );
}

export default function ProjectDetail() {
  const { lang = 'en', slug } = useParams();
  const navigate = useNavigate();

  const isTransitioningRef = useRef(
    // Only treat as a live transition if TS was started recently (< 5 s ago).
    // Stale TS.slug from a previous navigation would otherwise make the hero
    // wait forever for a hand-off that never arrives.
    transitionState.active &&
    transitionState.slug === slug &&
    (performance.now() - transitionState.startTime) < 5000
  );
  // Capture isFromWorks ONCE at mount — before any effect runs — so both effects see the same stable value
  const isFromWorksRef = useRef(sessionStorage.getItem('fromWorksToProject') === 'true');
  const arrivedFromNextRef = useRef(transitionState.arrivedFromNext);
  const cachedData = transitionState.cachedProjects.get(slug);
  const isFullCache = Boolean(cachedData && cachedData.gallery && Array.isArray(cachedData.gallery));

  const [project, setProject] = useState(isFullCache ? cachedData : null);
  const [loading, setLoading] = useState(!isFullCache);
  const [isWebGLSupported, setIsWebGLSupported] = useState(true);
  const [isMobile, setIsMobile] = useState(() => window.matchMedia(MOBILE_PROJECT_QUERY).matches);

  useEffect(() => {
    const query = window.matchMedia(MOBILE_PROJECT_QUERY);
    const update = () => setIsMobile(query.matches);
    query.addEventListener('change', update);
    update();
    return () => query.removeEventListener('change', update);
  }, []);

  useSeo({
    title: project?.title ? `${project.title} | Evakee` : 'Project | Evakee',
    description: project?.info || project?.description || `Explore the ${project?.title || 'project'} case study by Evakee.`,
    path: `/${lang}/projects/${slug}`,
  });
  const [bgVisible, setBgVisible] = useState(() => {
    // If not arriving via a shared-element transition from home/works, show background immediately
    return !isTransitioningRef.current || transitionState.landed;
  });
  const isNavigatingRef = useRef(false);

  useEffect(() => {
    if (bgVisible) return;
    const onLanded = () => {
      setBgVisible(true);
    };
    if (transitionState.landed) {
      setBgVisible(true);
    } else {
      window.addEventListener('project-transition-landed', onLanded, { once: true });
    }
    return () => {
      window.removeEventListener('project-transition-landed', onLanded);
    };
  }, [bgVisible]);

  // Live gallery bend debug tuner state (always top-level)
  const isDebug = typeof window !== 'undefined' && new URLSearchParams(window.location.search).get('debug') === '1';
  const [debugConfig, setDebugConfig] = useState(GALLERY_BEND);

  const handleDebugChange = (key, val) => {
    const updated = { ...debugConfig, [key]: parseFloat(val) };
    setDebugConfig(updated);
    window.__galleryBendConfig = updated;
  };

  const pageRef = useRef(null);
  const trioRef = useRef(null);
  const nextProjectRef = useRef(null);
  const canvasRef = useRef(null);
  const heroMeshRef = useRef(null);
  const heroUniformsRef = useRef(null);

  // ── Mount-time cleanup ────────────────────────────────────────────────────────
  // 1. Reset pageRef opacity and container opacity — exit animations fade them to 0.
  //    Force opacity back to 1 immediately so new project is never blank.
  // 2. Force-remove gallery-locked (Works adds position:fixed to body/html which
  //    breaks Lenis scroll).
  // 3. Call lenis.resize() so Lenis recalculates scroll dimensions immediately.
  useEffect(() => {
    // Reset any GSAP opacity applied to this page by a previous page's exit animation
    if (pageRef.current) {
      gsap.set(pageRef.current, { opacity: 1, clearProps: 'opacity' });
    }
    if (window.__pageContainer) {
      gsap.set(window.__pageContainer, { opacity: 1, clearProps: 'opacity,transform' });
      window.__pageContainer.style.pointerEvents = 'auto';
    }
    // Ensure gallery-locked is gone
    document.documentElement.classList.remove('gallery-locked');
    document.body.classList.remove('gallery-locked');
    // Let Lenis recalculate dimensions now that position:fixed is gone
    if (window.__lenis) {
      window.__lenis.resize();
      window.__lenis.start();
    }
  }, []);

  // Fetch project data
  useEffect(() => {
    let active = true;
    // Only set loading to true if we don't have this project cached
    const existingCache = transitionState.cachedProjects.get(slug);
    if (!existingCache || existingCache.slug !== slug || !existingCache.gallery) {
      if (!project || project.slug !== slug) {
        setLoading(true);
      }
    }
    fetch(`${API_BASE}/projects/${slug}?lang=${lang}`)
      .then((res) => {
        if (!res.ok) throw new Error('Not found');
        return res.json();
      })
      .then((data) => {
        if (!active) return;
        setProject(data);
        transitionState.cachedProjects.set(slug, data);
        setLoading(false);
      })
      .catch((err) => {
        console.error(err);
        if (active) setLoading(false);
      });
    return () => { active = false; };
  }, [lang, slug]);

  // Register the mobile DOM image for shared-element transitions before starting desktop WebGL.
  useEffect(() => {
    if (!project || loading || !isMobile || !pageRef.current) return;

    const heroImage = pageRef.current.querySelector('.project-hero__center img');
    const getHeroRect = (action) => action === 'hand-off' ? null : heroImage?.getBoundingClientRect();
    registerProjectHero(slug, getHeroRect);

    return () => {
      if (transitionState.heroCb === getHeroRect) transitionState.heroCb = null;
    };
  }, [project?.slug, slug, loading, isMobile]);

  // Main WebGL Canvas Render Pipeline
  useEffect(() => {
    if (!project || loading || isMobile || !canvasRef.current) return;

    const prefersReducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    if (prefersReducedMotion) {
      // console.log('[ProjectDetail] prefers-reduced-motion active, using native images');
      setIsWebGLSupported(false);
      return;
    }

    const canvas = canvasRef.current;
    let renderer;
    try {
      renderer = new THREE.WebGLRenderer({
        canvas,
        alpha: true,
        antialias: false,
        powerPreference: 'high-performance',
      });
    } catch (e) {
      console.warn('[ProjectDetail] WebGL unsupported, falling back to <img>');
      setIsWebGLSupported(false);
      return;
    }

    renderer.setPixelRatio(window.devicePixelRatio || 1);
    renderer.setSize(window.innerWidth, window.innerHeight, false);

    const scene = new THREE.Scene();
    // Pixel-coordinate 2D camera (left 0, right W, top 0, bottom H)
    const camera = new THREE.OrthographicCamera(
      0,
      window.innerWidth,
      0,
      window.innerHeight,
      -1000,
      1000
    );
    camera.position.z = 100;

    const textureLoader = new THREE.TextureLoader();
    textureLoader.crossOrigin = 'anonymous';

    // Shared plane geometry with subdivisions for smooth directional parabolic bend
    const planeGeo = new THREE.PlaneGeometry(1, 1, GALLERY_BEND.SEGMENTS_X, GALLERY_BEND.SEGMENTS_Y);

    const textureCache = sharedTextureCache;
    const planeEntries = [];
    const triggers = [];
    let isCancelled = false;

    // Query all DOM images marked with data-gl
    const imgElements = Array.from(pageRef.current.querySelectorAll('img[data-gl]'));
    const isTrans = isTransitioningRef.current;

    function buildPlaneForImg(img, isHeroPlane) {
      let tex = textureCache.get(img.src) || (isHeroPlane && transitionState.coverTex ? transitionState.coverTex : null);
      if (!tex) {
        tex = new THREE.Texture();
        tex.colorSpace = THREE.SRGBColorSpace;
        tex.minFilter = THREE.LinearMipmapLinearFilter;
        tex.magFilter = THREE.LinearFilter;
        tex.generateMipmaps = true;
        textureCache.set(img.src, tex);

        loadDecodedImage(img.src).then((imgSource) => {
          if (isCancelled || !imgSource) return;
          tex.image = imgSource;
          tex.anisotropy = Math.min(renderer.capabilities.getMaxAnisotropy(), 16);
          tex.needsUpdate = true;
          updateBounds();
          ScrollTrigger.refresh();
        });
      } else if (!tex.image) {
        loadDecodedImage(img.src).then((imgSource) => {
          if (isCancelled || !imgSource) return;
          tex.image = imgSource;
          tex.anisotropy = Math.min(renderer.capabilities.getMaxAnisotropy(), 16);
          tex.needsUpdate = true;
          updateBounds();
          ScrollTrigger.refresh();
        });
      }

      // If transitioning: hero plane starts HIDDEN (overlay covers it), shown only on hand-off
      // If direct load: hero starts visible immediately
      const initialReveal = isTrans ? 0.0 : 0.0;
      const initialScale = ANIMATIONS.project.scaleTo;

      const isK95 = BEND_MODEL === 'k95';

      const uniforms = {
        uTex: { value: tex },
        uBend: { value: 0 },
        uBendMode: { value: isK95 ? 1.0 : 0.0 },
        uScrollDir: { value: 1.0 },
        uPlaneWidth: { value: 1.0 },
        uPlaneSize: { value: new THREE.Vector2(1, 1) },
        uReveal: { value: initialReveal },
        uScale: { value: initialScale },
        uPlaneAspect: { value: 1.0 },
        uTexAspect: { value: (tex?.image?.width && tex?.image?.height) ? tex.image.width / tex.image.height : 1.0 },
        uViewport: { value: new THREE.Vector2(window.innerWidth, window.innerHeight) },
      };

      const mat = new THREE.ShaderMaterial({
        vertexShader,
        fragmentShader,
        uniforms,
        transparent: true,
        toneMapped: false,
        side: THREE.DoubleSide,
      });

      const mesh = new THREE.Mesh(planeGeo, mat);
      if (isHeroPlane && isTrans) {
        mesh.visible = false; // Hidden until overlay hand-off fires
        heroMeshRef.current = mesh;
        heroUniformsRef.current = uniforms;
      } else if (isHeroPlane && !isTrans) {
        mesh.visible = true;
        heroMeshRef.current = mesh;
        heroUniformsRef.current = uniforms;
      }
      scene.add(mesh);

      const entry = {
        img,
        mesh,
        mat,
        uniforms,
        isRevealed: isHeroPlane && isTrans,
        isHero: isHeroPlane,
      };
      planeEntries.push(entry);

      // Bind ScrollTrigger for non-hero items
      if (!isHeroPlane) {
        const vh = window.innerHeight;
        const rect = img.getBoundingClientRect();
        const inFirstScreen = rect.top < vh && rect.bottom > 0;
        if (inFirstScreen) {
          entry.isRevealed = true;
          gsap.to(entry.uniforms.uReveal, { value: 1.0, duration: ANIMATIONS.project.revealDuration, delay: 0.1, ease: ANIMATIONS.project.revealEase });
          gsap.to(entry.uniforms.uScale, { value: ANIMATIONS.project.scaleTo, duration: ANIMATIONS.project.scaleDuration, delay: 0.1, ease: ANIMATIONS.project.scaleEase });
        } else {
          const st = ScrollTrigger.create({
            trigger: img,
            start: ANIMATIONS.project.revealTriggerStart,
            once: true,
            onEnter: () => {
              entry.isRevealed = true;
              gsap.to(entry.uniforms.uReveal, { value: 1.0, duration: ANIMATIONS.project.revealDuration, ease: ANIMATIONS.project.revealEase });
              gsap.to(entry.uniforms.uScale, { value: ANIMATIONS.project.scaleTo, duration: ANIMATIONS.project.scaleDuration, ease: ANIMATIONS.project.scaleEase });
            },
          });
          triggers.push(st);
          // If trigger created while already partially or fully in view (e.g. after refresh/render)
          if (st.progress > 0) {
            entry.isRevealed = true;
            entry.uniforms.uReveal.value = 1.0;
            entry.uniforms.uScale.value = ANIMATIONS.project.scaleTo;
          }
        }
      }

      updateBounds();
    }

    // Always create hero plane first
    if (imgElements[0]) {
      buildPlaneForImg(imgElements[0], true);
    }

    registerProjectHero(slug, (action) => {
      if (action === 'hand-off') {
        // Landing hand-off: show hero plane in same frame
        if (heroMeshRef.current) {
          heroMeshRef.current.userData.handedOff = true;
          heroMeshRef.current.visible = true;
        }
        if (heroUniformsRef.current) {
          heroUniformsRef.current.uReveal.value = 1.0;
          heroUniformsRef.current.uScale.value = ANIMATIONS.project.scaleTo;
        }
        // Trigger title and year entrance
        window.dispatchEvent(new CustomEvent('project-transition-landed'));

        // Build gallery planes immediately without deferral so they load right away
        imgElements.slice(1).forEach((img) => buildPlaneForImg(img, false));
        return null;
      }
      return imgElements[0]?.getBoundingClientRect();
    });

    // If not transitioning (direct URL load or navigation), build all gallery planes immediately
    if (!isTrans) {
      imgElements.slice(1).forEach((img) => buildPlaneForImg(img, false));
    }

    // Update mesh transform from DOM bounding client rect
    function updateBounds() {
      const w = window.innerWidth;
      const h = window.innerHeight;
      camera.right = w;
      camera.bottom = h;
      camera.updateProjectionMatrix();
      renderer.setSize(w, h, false);

      planeEntries.forEach(({ img, mesh, uniforms }) => {
        uniforms.uViewport.value.set(w, h);
        const rect = img.getBoundingClientRect();
        // Plane center in pixel space
        mesh.position.set(rect.left + rect.width * 0.5, rect.top + rect.height * 0.5, 0);
        mesh.scale.set(rect.width, rect.height, 1);
        uniforms.uPlaneAspect.value = rect.width / Math.max(rect.height, 1);
        uniforms.uPlaneSize.value.set(rect.width, rect.height);
        const texImg = uniforms.uTex.value?.image;
        if (texImg?.width && texImg?.height) {
          uniforms.uTexAspect.value = texImg.width / texImg.height;
        }
      });
    }

    updateBounds();

    // Recompute bounds after two animation frames and after transition landing
    requestAnimationFrame(() => {
      requestAnimationFrame(() => {
        if (!isCancelled) updateBounds();
      });
    });

    const onTransitionEnd = () => {
      if (!isCancelled) updateBounds();
    };
    window.addEventListener('project-transition-landed', onTransitionEnd);

    // 1-second diagnostic log comparing projected uniforms and camera
    if (import.meta.env.DEV) {
      setTimeout(() => {
        if (isCancelled) return;
        const info = {
          route: window.location.pathname + window.location.search,
          canvasSize: `${canvas.clientWidth}x${canvas.clientHeight}`,
          rendererSize: `${renderer.domElement.width}x${renderer.domElement.height}`,
          pixelRatio: renderer.getPixelRatio(),
          camera: { left: camera.left, right: camera.right, top: camera.top, bottom: camera.bottom },
          planes: planeEntries.slice(0, 3).map((p, idx) => ({
            idx,
            uViewport: p.uniforms.uViewport.value ? `${p.uniforms.uViewport.value.x}x${p.uniforms.uViewport.value.y}` : null,
            uBend: p.uniforms.uBend.value,
            pos: `${Math.round(p.mesh.position.x)},${Math.round(p.mesh.position.y)}`,
            scale: `${Math.round(p.mesh.scale.x)}x${Math.round(p.mesh.scale.y)}`,
            domRect: (() => {
              const r = p.img.getBoundingClientRect();
              return `${Math.round(r.left)},${Math.round(r.top)},${Math.round(r.width)}x${Math.round(r.height)}`;
            })(),
          })),
        };
        // console.log('[ProjectDetail 1s log]', JSON.stringify(info, null, 2));
      }, 1000);
    }

    // ScrollTrigger reveal animations for each gallery plane (for direct load)
    const pAnim = ANIMATIONS.project;

    // For non-transition paths: reveal the hero plane.
    // Non-hero images are already handled per-image inside buildPlaneForImg above.
    if (!isTrans && !arrivedFromNextRef.current) {
      const heroEntry = planeEntries.find((e) => e.isHero);
      // When coming from Works, Effect 2 (typography) exclusively controls hero reveal timing.
      if (heroEntry && !isFromWorksRef.current) {
        heroEntry.isRevealed = true;
        gsap.to(heroEntry.uniforms.uReveal, {
          value: 1.0,
          duration: pAnim.revealDuration,
          delay: 0.3,
          ease: pAnim.revealEase,
        });
        gsap.to(heroEntry.uniforms.uScale, {
          value: pAnim.scaleTo,
          duration: pAnim.scaleDuration,
          delay: 0.3,
          ease: pAnim.scaleEase,
        });
      }
    }

    // Directional velocity smoothing & live debug parameters
    let prevY = window.scrollY;
    let v = 0;
    let lastLogTime = 0;

    const tick = (time, dtMs) => {
      if (isCancelled) return;
      const y = window.scrollY;
      const px = (y - prevY) * (16.667 / Math.max(dtMs, 1)); // px per frame
      prevY = y;
      const target = Math.max(-1, Math.min(1, px / 40));
      v += (target - v) * 0.1;

      // Check debug overrides from debug panel if active or DEV ?bend= query parameter
      const cfg = window.__galleryBendConfig || GALLERY_BEND;
      const bendParam = import.meta.env.DEV && typeof window !== 'undefined'
        ? new URLSearchParams(window.location.search).get('bend')
        : null;
      const devOverrideBend = bendParam !== null ? parseFloat(bendParam) : null;
      const uBend = devOverrideBend !== null
        ? devOverrideBend
        : (cfg.BEND_X || 0.05) * Math.abs(v);

      if (import.meta.env.DEV && (Math.abs(v) > 0.05 || devOverrideBend !== null)) {
        const nowMs = performance.now();
        if (nowMs - lastLogTime >= 1000) {
          lastLogTime = nowMs;
          // console.log('[bend]', v, uBend, planeEntries.length, window.scrollY);
        }
      }

      const viewW = window.innerWidth;
      const viewH = window.innerHeight;

      // Update positions & cull offscreen planes
      const isK95Model = BEND_MODEL === 'k95';
      const scrollDir = v >= 0 ? 1.0 : -1.0;

      planeEntries.forEach(({ img, mesh, uniforms, isHero }) => {
        uniforms.uViewport.value.set(viewW, viewH);
        uniforms.uBendMode.value = isK95Model ? 1.0 : 0.0;
        uniforms.uScrollDir.value = scrollDir;
        const rect = img.getBoundingClientRect();
        uniforms.uPlaneWidth.value = rect.width;
        // Culling: check if outside viewport bounds with padding
        if (rect.bottom < -200 || rect.top > viewH + 200) {
          mesh.visible = false;
          uniforms.uBend.value = 0; // Offscreen planes get bend 0
          return;
        }

        // Do not force visible if it's the hero plane still waiting for handoff
        if (!isHero || !isTransitioningRef.current || heroMeshRef.current?.userData?.handedOff) {
          mesh.visible = true;
        }
        mesh.position.set(rect.left + rect.width * 0.5, rect.top + rect.height * 0.5, 0);
        mesh.scale.set(rect.width, rect.height, 1);
        uniforms.uPlaneSize.value.set(rect.width, rect.height);
        uniforms.uPlaneAspect.value = rect.width / Math.max(rect.height, 1);

        // HERO / COVER IMAGE NEVER BENDS: uBend = 0
        if (isHero) {
          uniforms.uBend.value = 0;
          return;
        }

        // For K95 model, uBend accepts normalized speed |v| ∈ [0, 1] (or override)
        // For legacy model, uBend accepts (cfg.BEND_X || 0.05) * |v|
        if (devOverrideBend !== null) {
          uniforms.uBend.value = devOverrideBend;
        } else if (isK95Model) {
          uniforms.uBend.value = Math.abs(v);
        } else {
          uniforms.uBend.value = uBend;
        }
      });

      // Expose debug state
      window.__webglDebugState = {
        velocity: v,
        uBend,
        bendConfig: cfg,
        planes: planeEntries.slice(0, 3).map((p, idx) => ({
          idx,
          uBend: p.uniforms.uBend.value,
          visible: p.mesh.visible,
          posY: Math.round(p.mesh.position.y),
        })),
      };

      renderer.render(scene, camera);
    };

    gsap.ticker.add(tick);

    const onResize = () => {
      updateBounds();
      ScrollTrigger.refresh();
    };

    window.addEventListener('resize', onResize);

    return () => {
      isCancelled = true;
      gsap.ticker.remove(tick);
      window.removeEventListener('resize', onResize);
      window.removeEventListener('project-transition-landed', onTransitionEnd);
      triggers.forEach((t) => t.kill());

      planeEntries.forEach(({ mat, mesh }) => {
        mesh.geometry?.dispose();
        mat?.dispose();
      });
      renderer.dispose();
      if (!canvas.isConnected) renderer.forceContextLoss();
    };
  }, [project?.slug, loading, isMobile]);

  // Entrance typography and desktop parallax
  useEffect(() => {
    if (!project || loading || !pageRef.current) return;

    const pAnim = ANIMATIONS.project;
    const cfg = PROJECT_OPEN || ANIMATIONS.transition;
    const isTrans = isTransitioningRef.current;

    const ctx = gsap.context(() => {
      const titles = pageRef.current.querySelectorAll('.hero__title');
      const yearEl = pageRef.current.querySelector('.hero__year');

      const isFromWorks = isFromWorksRef.current;

      if (isFromWorks) {
        isFromWorksRef.current = false;
        sessionStorage.removeItem('fromWorksToProject');

        // SPEC G: ALL WORKS -> PROJECT OPEN
        // 4. Hold an empty blue beat of 0.25s.
        // 5. Title and year appear BEFORE the image. The title slides up from a line mask (yPercent 110->0).
        //    The year fades in and rises (y 16->0). 0.8s, expo.out, stagger 0.1.
        // 6. Hero image: starts 0.3s after the title begins. Reveal as centered portrait block via
        //    clip-path inset(100% 0 0 0)->inset(0), image scale 1.15->1, 1.1s, power3.out.

        const wordSpansList = [];
        if (titles.length) {
          titles.forEach((titleEl) => {
            const rawText = titleEl.innerText;
            const words = rawText.split(/\s+/).filter(Boolean);
            titleEl.innerHTML = '';
            const spans = words.map((w) => {
              const wrap = document.createElement('span');
              wrap.style.display = 'inline-block';
              wrap.style.overflow = 'hidden';
              wrap.style.verticalAlign = 'baseline';
              const span = document.createElement('span');
              span.style.display = 'inline-block';
              span.innerText = `${w}\u00A0`;
              wrap.appendChild(span);
              titleEl.appendChild(wrap);
              return span;
            });
            wordSpansList.push(...spans);
          });
        }

        gsap.set(wordSpansList, { yPercent: 110, opacity: 0 });
        if (yearEl) gsap.set(yearEl, { y: WORKS_TO_PROJECT.yearY, opacity: 0 });

        // Step 5: Title & Year entrance starting after emptyBlueBeat (0.25s)
        const titleStartTime = WORKS_TO_PROJECT.emptyBlueBeat;
        gsap.to(wordSpansList, {
          yPercent: 0,
          opacity: 1,
          duration: WORKS_TO_PROJECT.titleDuration,
          stagger: WORKS_TO_PROJECT.titleStagger,
          delay: titleStartTime,
          ease: WORKS_TO_PROJECT.titleEase,
        });

        if (yearEl) {
          gsap.to(yearEl, {
            y: 0,
            opacity: 1,
            duration: WORKS_TO_PROJECT.titleDuration,
            delay: titleStartTime + 0.1,
            ease: WORKS_TO_PROJECT.titleEase,
          });
        }

        // Step 6: Hero image starts 0.3s after title begins
        const heroStartTime = titleStartTime + WORKS_TO_PROJECT.heroDelayAfterTitle;
        if (heroUniformsRef.current) {
          heroUniformsRef.current.uReveal.value = 0.0;
          heroUniformsRef.current.uScale.value = WORKS_TO_PROJECT.heroScaleFrom;
          gsap.to(heroUniformsRef.current.uReveal, {
            value: 1.0,
            duration: WORKS_TO_PROJECT.heroDuration,
            delay: heroStartTime,
            ease: WORKS_TO_PROJECT.heroEase,
          });
          gsap.to(heroUniformsRef.current.uScale, {
            value: 1.0,
            duration: WORKS_TO_PROJECT.heroDuration,
            delay: heroStartTime,
            ease: WORKS_TO_PROJECT.heroEase,
          });
        }
      } else if (arrivedFromNextRef.current) {
        // Shared-element handoff from Next Project:
        // Title and year: 0.35s after landing, opacity 0→1 with short line-mask rise, 0.7s, expo.out.
        const wordSpansList = [];
        if (titles.length) {
          titles.forEach((titleEl) => {
            const rawText = titleEl.innerText;
            const words = rawText.split(/\s+/).filter(Boolean);
            titleEl.innerHTML = '';
            const spans = words.map((w) => {
              const wrap = document.createElement('span');
              wrap.style.display = 'inline-block';
              wrap.style.overflow = 'hidden';
              wrap.style.verticalAlign = 'baseline';
              const span = document.createElement('span');
              span.style.display = 'inline-block';
              span.innerText = `${w}\u00A0`;
              wrap.appendChild(span);
              titleEl.appendChild(wrap);
              return span;
            });
            wordSpansList.push(...spans);
          });
        }

        gsap.set(wordSpansList, { yPercent: 110, opacity: 0 });
        if (yearEl) gsap.set(yearEl, { y: 16, opacity: 0 });

        const handleLanded = () => {
          gsap.to(wordSpansList, {
            yPercent: 0,
            opacity: 1,
            duration: NEXT_PROJECT.titleDuration,
            stagger: 0.05,
            delay: NEXT_PROJECT.titleDelay,
            ease: NEXT_PROJECT.titleEase,
          });
          if (yearEl) {
            gsap.to(yearEl, {
              y: 0,
              opacity: 1,
              duration: NEXT_PROJECT.titleDuration,
              delay: NEXT_PROJECT.titleDelay + 0.05,
              ease: NEXT_PROJECT.titleEase,
            });
          }
        };

        if (transitionState.landed) {
          handleLanded();
        } else {
          window.addEventListener('project-transition-landed', handleLanded, { once: true });
        }
      } else if (isTrans) {
        // Step 7: Title and year hidden until flight ends, then start 0.5s after landing:
        // opacity 0 to 1 and scaleY 0.15 to 1 (transform-origin center) over 0.4s expo.out, no vertical travel.
        if (titles.length) {
          titles.forEach((titleEl) => {
            gsap.set(titleEl, { opacity: 0, scaleY: 0.15, transformOrigin: 'center center' });
          });
        }
        if (yearEl) {
          gsap.set(yearEl, { opacity: 0, scaleY: 0.15, transformOrigin: 'center center' });
        }

        const handleLanded = () => {
          gsap.to([titles, yearEl], {
            opacity: 1,
            scaleY: 1,
            duration: cfg.titleDuration,
            delay: cfg.titleDelay,
            ease: cfg.titleEase,
          });
        };

        if (transitionState.landed) {
          handleLanded();
        } else {
          window.addEventListener('project-transition-landed', handleLanded, { once: true });
        }
      } else {
        // Normal reveal for direct URL loads
        if (titles.length) {
          titles.forEach((titleEl) => {
            const rawText = titleEl.innerText;
            const words = rawText.split(/\s+/).filter(Boolean);
            titleEl.innerHTML = '';
            const wordSpans = words.map((w) => {
              const wrap = document.createElement('span');
              wrap.className = 'gsap-word-reveal-wrap';
              wrap.style.display = 'inline-block';
              wrap.style.overflow = 'hidden';
              wrap.style.verticalAlign = 'baseline';
              const span = document.createElement('span');
              span.className = 'gsap-word-reveal';
              span.style.display = 'inline-block';
              span.innerText = `${w}\u00A0`;
              wrap.appendChild(span);
              titleEl.appendChild(wrap);
              return span;
            });

            gsap.set(wordSpans, { yPercent: 115, opacity: 0 });
            gsap.to(wordSpans, {
              yPercent: 0,
              opacity: 1,
              duration: pAnim.titleDuration,
              delay: pAnim.titleDelay,
              stagger: pAnim.titleLineStagger,
              ease: pAnim.titleEase,
              scrollTrigger: {
                trigger: titleEl,
                start: pAnim.titleStart,
                once: true,
              },
            });
          });
        }

        if (yearEl) {
          gsap.fromTo(
            yearEl,
            { y: pAnim.metaY, opacity: 0 },
            {
              y: 0,
              opacity: 1,
              duration: pAnim.metaDuration,
              delay: pAnim.metaDelay,
              ease: pAnim.metaEase,
              scrollTrigger: {
                trigger: yearEl,
                start: pAnim.metaStart,
                once: true,
              },
            }
          );
        }
      }

      // 3. Reveal Blocks for Meta Items
      const metaEls = pageRef.current.querySelectorAll(
        '.info__label, .info__categories, .info__roles'
      );
      if (metaEls.length) {
        gsap.fromTo(
          metaEls,
          { y: pAnim.metaY, opacity: 0, clipPath: 'inset(0 0 100% 0)' },
          {
            y: 0,
            opacity: 1,
            clipPath: 'inset(0 0 0% 0)',
            duration: pAnim.metaDuration,
            stagger: 0.08,
            ease: pAnim.metaEase,
            scrollTrigger: {
              trigger: metaEls[0],
              start: 'top 92%',
              once: true,
            },
          }
        );
      }

      // 4. Reveal for (INFO) Description
      const infoEl = pageRef.current.querySelector('.project-info__desc');
      if (infoEl) {
        gsap.fromTo(
          infoEl,
          { y: pAnim.infoY, opacity: 0, clipPath: pAnim.infoClipFrom },
          {
            y: 0,
            opacity: 1,
            clipPath: pAnim.infoClipTo,
            duration: pAnim.infoDuration,
            ease: pAnim.infoEase,
            scrollTrigger: {
              trigger: infoEl,
              start: pAnim.infoStart,
              once: true,
            },
          }
        );
      }

      // 5. Trio parallax
      const trioItems = trioRef.current
        ? Array.from(trioRef.current.querySelectorAll('.gallery-item'))
        : [];
      if (trioItems.length >= 2) {
        gsap.fromTo(
          trioItems,
          { y: (idx) => pAnim.parallaxY[idx] ?? 0 },
          {
            y: 0,
            ease: 'none',
            scrollTrigger: {
              trigger: trioRef.current,
              start: pAnim.parallaxTriggerStart,
              end: pAnim.parallaxTriggerEnd,
              scrub: true,
              invalidateOnRefresh: true,
            },
          }
        );
      }
    }, pageRef);

    requestAnimationFrame(() => {
      ScrollTrigger.refresh();
    });

    return () => ctx.revert();
  }, [project?.slug, loading]);

  // Next-project transition handler: seamless shared-element handoff
  const handleNextProjectClick = (e, targetSlug) => {
    e.preventDefault();
    if (isNavigatingRef.current) return; // Ignore multiple clicks during transition
    isNavigatingRef.current = true;

    if (!nextProjectRef.current) {
      navigate(`/${lang}/projects/${targetSlug}`);
      return;
    }

    const panel = nextProjectRef.current.querySelector('.next__panel');
    if (!panel) {
      navigate(`/${lang}/projects/${targetSlug}`);
      return;
    }

    const panelRect = panel.getBoundingClientRect();
    const coverUrl = imageUrl(project?.nextProject?.coverImage || '');
    const aspect = panelRect.width / Math.max(panelRect.height, 1);

    // Reset scroll to top before transition starts so coordinates align
    if (window.__lenis) {
      window.__lenis.scrollTo(0, { immediate: true });
    } else {
      window.scrollTo(0, 0);
    }

    startNextProjectTransition({
      slug: targetSlug,
      panelRect,
      coverUrl,
      aspect,
      lang,
      projectData: project?.nextProject ? {
        slug: targetSlug,
        title: project.nextProject.title,
        coverImage: project.nextProject.coverImage,
      } : undefined,
      navigate,
    });
  };

  // Reveal each mobile gallery image from the bottom of its frame as it enters.
  useEffect(() => {
    const page = pageRef.current;
    if (!project || loading || !isMobile || !page) return;

    const media = gsap.matchMedia();
    media.add('(prefers-reduced-motion: no-preference)', () => {
      const animation = ANIMATIONS.project;
      const frames = page.querySelectorAll('.project-gallery .project-media-wrapper');
      frames.forEach((frame) => {
        const image = frame.querySelector('img');
        const reveal = gsap.timeline({
          scrollTrigger: {
            trigger: frame,
            start: animation.clipTriggerStart,
            once: true,
          },
        });

        reveal.fromTo(frame, { clipPath: 'inset(100% 0 0 0)' }, {
          clipPath: 'inset(0% 0 0 0)',
          duration: animation.clipDuration,
          ease: animation.clipEase,
        }, 0);
        reveal.fromTo(image, { scale: animation.clipInnerScaleFrom }, {
          scale: animation.clipInnerScaleTo,
          duration: animation.clipScaleDuration,
          ease: animation.clipEase,
        }, 0);
      });

      // Intrinsic image sizes can shift subsequent triggers after the page mounts.
      let refreshFrame = 0;
      const refresh = () => {
        if (refreshFrame) return;
        refreshFrame = requestAnimationFrame(() => {
          refreshFrame = 0;
          ScrollTrigger.refresh();
        });
      };
      page.addEventListener('load', refresh, true);
      refresh();

      return () => {
        page.removeEventListener('load', refresh, true);
        cancelAnimationFrame(refreshFrame);
      };
    });

    return () => media.revert();
  }, [project, loading, isMobile]);

  // if (loading && !isTransitioningRef.current) {
  //   return (
  //     <div className="project-page" style={{ minHeight: '100vh', display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
  //       <span style={{ fontSize: '14px', letterSpacing: '2px', textTransform: 'uppercase', opacity: 0.5 }}>
  //         Loading Archive...
  //       </span>
  //     </div>
  //   );
  // }

  if (loading && !project) {
    // During data fetch or transition, render clean transparent backdrop — avoid flash before landing
    return (
      <div className="project-page" style={{ minHeight: '100svh', background: bgVisible ? 'var(--color-bg, #222222)' : 'transparent' }}>
        {bgVisible && (
          <ThreeBackgroundGrid
            scrollParallax={0.18}
            scrollSmoothing={0.08}
            fadeIn={isTransitioningRef.current}
            fadeDuration={PROJECT_OPEN_STAGES?.bgFadeDuration ?? 0.6}
            fadeEase={PROJECT_OPEN_STAGES?.bgFadeEase ?? 'power2.out'}
          />
        )}
      </div>
    );
  }

  if (!project) {
    return (
      <div className="project-page" style={{ minHeight: '100svh', display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center', gap: '20px' }}>
        <h1 style={{ fontSize: '24px', fontWeight: 400 }}>Project Not Found</h1>
        <Link to={`/${lang}/works`} style={{ color: 'var(--color-white)', textDecoration: 'underline' }}>
          Back to All Works
        </Link>
      </div>
    );
  }

  const galleryGroups = [];
  let i = 0;
  const items = project.gallery || [];
  while (i < items.length) {
    const cur = items[i];
    if (cur.layout === 'half' && i + 1 < items.length && items[i + 1].layout === 'half') {
      galleryGroups.push({ type: 'duo', items: [cur, items[i + 1]] });
      i += 2;
    } else {
      galleryGroups.push({ type: 'single', items: [cur] });
      i += 1;
    }
  }

  const conceptSections = (Array.isArray(project.concept) ? project.concept : []).filter(
    (sec) => sec && sec.visible !== false
  );

  // Group text sections by order index (e.g. order 0 = before gallery, order 1 = after group 0, etc.)
  const textByOrder = new Map();
  conceptSections.forEach((sec, idx) => {
    const orderKey = typeof sec.order === 'number' ? sec.order : idx;
    if (!textByOrder.has(orderKey)) {
      textByOrder.set(orderKey, []);
    }
    textByOrder.get(orderKey).push(sec);
  });

  function renderTextSection(sec, sIdx) {
    if (!sec || sec.visible === false || (!sec.title && (!sec.paragraphs || sec.paragraphs.length === 0))) return null;
    return (
      <section key={`concept-${sIdx}`} className="project-concept section--text">
        <h2 className="project-concept__title section__subtitle">{sec.title || 'CONCEPT'}</h2>
        <div className="project-concept__body rich-text">
          {(sec.paragraphs || []).map((para, pIdx) => (
            <p key={pIdx} className="project-concept__p">
              {para}
            </p>
          ))}
        </div>
      </section>
    );
  }

  function renderGalleryGroup(group, gIdx) {
    if (group.type === 'duo') {
      return (
        <div
          key={`group-${gIdx}`}
          className="project-gallery__duo section--media-duo"
          ref={gIdx === 0 ? trioRef : null}
        >
          {group.items.map((item, mIdx) => (
            <div key={mIdx} className="project-gallery__item media-item">
              <MediaItem
                src={item.src}
                alt={item.alt}
                aspect={item.aspect || 0.8}
                className="media-item__inner"
              />
            </div>
          ))}
        </div>
      );
    }
    const item = group.items[0];
    return (
      <div key={`group-${gIdx}`} className="project-gallery__single section--media-single">
        <div className="media-item">
          <MediaItem
            src={item.src}
            alt={item.alt}
            aspect={item.aspect || 1.64}
            className="media-item__inner"
          />
        </div>
      </div>
    );
  }

  return (
    <div
      className={`project-page ${!isWebGLSupported ? 'no-webgl' : ''}`}
      ref={pageRef}
      data-lenis-prevent-touch={isMobile ? '' : undefined}
    >
      {isDebug && (
        <div
          style={{
            position: 'fixed',
            bottom: '20px',
            right: '20px',
            background: 'rgba(15, 15, 15, 0.92)',
            border: '1px solid #333',
            borderRadius: '8px',
            padding: '16px',
            zIndex: 99999,
            color: '#fff',
            fontFamily: 'monospace',
            fontSize: '12px',
            display: 'flex',
            flexDirection: 'column',
            gap: '10px',
            width: '280px',
            backdropFilter: 'blur(8px)',
          }}
        >
          <div style={{ fontWeight: 'bold', borderBottom: '1px solid #444', paddingBottom: '4px' }}>
            GALLERY BEND TUNER (?debug=1)
          </div>
          {[
            { key: 'V_MAX', label: 'V_MAX', min: 10, max: 64, step: 2 },
            { key: 'SMOOTHING', label: 'Smoothing', min: 0.02, max: 0.25, step: 0.01 },
            { key: 'BEND_X', label: 'Bend Width', min: 0.0, max: 0.10, step: 0.005 },
          ].map(({ key, label, min, max, step }) => (
            <div key={key} style={{ display: 'flex', flexDirection: 'column', gap: '2px' }}>
              <div style={{ display: 'flex', justifyContent: 'space-between' }}>
                <span>{label}:</span>
                <span style={{ color: '#00ffcc' }}>{debugConfig[key]}</span>
              </div>
              <input
                type="range"
                min={min}
                max={max}
                step={step}
                value={debugConfig[key]}
                onChange={(e) => handleDebugChange(key, e.target.value)}
                style={{ width: '100%', cursor: 'pointer' }}
              />
            </div>
          ))}
        </div>
      )}
      {/* 0. 3D Curved Cylindrical Background Grid */}
      {bgVisible && (
        <ThreeBackgroundGrid
          scrollParallax={0.18}
          scrollSmoothing={0.08}
          fadeIn={isTransitioningRef.current}
          fadeDuration={PROJECT_OPEN_STAGES?.bgFadeDuration ?? 0.6}
          fadeEase={PROJECT_OPEN_STAGES?.bgFadeEase ?? 'power2.out'}
        />
      )}

      {/* 1. Full-screen WebGL Render Canvas */}
      {isWebGLSupported && !isMobile && (
        <canvas ref={canvasRef} data-scene="project" className="project-webgl-canvas" aria-hidden="true" />
      )}

      {/* 2. Hero Row */}
      <section className="project-hero hero__row">
        <div className="project-hero__title-wrap">
          <h1 className="project-hero__title hero__title">{project.title}</h1>
        </div>

        <div className="project-hero__center hero__panel">
          <MediaItem
            src={project.coverImage || project.heroImage}
            alt={project.title}
            aspect={null}
            isReveal={false}
            className="hero__panel-img-wrap"
          />
        </div>

        <div className="project-hero__year hero__year">
          YEAR — {project.year || 2024}
        </div>
      </section>

      {/* 3. Meta & (INFO) Section */}
      <section className="project-info info">
        <div className="project-info__categories info__categories">
          <h3 className="project-info__label info__label">CATEGORIES</h3>
          <div className="project-info__cat-list">
            {(project.category && project.category.length > 0) ? (
              project.category.map((cat, idx) => (
                <Link
                  key={idx}
                  to={`/${lang}/works?category=${encodeURIComponent(cat.toLowerCase())}`}
                  className="project-info__cat-link info__category"
                  data-hover=""
                >
                  <TextRoll text={cat} />
                </Link>
              ))
            ) : (
              <span className="project-info__cat-link info__category" style={{ opacity: 0.5 }}>—</span>
            )}
          </div>
        </div>

        {project.showRoles !== false && project.roles && project.roles.length > 0 && (
          <div className="project-info__roles info__roles">
            <h3 className="project-info__label info__label">ROLE</h3>
            <ul className="project-info__role-list info__roles-list">
              {project.roles.map((role, idx) => (
                <li key={idx} className="project-info__role-item">
                  {role}
                </li>
              ))}
            </ul>
          </div>
        )}

        {project.showInfo !== false && (project.info || project.description) && (
          <div className="project-info__desc info__right">
            <p className="project-info__desc-text description">
              {project.info ? `(INFO) ${project.info}` : `(INFO) ${project.description}`}
            </p>
          </div>
        )}
      </section>

      {/* 4. Top Text Sections (Order 0 or unassigned) */}
      {(textByOrder.get(0) || []).map((sec, sIdx) => renderTextSection(sec, `top-${sIdx}`))}

      {/* 5. Interleaved Gallery & Text Sections */}
      <section className="project-gallery">
        {galleryGroups.map((group, gIdx) => (
          <React.Fragment key={`frag-${gIdx}`}>
            {renderGalleryGroup(group, gIdx)}
            {/* Render any text section placed right after this gallery group */}
            {(textByOrder.get(gIdx + 1) || []).map((sec, sIdx) =>
              renderTextSection(sec, `mid-${gIdx}-${sIdx}`)
            )}
          </React.Fragment>
        ))}

        {/* Any extra text sections whose order number is beyond the gallery length */}
        {Array.from(textByOrder.entries())
          .filter(([orderKey]) => orderKey > galleryGroups.length)
          .flatMap(([, secs]) => secs)
          .map((sec, sIdx) => renderTextSection(sec, `end-${sIdx}`))}
      </section>

      {/* 6. Next Project Section */}
      {project.nextProject && (
        <section className="project-next next-project" ref={nextProjectRef} data-hover="">
          <a
            href={`/${lang}/projects/${project.nextProject.slug}`}
            onClick={(e) => handleNextProjectClick(e, project.nextProject.slug)}
            className="project-next__link"
          >
            <div className="project-next__left next__left">
              <h2 className="project-next__title next__title">{project.nextProject.title}</h2>
            </div>
            <div className="project-next__center next__center">
              <div className="project-next__panel next__panel">
                <img
                  src={imageUrl(project.nextProject.coverImage)}
                  alt={project.nextProject.title || ''}
                  className="next__img"
                  loading="eager"
                />
              </div>
            </div>
            <div className="project-next__right next__right">
              <span className="project-next__label label_info">NEXT PROJECT</span>
            </div>
          </a>
        </section>
      )}
    </div>
  );
}
