import { useEffect } from 'react';
import { gsap } from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';

gsap.registerPlugin(ScrollTrigger);

export function useRevealClipPath(containerRef, itemSelector = '.reveal-item', mediaSelector = '.reveal-media') {
  useEffect(() => {
    const container = containerRef.current;
    if (!container) return;

    const items = Array.from(container.querySelectorAll(itemSelector));
    if (!items.length) return;

    const ctx = gsap.context(() => {
      items.forEach((item) => {
        const media = mediaSelector ? item.querySelector(mediaSelector) : null;
        const tl = gsap.timeline({
          scrollTrigger: {
            trigger: item,
            start: 'top 88%',
            once: true,
          },
        });

        tl.fromTo(
          item,
          { clipPath: 'inset(100% 0 0 0)' },
          { clipPath: 'inset(0% 0 0 0)', duration: 1.2, ease: 'expo.out' },
          0
        );

        if (media) {
          tl.fromTo(
            media,
            { scale: 1.5 },
            { scale: 1.0, duration: 2.0, ease: 'expo.out' },
            0
          );
        }
      });
    }, container);

    // Refresh ScrollTrigger after DOM paints
    requestAnimationFrame(() => {
      ScrollTrigger.refresh();
    });

    return () => ctx.revert();
  }, [containerRef, itemSelector, mediaSelector]);
}
