import React, { useEffect, useLayoutEffect, useRef } from 'react';
import * as THREE from 'three';
import { renderWhileVisible } from '../three/renderWhileVisible';
import { ScrollTrigger } from 'gsap/ScrollTrigger';
import { useLocation, useParams } from 'react-router-dom';
import { gsap } from 'gsap';
import SiteFooter from '../components/SiteFooter';
import ContactInquiryForm from '../components/ContactInquiryForm';
import { setupBrandEnvironment, createBrandMaterial } from '../three/brandEnv.js';
import { useContentReveal } from '../hooks/useContentReveal';
import { useSeo } from '../hooks/useSeo';

function lerp(a, b, t) {
  return a + (b - a) * t;
}

export default function Contacts() {
  const { lang = 'en' } = useParams();
  const pageContainerRef = useRef(null);
  const canvasRef = useRef(null);
  const heroWrapRef = useRef(null);
  const scrollPillRef = useRef(null);

  useSeo({
    title: 'Contact | Evakee',
    description: 'Start a project, inquire about collaboration, or get in touch with the Evakee team.',
    path: `/${lang}/contacts`,
  });

  const { key } = useLocation();
  useLayoutEffect(() => {
    const restoration = 'auto';
    history.scrollRestoration = 'manual';
    const reset = () => {
      // PageTransition stops Lenis during exit. Its normal scrollTo is ignored.
      window.__lenis?.scrollTo(0, { immediate: true, force: true });
      window.scrollTo(0, 0);
    };
    let frame;
    const enter = () => {
      cancelAnimationFrame(frame);
      reset(); // Before the first visible paint, including plain footer links.
      frame = requestAnimationFrame(() => {
        reset();
        frame = requestAnimationFrame(() => {
          reset();
          window.__lenis?.resize();
          ScrollTrigger.refresh();
        });
      });
    };
    const restore = (event) => { if (event.persisted) enter(); };
    enter();
    window.addEventListener('pageshow', restore);
    return () => {
      cancelAnimationFrame(frame);
      window.removeEventListener('pageshow', restore);
      history.scrollRestoration = restoration;
    };
  }, [key]);

  useContentReveal(pageContainerRef);

  // 1. Kinetic 3D Letter & Procedural Chrome Envelope Scene
  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;

    const scene = new THREE.Scene();
    scene.background = null;

    const camera = new THREE.PerspectiveCamera(50, window.innerWidth / window.innerHeight, 0.1, 100);
    camera.position.set(0, 0, 10);

    let renderer;
    try {
      renderer = new THREE.WebGLRenderer({
        canvas,
        antialias: true,
        alpha: true,
        powerPreference: 'high-performance',
      });
    } catch (e) {
      console.warn('Contacts WebGL fallback:', e);
      try {
        renderer = new THREE.WebGLRenderer({ canvas, antialias: false, alpha: true });
      } catch (err2) {
        return;
      }
    }

    renderer.setClearColor(0, 0);
    renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 1.5));
    renderer.setSize(window.innerWidth, window.innerHeight, false);

    // Shared Brand Environment, Tone Mapping and Lights
    const brandEnv = setupBrandEnvironment(renderer, scene);
    const envTexture = brandEnv.envTexture;

    // --- Procedural Chrome Envelope with Extruded Beveled Bars & Pixel-Staircase X ---
    const letterGroup = new THREE.Group();
    const chromeMat = createBrandMaterial(envTexture, false);

    const geometries = [];

    // Reference base unit W
    const W = 2.0;
    const H = 1.333; // 3:2 envelope aspect
    const barWidth = 0.10 * W; // 0.2
    const depth = 0.10 * W; // 0.2
    const bevelThickness = 0.02 * W; // 0.04
    const bevelSize = 0.014 * W; // 0.028

    function addExtrudedBar(x, y, z, w, h) {
      const shape = new THREE.Shape();
      const hw = w / 2;
      const hh = h / 2;
      shape.moveTo(-hw, -hh);
      shape.lineTo(hw, -hh);
      shape.lineTo(hw, hh);
      shape.lineTo(-hw, hh);
      shape.closePath();

      const geo = new THREE.ExtrudeGeometry(shape, {
        depth,
        bevelEnabled: true,
        bevelThickness,
        bevelSize,
        bevelOffset: 0,
        bevelSegments: 8,
        curveSegments: 16,
      });
      geo.center();
      geo.computeVertexNormals();

      const mesh = new THREE.Mesh(geo, chromeMat);
      mesh.position.set(x, y, z);
      letterGroup.add(mesh);
      geometries.push(geo);
    }

    // Outer Rectangular Frame
    // Top & Bottom bars
    addExtrudedBar(0, (H - barWidth) / 2, 0, W, barWidth);
    addExtrudedBar(0, -(H - barWidth) / 2, 0, W, barWidth);
    // Left & Right bars
    addExtrudedBar(-(W - barWidth) / 2, 0, 0, barWidth, H - 2 * barWidth);
    addExtrudedBar((W - barWidth) / 2, 0, 0, barWidth, H - 2 * barWidth);

    // Inside the frame: an X made of stepped rounded cubes: 5 cubes per arm,
    // cube side = 0.9 * bar width, each step offset diagonally with 30% overlap (so pitch = 70% * cubeSize)
    const cubeSide = 0.9 * barWidth;
    const cubePitch = cubeSide * 0.70; // 30% overlap between adjacent cubes

    function addRoundedCube(x, y, z) {
      const shape = new THREE.Shape();
      const s = cubeSide / 2;
      const r = 0.015 * W; // slight rounded corner for stepped cubes
      shape.moveTo(-s + r, -s);
      shape.lineTo(s - r, -s);
      shape.quadraticCurveTo(s, -s, s, -s + r);
      shape.lineTo(s, s - r);
      shape.quadraticCurveTo(s, s, s - r, s);
      shape.lineTo(-s + r, s);
      shape.quadraticCurveTo(-s, s, -s, s - r);
      shape.lineTo(-s, -s + r);
      shape.quadraticCurveTo(-s, -s, -s + r, -s);

      const geo = new THREE.ExtrudeGeometry(shape, {
        depth: cubeSide,
        bevelEnabled: true,
        bevelThickness,
        bevelSize,
        bevelOffset: 0,
        bevelSegments: 8,
        curveSegments: 16,
      });
      geo.center();
      geo.computeVertexNormals();

      const mesh = new THREE.Mesh(geo, chromeMat);
      mesh.position.set(x, y, z);
      letterGroup.add(mesh);
      geometries.push(geo);
    }

    // 5 cubes per arm of the X: indices -2, -1, 0, 1, 2
    const armSteps = [-2, -1, 0, 1, 2];
    const aspectY = (H - 2 * barWidth) / (W - 2 * barWidth);

    // Diagonal 1: bottom-left to top-right (x increases, y increases)
    armSteps.forEach((step) => {
      addRoundedCube(step * cubePitch, step * cubePitch * aspectY, 0);
    });

    // Diagonal 2: top-left to bottom-right (x increases, y decreases, skip center 0 to avoid duplicate)
    armSteps.forEach((step) => {
      if (step !== 0) {
        addRoundedCube(step * cubePitch, -step * cubePitch * aspectY, 0);
      }
    });

    scene.add(letterGroup);

    // Measure raw unscaled width of envelope geometry
    const unscaledBox = new THREE.Box3().setFromObject(letterGroup);
    const unscaledWidth = Math.max(unscaledBox.max.x - unscaledBox.min.x, 1e-4);

    // Unproject target NDC onto the z=0 plane and scale until projected width matches target
    const targetNDC = new THREE.Vector3();
    const raycaster = new THREE.Raycaster();
    const zPlane = new THREE.Plane(new THREE.Vector3(0, 0, 1), 0);
    const worldPoint = new THREE.Vector3();

    const updateScaleAndPos = () => {
      const w = window.innerWidth;
      const h = window.innerHeight;
      const isPhone = w < 768;

      // Desktop: center x 52.7%, y 53% of viewport height; width 28.5% of viewport width
      // Phone: center x 50%, y 46% (leaves visible room for peek teaser of the form below); width 68% of viewport width
      const targetPercentX = isPhone ? 0.50 : 0.527;
      const targetPercentY = isPhone ? 0.46 : 0.53;
      const targetWidthPercent = isPhone ? 0.68 : 0.285;

      // 1. Unproject target NDC point onto z=0 plane
      targetNDC.x = (targetPercentX * 2) - 1;
      targetNDC.y = -(targetPercentY * 2) + 1;
      targetNDC.z = 0.5;

      raycaster.setFromCamera(targetNDC, camera);
      raycaster.ray.intersectPlane(zPlane, worldPoint);

      letterGroup.position.x = worldPoint.x;
      letterGroup.userData = { baseY: worldPoint.y };

      // 2. Compute required 3D width at z=0 plane to match target screen width
      const vFOV = (camera.fov * Math.PI) / 180;
      const visibleHeightAtZero = 2 * Math.tan(vFOV / 2) * camera.position.z;
      const visibleWidthAtZero = visibleHeightAtZero * (w / Math.max(h, 1));
      const targetWorldWidth = visibleWidthAtZero * targetWidthPercent;

      const scale = targetWorldWidth / unscaledWidth;
      letterGroup.scale.set(scale, scale, scale);
    };

    updateScaleAndPos();

    // Rest rotation: x 0.35, y -0.5, z -0.15
    const REST_X = 0.35;
    const REST_Y = -0.5;
    const REST_Z = -0.15;

    letterGroup.rotation.set(REST_X, REST_Y, REST_Z);

    // Kinetic Spin Loop with scroll speed and slow tilt
    let lastScrollY = window.scrollY;
    let lastTime = performance.now();
    let smoothedSpeed = 0;
    let boost = 0;
    let dir = 1;
    let currentRotY = REST_Y;
    let targetCursorX = 0;
    let targetCursorY = 0;
    let cursorRotX = 0;
    let cursorRotY = 0;

    const handleMouseMove = (e) => {
      const nx = (e.clientX / Math.max(window.innerWidth, 1)) * 2 - 1;
      const ny = (e.clientY / Math.max(window.innerHeight, 1)) * 2 - 1;
      targetCursorY = nx * 0.45;
      targetCursorX = ny * 0.28;
    };
    window.addEventListener('mousemove', handleMouseMove, { passive: true });

    const animate = (now) => {

      const dt = Math.min((now - lastTime) / 1000, 0.05);
      lastTime = now;

      const currentScrollY = window.scrollY;
      const scrollDiff = currentScrollY - lastScrollY;
      lastScrollY = currentScrollY;

      const rawSpeed = Math.abs(scrollDiff) / Math.max(dt, 1e-4);
      smoothedSpeed = lerp(smoothedSpeed, rawSpeed, 0.35);

      const speedNorm = Math.min(smoothedSpeed / 320, 1);
      const boostTarget = Math.pow(speedNorm, 0.75) * 0.72;
      boost = lerp(boost, boostTarget, 0.28);

      const dirSign = Math.sign(scrollDiff);
      dir = lerp(dir, dirSign === 0 ? dir : dirSign, 0.3);

      const angularSpeed = (0.08 + boost) * dir;
      currentRotY += angularSpeed * dt * 3.5;

      // Slow tilt oscillation around rest rotations
      const slowTiltX = REST_X + Math.sin(now * 0.001) * 0.06;
      const slowTiltZ = REST_Z + Math.cos(now * 0.0008) * 0.04;

      cursorRotX += (targetCursorX - cursorRotX) * 0.06;
      cursorRotY += (targetCursorY - cursorRotY) * 0.06;

      letterGroup.rotation.x = slowTiltX + cursorRotX;
      letterGroup.rotation.y = currentRotY + cursorRotY;
      letterGroup.rotation.z = slowTiltZ;

      // Subtle vertical float
      const baseY = letterGroup.userData?.baseY || 0;
      letterGroup.position.y = baseY + Math.sin(now * 0.0015) * 0.10;

      renderer.render(scene, camera);
    };

    const stopRendering = renderWhileVisible(canvas, animate);

    const handleResize = () => {
      const w = window.innerWidth;
      const h = window.innerHeight;
      camera.aspect = w / Math.max(h, 1);
      camera.updateProjectionMatrix();
      renderer.setSize(w, h, false);
      updateScaleAndPos();
    };

    window.addEventListener('resize', handleResize);

    return () => {
      stopRendering();
      window.removeEventListener('resize', handleResize);
      window.removeEventListener('mousemove', handleMouseMove);
      brandEnv.dispose();
      geometries.forEach((g) => g.dispose());
      chromeMat.dispose();
      renderer.dispose();
      // StrictMode can reuse this React-owned canvas during effect replay.
      if (!canvas.isConnected) renderer.forceContextLoss();
    };
  }, []);

  // 2. Cursor Follow for Hero "SCROLL" Pill using gsap.quickTo (direct ref, 0 React setState)
  useEffect(() => {
    const pill = scrollPillRef.current;
    if (!pill) return;

    const xTo = gsap.quickTo(pill, 'x', { duration: 0.25, ease: 'power2.out' });
    const yTo = gsap.quickTo(pill, 'y', { duration: 0.25, ease: 'power2.out' });

    const handleMouseMove = (e) => {
      if (!heroWrapRef.current) return;
      const rect = heroWrapRef.current.getBoundingClientRect();
      if (
        e.clientX >= rect.left &&
        e.clientX <= rect.right &&
        e.clientY >= rect.top &&
        e.clientY <= rect.bottom
      ) {
        pill.classList.add('is-visible');
        xTo(e.clientX + 30);
        yTo(e.clientY);
      } else {
        pill.classList.remove('is-visible');
      }
    };

    window.addEventListener('mousemove', handleMouseMove, { passive: true });
    return () => {
      window.removeEventListener('mousemove', handleMouseMove);
      xTo.tween.kill();
      yTo.tween.kill();
    };
  }, []);

  const heroTitle = lang === 'it' ? 'CONTATTI' : 'CONTACT';

  return (
    <div ref={pageContainerRef} className="contacts">
      {/* Three.js full-screen kinetic background */}
      <canvas ref={canvasRef} className="contacts-canvas" aria-hidden="true" />

      {/* Floating Cursor SCROLL Pill */}
      <div
        ref={scrollPillRef}
        className="contacts-hero__scroll-label"
      >
        SCROLL
      </div>

      {/* Hero Section */}
      <section className="contacts-hero" ref={heroWrapRef}>
        <div className="contacts-hero__title-wrap">
          <div className="contacts-hero__h1-wrap">
            <h1 className={`contacts-hero__line${lang === 'en' ? ' en' : ''} reveal-title`}>{heroTitle}</h1>
          </div>
        </div>
      </section>

      {/* Inquiry Form */}
      <ContactInquiryForm currentLang={lang} />

      {/* Full Dark Site Footer */}
      <SiteFooter currentLang={lang} variant="dark" />
    </div>
  );
}
