import React, { useEffect, useRef } from 'react';
import * as THREE from 'three';
import { setupBrandEnvironment, createBrandMaterial } from '../three/brandEnv.js';

export default function AboutElement3D() {
  const containerRef = useRef(null);

  useEffect(() => {
    const container = containerRef.current;
    if (!container) return;

    let destroyed = false;
    let animId = null;

    const w = container.clientWidth || window.innerWidth;
    const h = container.clientHeight || window.innerHeight;

    const scene = new THREE.Scene();
    const camera = new THREE.PerspectiveCamera(42, w / Math.max(h, 1), 0.1, 100);
    camera.position.set(0, 0, 10);

    const canvas = document.createElement('canvas');
    canvas.style.width = '100%';
    canvas.style.height = '100%';
    canvas.style.display = 'block';
    container.appendChild(canvas);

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
    renderer.setSize(w, h, false);
    renderer.outputColorSpace = THREE.SRGBColorSpace;
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.toneMappingExposure = 1.05;

    const brandEnv = setupBrandEnvironment(renderer, scene);
    const mat = createBrandMaterial(brandEnv.envTexture);

    // Sculptural interlocking rings / studio emblem
    const group = new THREE.Group();
    const outerGeo = new THREE.TorusGeometry(2.05, 0.34, 32, 96);
    const innerGeo = new THREE.OctahedronGeometry(0.85, 0);
    const outerMesh = new THREE.Mesh(outerGeo, mat);
    const innerMesh = new THREE.Mesh(innerGeo, mat);
    group.add(outerMesh);
    group.add(innerMesh);

    group.position.y = -0.85;
    scene.add(group);

    const updateScale = (vw) => {
      const s = vw < 768 ? 0.58 : 1.0;
      group.scale.setScalar(s);
      group.position.y = vw < 768 ? -0.35 : -0.55;
    };
    updateScale(w);

    let targetRotX = 0;
    let targetRotY = 0;
    const onMouseMove = (e) => {
      const nx = (e.clientX / Math.max(window.innerWidth, 1)) * 2 - 1;
      const ny = (e.clientY / Math.max(window.innerHeight, 1)) * 2 - 1;
      targetRotY = nx * 0.45;
      targetRotX = ny * 0.28;
    };
    window.addEventListener('mousemove', onMouseMove, { passive: true });

    const onResize = () => {
      const nw = container.clientWidth || window.innerWidth;
      const nh = container.clientHeight || window.innerHeight;
      camera.aspect = nw / Math.max(nh, 1);
      camera.updateProjectionMatrix();
      renderer.setSize(nw, nh, false);
      updateScale(nw);
    };
    window.addEventListener('resize', onResize, { passive: true });

    let t = 0;
    const animate = () => {
      if (destroyed) return;
      animId = requestAnimationFrame(animate);
      t += 0.012;
      group.rotation.y += (targetRotY + Math.sin(t) * 0.22 - group.rotation.y) * 0.06;
      group.rotation.x += (targetRotX + Math.cos(t * 0.7) * 0.12 - group.rotation.x) * 0.06;
      outerMesh.rotation.y += 0.007;
      outerMesh.rotation.x += 0.0035;
      innerMesh.rotation.y -= 0.01;
      innerMesh.rotation.x += 0.006;
      renderer.render(scene, camera);
    };
    animId = requestAnimationFrame(animate);

    return () => {
      destroyed = true;
      if (animId) cancelAnimationFrame(animId);
      window.removeEventListener('mousemove', onMouseMove);
      window.removeEventListener('resize', onResize);
      outerGeo.dispose();
      innerGeo.dispose();
      mat.dispose();
      brandEnv.dispose();
      renderer.dispose();
      if (container.contains(canvas)) {
        container.removeChild(canvas);
      }
    };
  }, []);

  return (
    <div
      ref={containerRef}
      style={{
        position: 'absolute',
        inset: 0,
        pointerEvents: 'none',
        zIndex: 2,
      }}
      aria-hidden="true"
    />
  );
}
