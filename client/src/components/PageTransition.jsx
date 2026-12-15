import React, { createContext, useContext, useRef, useState, useEffect } from 'react';
import { useLocation, useNavigate } from 'react-router-dom';
import { gsap } from 'gsap';
import { PAGE_TRANSITION, ANIMATIONS } from '../config/animations';

const PageTransitionContext = createContext({
  navigateWithTransition: () => {},
  isTransitioning: false,
});

export function usePageTransition() {
  return useContext(PageTransitionContext);
}

export function PageTransitionProvider({ children }) {
  const navigate = useNavigate();
  const location = useLocation();
  const [isTransitioning, setIsTransitioning] = useState(false);
  const containerRef = useRef(null);

  const navigateWithTransition = (to) => {
    // A same-route click does nothing
    if (to === location.pathname || to === location.pathname + location.search) return;
    // Ignore clicks during an active transition
    if (isTransitioning) return;

    // Project-open transitions are handled separately on desktop by WORKS_TO_PROJECT or home transition
    const isProjectOpen = to.includes('/projects/') && window.innerWidth > 767;
    if (isProjectOpen) {
      navigate(to);
      return;
    }

    const prefersReduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    const containerEl = window.__pageContainer;
    if (prefersReduced) {
      if (containerEl) {
        gsap.to(containerEl, {
          opacity: 0,
          duration: PAGE_TRANSITION.reducedDuration,
          onComplete: () => {
            if (window.__lenis) window.__lenis.scrollTo(0, { immediate: true });
            else window.scrollTo(0, 0);
            navigate(to);
            gsap.to(containerEl, { opacity: 1, duration: PAGE_TRANSITION.reducedDuration });
          },
        });
      } else {
        navigate(to);
      }
      return;
    }

    setIsTransitioning(true);
    // Stop Lenis and pointer-events
    if (window.__lenis) window.__lenis.stop();
    if (containerEl) {
      containerEl.style.pointerEvents = 'none';

      // Exit: opacity 1->0 and translateY 0->-24px, 0.45s, power2.in
      gsap.to(containerEl, {
        opacity: 0,
        y: PAGE_TRANSITION.exitY,
        duration: PAGE_TRANSITION.exitDuration,
        ease: PAGE_TRANSITION.exitEase,
        onComplete: () => {
          // Enter: scroll to top instantly BEFORE new content shows
          if (window.__lenis) {
            window.__lenis.scrollTo(0, { immediate: true });
          } else {
            window.scrollTo(0, 0);
          }

          // Navigate only after exit finishes
          navigate(to);

          // Small gap under 0.15s, then reveal new page
          setTimeout(() => {
            const newContainerEl = window.__pageContainer || containerEl;
            gsap.fromTo(
              newContainerEl,
              { opacity: 0, y: 24 },
              {
                opacity: 1,
                y: 0,
                duration: PAGE_TRANSITION.enterDuration,
                ease: PAGE_TRANSITION.enterEase,
                onComplete: () => {
                  if (newContainerEl) {
                    newContainerEl.style.pointerEvents = 'auto';
                  }
                  if (window.__lenis) window.__lenis.start();
                  setIsTransitioning(false);
                },
              }
            );
          }, PAGE_TRANSITION.gapDuration * 1000);
        },
      });
    } else {
      navigate(to);
      setIsTransitioning(false);
    }
  };

  return (
    <PageTransitionContext.Provider value={{ navigateWithTransition, isTransitioning }}>
      {children}
    </PageTransitionContext.Provider>
  );
}

export function PageTransitionShell({ children }) {
  const containerRef = useRef(null);
  const location = useLocation();

  useEffect(() => {
    window.__pageContainer = containerRef.current;
  }, []);

  return (
    <div ref={containerRef} className="page-transition-shell" style={{ width: '100%', minHeight: '100vh' }}>
      {children}
    </div>
  );
}
