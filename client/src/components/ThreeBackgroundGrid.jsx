import React, { useEffect, useRef } from 'react';
import * as THREE from 'three';
import { useLenis } from '../context/LenisContext';

const GRID_RADIUS = 30; // Radius b from original bundle
const FOV = 52;
const CAM_Z = 10;

export default function ThreeBackgroundGrid({
  opacity = null,
  color = null,
  scrollParallax = 0.08,
  scrollSmoothing = 0.08,
  fadeIn = false,
  fadeDuration = 0.6,
  fadeEase = 'power2.out',
}) {
  const canvasRef = useRef(null);
  const lenis = useLenis();

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;

    if (fadeIn) {
      canvas.style.opacity = '0';
      canvas.style.transition = `opacity ${fadeDuration}s ${fadeEase === 'power2.out' ? 'cubic-bezier(0, 0, 0.2, 1)' : 'ease-out'}`;
      requestAnimationFrame(() => {
        requestAnimationFrame(() => {
          if (canvas) canvas.style.opacity = '1';
        });
      });
    } else {
      canvas.style.opacity = '1';
    }

    let destroyed = false;
    let animId = null;

    const scene = new THREE.Scene();
    const camera = new THREE.PerspectiveCamera(
      FOV,
      window.innerWidth / Math.max(window.innerHeight, 1),
      0.1,
      300
    );
    camera.position.set(0, 0, CAM_Z);

    let renderer;
    try {
      renderer = new THREE.WebGLRenderer({
        canvas,
        antialias: true,
        alpha: true,
        powerPreference: 'high-performance',
      });
    } catch {
      return;
    }

    renderer.setClearColor(0x000000, 0);
    renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 1.5));
    renderer.setSize(window.innerWidth, window.innerHeight, false);

    let gridLines = null;
    let gridBuf = null;
    let gridMat = null;

    let period = 2;
    let curY = 0;
    let targetY = 0;
    let lastScroll = null;

    function getHalfPeriod() {
      return Math.max(period * 0.5, 1e-4);
    }

    function wrapPeriod(val) {
      const p = Math.max(period, 2e-4);
      const half = getHalfPeriod();
      let res = ((val % p) + p) % p;
      if (res >= half) res -= p;
      return res;
    }

    function shortestDiff(from, to) {
      const p = Math.max(period, 2e-4);
      const half = getHalfPeriod();
      let diff = to - from;
      while (diff > half) diff -= p;
      while (diff < -half) diff += p;
      return diff;
    }

    function buildGrid() {
      if (gridLines) {
        scene.remove(gridLines);
        gridBuf?.dispose();
        gridLines = null;
      }

      const w = window.innerWidth;
      const h = window.innerHeight;
      const aspect = h / Math.max(w, 1);
      const isPortrait = aspect > 1;
      const halfH = isPortrait ? 180 : 120;

      const ringSegs = 200;
      const wSegments = 80;
      const ringCount = isPortrait ? 90 : 70;
      const verts = [];

      // Vertical line segments around cylinder (creates the hollow 3D tunnel cage)
      for (let p = 0; p < wSegments; p++) {
        const angle = (p / wSegments) * Math.PI * 2;
        const gx = Math.cos(angle) * GRID_RADIUS;
        const gz = Math.sin(angle) * GRID_RADIUS;
        verts.push(gx, -halfH, gz, gx, halfH, gz);
      }

      // Horizontal circular rings at intervals along height
      for (let p = 0; p <= ringCount; p++) {
        const ringY = -halfH + (p / ringCount) * halfH * 2;
        for (let q = 0; q < ringSegs; q++) {
          const a1 = (q / ringSegs) * Math.PI * 2;
          const a2 = ((q + 1) / ringSegs) * Math.PI * 2;
          verts.push(Math.cos(a1) * GRID_RADIUS, ringY, Math.sin(a1) * GRID_RADIUS);
          verts.push(Math.cos(a2) * GRID_RADIUS, ringY, Math.sin(a2) * GRID_RADIUS);
        }
      }

      gridBuf = new THREE.BufferGeometry();
      gridBuf.setAttribute('position', new THREE.Float32BufferAttribute(verts, 3));

      period = (halfH * 2) / Math.max(ringCount, 1);
      curY = wrapPeriod(curY);
      targetY = wrapPeriod(targetY);

      if (!gridMat) {
        const rootStyles = getComputedStyle(document.documentElement);
        const accentCss = rootStyles.getPropertyValue('--accent').trim() || '#BFD16A';
        const cssOpacity = parseFloat(rootStyles.getPropertyValue('--grid-opacity').trim());
        const resolvedColor = color ? new THREE.Color(color) : new THREE.Color(accentCss);
        const resolvedOpacity = opacity ?? (Number.isFinite(cssOpacity) ? cssOpacity : 0.09);
        gridMat = new THREE.ShaderMaterial({
          uniforms: {
            uColor: { value: resolvedColor },
            uOpacity: { value: resolvedOpacity },
          },
          vertexShader: 'void main() { gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }',
          fragmentShader: 'uniform vec3 uColor; uniform float uOpacity; void main() { gl_FragColor = vec4(uColor, uOpacity); }',
          transparent: true,
          depthWrite: false,
        });
      }

      gridLines = new THREE.LineSegments(gridBuf, gridMat);
      gridLines.renderOrder = -10;
      gridLines.position.y = curY;
      scene.add(gridLines);
    }

    buildGrid();

    // Render loop with smooth scroll parallax
    const render = () => {
      if (destroyed) return;
      animId = requestAnimationFrame(render);

      const diff = shortestDiff(curY, targetY);
      if (Math.abs(diff) > 1e-4) {
        curY = wrapPeriod(curY + diff * scrollSmoothing);
      } else {
        curY = targetY;
      }

      if (gridLines) {
        gridLines.position.y = curY;
      }

      renderer.render(scene, camera);
    };

    animId = requestAnimationFrame(render);

    // Scroll listener (connect to Lenis or window scroll)
    const onScroll = (e) => {
      const scroll = typeof e?.scroll === 'number' ? e.scroll : window.scrollY;
      if (lastScroll === null) {
        lastScroll = scroll;
        return;
      }
      const delta = scroll - lastScroll;
      lastScroll = scroll;
      if (delta !== 0) {
        // Delta > 0 (scroll down) => grid moves up / down
        targetY = wrapPeriod(targetY - delta * (scrollParallax * 0.05));
      }
    };

    if (lenis && typeof lenis.on === 'function') {
      lenis.on('scroll', onScroll);
    } else {
      window.addEventListener('scroll', onScroll, { passive: true });
    }

    const onResize = () => {
      const w = window.innerWidth;
      const h = window.innerHeight;
      camera.aspect = w / Math.max(h, 1);
      camera.updateProjectionMatrix();
      renderer.setSize(w, h, false);
      buildGrid();
    };

    window.addEventListener('resize', onResize);

    return () => {
      destroyed = true;
      if (animId) cancelAnimationFrame(animId);
      window.removeEventListener('resize', onResize);
      if (lenis && typeof lenis.off === 'function') {
        lenis.off('scroll', onScroll);
      } else {
        window.removeEventListener('scroll', onScroll);
      }
      gridBuf?.dispose();
      gridMat?.dispose();
      renderer?.dispose();
    };
  }, [lenis, opacity, color, scrollParallax, scrollSmoothing]);

  return (
    <canvas
      ref={canvasRef}
      className="project-curved-grid-canvas"
      aria-hidden="true"
      style={{
        position: 'fixed',
        top: 0,
        left: 0,
        width: '100vw',
        height: '100lvh',
        pointerEvents: 'none',
        zIndex: 0,
      }}
    />
  );
}

