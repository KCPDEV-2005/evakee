import React, { useEffect, useState, useRef } from 'react';
import { gsap } from 'gsap';
import { ANIMATIONS } from '../config/animations';

export default function BootLoader() {
  const hasLoaded = typeof window !== 'undefined' && sessionStorage.getItem('boot_loaded');
  const [count, setCount] = useState(0);
  const [isFading, setIsFading] = useState(false);
  const [isMounted, setIsMounted] = useState(!hasLoaded);
  const patchRef = useRef(null);

  useEffect(() => {
    if (hasLoaded) return;
    sessionStorage.setItem('boot_loaded', '1');

    // Check reduced motion
    if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) {
      document.dispatchEvent(new CustomEvent('app:loading:end'));
      setIsMounted(false);
      return;
    }

    const duration = ANIMATIONS.bootLoader.counterDurationMs;
    const startTime = performance.now();
    let rAF;

    const updateCounter = (now) => {
      const elapsed = now - startTime;
      const progress = Math.min(elapsed / duration, 1);
      setCount(Math.round(progress * 100));

      if (progress < 1) {
        rAF = requestAnimationFrame(updateCounter);
      } else {
        // Counter reached 100 -> Expand patch element
        if (patchRef.current) {
          gsap.to(patchRef.current, {
            scaleX: Math.max(window.innerWidth / 70, 15),
            scaleY: Math.max(window.innerHeight / 70, 15),
            duration: ANIMATIONS.bootLoader.patchDurationS,
            ease: ANIMATIONS.bootLoader.patchEase,
            onComplete: () => {
              // Fade out loader with blur
              setIsFading(true);
              document.dispatchEvent(new CustomEvent('app:loading:end'));
              setTimeout(() => {
                setIsMounted(false);
              }, 1000);
            },
          });
        } else {
          setIsFading(true);
          document.dispatchEvent(new CustomEvent('app:loading:end'));
          setTimeout(() => {
            setIsMounted(false);
          }, 1000);
        }
      }
    };

    rAF = requestAnimationFrame(updateCounter);

    return () => {
      cancelAnimationFrame(rAF);
    };
  }, []);

  if (!isMounted) return null;

  return (
    <div className={`boot-loader ${isFading ? 'is-fading' : ''}`} aria-hidden="true">
      <div ref={patchRef} className="boot-loader__patch" />
      <div className="boot-loader__counter">{count}</div>
    </div>
  );
}

