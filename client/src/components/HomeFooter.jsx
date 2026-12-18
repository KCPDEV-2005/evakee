import React, { useEffect, useRef } from 'react';
import { Link } from 'react-router-dom';
import { gsap } from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';
import { ANIMATIONS } from '../config/animations';

gsap.registerPlugin(ScrollTrigger);

export default function HomeFooter({ currentLang, totalWorks, selectedCount }) {
  const footerRef = useRef(null);

  useEffect(() => {
    const el = footerRef.current;
    if (!el) return;

    const columns = el.querySelectorAll('.home-footer__col');
    // A fixed footer on scroll-locked Home can never cross a scroll trigger.
    // CSS is the visible end state, even if the animation never runs.
    let reveal;
    const finish = () => {
      reveal?.kill();
      gsap.set(columns, { clearProps: 'opacity,transform' });
    };
    const fallback = window.setTimeout(finish, 1500);
    reveal = gsap.from(columns, {
      y: 20,
      opacity: 0,
      duration: ANIMATIONS.footer.revealDuration,
      ease: ANIMATIONS.footer.revealEase,
      stagger: ANIMATIONS.footer.stagger,
      onComplete: () => {
        clearTimeout(fallback);
        finish();
      },
    });

    let frame;
    let active = true;
    const refresh = () => {
      if (!active) return;
      cancelAnimationFrame(frame);
      frame = requestAnimationFrame(() => {
        window.__lenis?.resize();
        ScrollTrigger.refresh();
      });
    };
    refresh();
    window.addEventListener('resize', refresh);
    window.addEventListener('load', refresh);
    const images = Array.from(document.images, (image) => image.decode());
    Promise.allSettled([document.fonts?.ready, ...images]).then(refresh);

    return () => {
      active = false;
      clearTimeout(fallback);
      cancelAnimationFrame(frame);
      window.removeEventListener('resize', refresh);
      window.removeEventListener('load', refresh);
      finish();
    };
  }, []);

  return (
    <footer ref={footerRef} className="home-footer">
      <div className="home-footer__col home-footer__left">
        <span>INDEPENDENT DESIGN &amp; ART DIRECTION</span>
      </div>

      <div className="home-footer__col home-footer__center">
        <Link to={`/${currentLang}/works`} data-hover="">
          {selectedCount != null && totalWorks != null && <>{selectedCount} / {totalWorks} </>}<span className="home-footer__selected-text">selected </span>Works
        </Link>
      </div>

      <div className="home-footer__col home-footer__right">
        <span>&copy; 2026 evakee</span>
      </div>
    </footer>
  );
}

