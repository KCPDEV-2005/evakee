import React, { createContext, useContext, useEffect, useRef } from 'react';
import Lenis from 'lenis';
import { gsap } from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';
import { ANIMATIONS } from '../config/animations';

const LenisContext = createContext(null);

export function LenisProvider({ children }) {
  const [lenisInstance, setLenisInstance] = React.useState(null);
  const lenisRef = useRef(null);

  useEffect(() => {
    // Check prefers-reduced-motion
    const mediaQuery = window.matchMedia('(prefers-reduced-motion: reduce)');
    if (mediaQuery.matches) {
      // console.log('[Lenis] Reduced motion preferred; Lenis smooth scroll disabled.');
      return;
    }

    // Lenis instance with verified options
    const lenis = new Lenis({
      lerp: ANIMATIONS.lenis.lerp,
      smoothWheel: ANIMATIONS.lenis.smoothWheel,
      wheelMultiplier: ANIMATIONS.lenis.wheelMultiplier,
      touchMultiplier: ANIMATIONS.lenis.touchMultiplier,
      syncTouch: ANIMATIONS.lenis.syncTouch,
      syncTouchLerp: ANIMATIONS.lenis.syncTouchLerp,
    });

    lenisRef.current = lenis;
    setLenisInstance(lenis);
    window.__lenis = lenis;

    // Single unified GSAP Ticker for Lenis & ScrollTrigger
    gsap.ticker.lagSmoothing(0);
    const tickerUpdate = (time, deltaTime, frame) => {
      lenis.raf(time * 1000);
    };
    gsap.ticker.add(tickerUpdate);
    lenis.on('scroll', ScrollTrigger.update);

    const handleReducedMotionChange = (e) => {
      if (e.matches) {
        gsap.ticker.remove(tickerUpdate);
        lenis.destroy();
        lenisRef.current = null;
        setLenisInstance(null);
        window.__lenis = null;
      }
    };
    mediaQuery.addEventListener('change', handleReducedMotionChange);

    return () => {
      mediaQuery.removeEventListener('change', handleReducedMotionChange);
      gsap.ticker.remove(tickerUpdate);
      lenis.destroy();
      lenisRef.current = null;
      setLenisInstance(null);
      window.__lenis = null;
    };
  }, []);

  return (
    <LenisContext.Provider value={lenisInstance}>
      {children}
    </LenisContext.Provider>
  );
}

export function useLenis() {
  return useContext(LenisContext);
}

