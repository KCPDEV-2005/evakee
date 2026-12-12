import { useEffect } from 'react';
import { gsap } from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';
import { REVEAL } from '../config/animations';

gsap.registerPlugin(ScrollTrigger);

/**
 * useContentReveal — one unified hook for typography and content reveals across pages.
 * SPEC RULE C:
 * - Titles: overflow:hidden mask, inner yPercent 110→0, expo.out.
 * - Body text (.reveal-content / .reveal-body): opacity 0→1 + y, power3.out.
 * - Offscreen items (.reveal-on-scroll): batch-revealed via ScrollTrigger.
 *
 * Options (all optional — falls back to REVEAL constants for backward compat):
 *   duration, ease, contentY, stagger, start, titleDuration, titleEase, titleDelay, initDelay
 *
 * initDelay (ms, default 350): delay before ScrollTrigger batch is created so the
 * page-entry transition finishes before GSAP sets elements to opacity:0.
 */
export function useContentReveal(containerRef, options = {}) {
  useEffect(() => {
    const container = containerRef.current;
    if (!container) return;

    // Configurable reveal parameters with defaults from REVEAL
    const duration    = options.duration     ?? REVEAL.contentDuration;
    const ease        = options.ease         ?? REVEAL.contentEase;
    const yOffset     = options.contentY     ?? REVEAL.contentY;
    const stagger     = options.stagger      ?? REVEAL.contentStagger;
    const startTrigger = options.start       ?? 'top 88%';
    const initDelay   = options.initDelay    ?? 0; // ms — run immediately so title doesn't flash and replay

    // prefers-reduced-motion: show everything instantly, skip all GSAP
    const prefersReduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    if (prefersReduced) {
      gsap.set(
        container.querySelectorAll('.reveal-title, .reveal-content, .reveal-body, .reveal-graphic, .reveal-on-scroll'),
        { opacity: 1, y: 0, scale: 1 }
      );
      return;
    }

    let ctx;
    // Delay creation of the GSAP context so the page-transition container fade-in
    // completes before we set any child elements to opacity:0.
    const timerId = setTimeout(() => {
      if (!containerRef.current) return; // component unmounted during delay
      ctx = gsap.context(() => {

        // ── 1. TITLES ──────────────────────────────────────────────────────────
        const titleEls = Array.from(
          container.querySelectorAll('.reveal-title, h1:not([data-no-reveal]), h2:not([data-no-reveal])')
        );
        titleEls.forEach((titleEl) => {
          if (titleEl.dataset.revealed === 'true') return;
          titleEl.dataset.revealed = 'true';
          if (!titleEl.querySelector('.reveal-line-inner')) {
            const raw = titleEl.innerText;
            titleEl.innerHTML = '';

            const wrap = document.createElement('span');
            wrap.className = 'reveal-line-mask';
            wrap.style.cssText = 'display:inline-block;overflow:hidden;vertical-align:top;';

            const inner = document.createElement('span');
            inner.className = 'reveal-line-inner';
            inner.style.display = 'inline-block';
            inner.innerText = raw;
            wrap.appendChild(inner);
            titleEl.appendChild(wrap);

            gsap.fromTo(
              inner,
              { yPercent: 110 },
              {
                yPercent: 0,
                duration: options.titleDuration ?? REVEAL.titleDuration,
                ease:     options.titleEase     ?? REVEAL.titleEase,
                delay:    options.titleDelay    ?? REVEAL.titleDelay,
              }
            );
          }
        });

        // ── 2. IMMEDIATE IN-VIEWPORT CONTENT ───────────────────────────────────
        // Only explicitly-marked elements. Do NOT use p:not([data-no-reveal]) —
        // that selector catches every <p> on the page and blinks them on mount.
        const contentEls = Array.from(
          container.querySelectorAll('.reveal-content, .reveal-body')
        );
        if (contentEls.length) {
          gsap.fromTo(
            contentEls,
            { opacity: 0, y: yOffset },
            {
              opacity: 1,
              y: 0,
              duration,
              ease,
              stagger,
              delay: (options.titleDelay ?? REVEAL.titleDelay) + 0.1,
            }
          );
        }

        // ── 3. GRAPHICS / 3D CANVAS ────────────────────────────────────────────
        const graphicsEls = Array.from(
          container.querySelectorAll('.reveal-graphic, canvas:not([data-no-reveal])')
        );
        if (graphicsEls.length) {
          gsap.fromTo(
            graphicsEls,
            { opacity: 0, scale: REVEAL.graphicsScaleFrom },
            {
              opacity: 1,
              scale: 1,
              duration,
              ease,
              stagger,
              delay: options.titleDelay ?? REVEAL.titleDelay,
            }
          );
        }

        // ── 4. SCROLL-TRIGGERED BATCH ──────────────────────────────────────────
        const scrollItems = Array.from(container.querySelectorAll('.reveal-on-scroll'));
        if (scrollItems.length) {
          // Set initial hidden state now (after transition delay)
          gsap.set(scrollItems, { opacity: 0, y: yOffset });

          ScrollTrigger.batch(scrollItems, {
            start: startTrigger,
            once: true,
            invalidateOnRefresh: true,
            onEnter: (batch) => {
              gsap.to(batch, {
                opacity: 1,
                y: 0,
                duration,
                ease,
                stagger,
                overwrite: 'auto',
              });
            },
          });
        }

      }, container);
    }, initDelay);

    return () => {
      clearTimeout(timerId);
      ctx?.revert();
    };
  }, [containerRef]); // eslint-disable-line react-hooks/exhaustive-deps
}
