import React, { useEffect, useRef } from 'react';
import { gsap } from 'gsap';
import { ANIMATIONS } from '../config/animations';

export default function Cursor() {
  const cursorRef = useRef(null);

  useEffect(() => {
    // Only run on devices with hover capability
    if (window.matchMedia('(hover: none)').matches) return;

    const cursor = cursorRef.current;
    if (!cursor) return;

    let meshHovering = false;
    let started = false;

    // Use gsap.quickTo for high-performance direct hardware transforms without React setState or rAF loop
    // xPercent/yPercent -50 handles the centering offset (replaces CSS translate(-50%,-50%))
    gsap.set(cursor, { xPercent: -50, yPercent: -50 });
    const xTo = gsap.quickTo(cursor, 'x', { duration: 0.25, ease: 'power2.out' });
    const yTo = gsap.quickTo(cursor, 'y', { duration: 0.25, ease: 'power2.out' });

    const handleMouseMove = (e) => {
      if (!started) {
        gsap.set(cursor, { x: e.clientX, y: e.clientY, opacity: 1 });
        started = true;
      }
      xTo(e.clientX);
      yTo(e.clientY);
    };

    const handleMouseOver = (e) => {
      if (e.target?.closest('a, button, [data-hover]')) {
        cursor.classList.add('is-hovering');
      } else if (!meshHovering) {
        cursor.classList.remove('is-hovering');
      }
    };

    const handleMeshHover = (e) => {
      meshHovering = !!e.detail;
      cursor.classList.toggle('is-hovering', meshHovering);
    };

    const handleTransitionStart = () => {
      cursor.classList.add('is-transitioning');
    };

    const handleTransitionComplete = () => {
      cursor.classList.remove('is-transitioning');
    };

    window.addEventListener('mousemove', handleMouseMove, { passive: true });
    document.addEventListener('mouseover', handleMouseOver);
    document.addEventListener('mesh-hover', handleMeshHover);
    window.addEventListener('project-transition-start', handleTransitionStart);
    window.addEventListener('project-transition-complete', handleTransitionComplete);

    // Hide cursor until first mouse move so it doesn't flash at (0,0)
    cursor.style.opacity = '0';

    return () => {
      window.removeEventListener('mousemove', handleMouseMove);
      document.removeEventListener('mouseover', handleMouseOver);
      document.removeEventListener('mesh-hover', handleMeshHover);
      window.removeEventListener('project-transition-start', handleTransitionStart);
      window.removeEventListener('project-transition-complete', handleTransitionComplete);
    };
  }, []);

  return <div id="app-cursor" ref={cursorRef} className="cursor" aria-hidden="true" />;
}

