import React, { useEffect, useRef } from 'react';
import { Link } from 'react-router-dom';
import { gsap } from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';
import { ANIMATIONS } from '../config/animations';

gsap.registerPlugin(ScrollTrigger);

export default function HomeFooter({ currentLang, totalWorks = 20, selectedCount = 12 }) {
  const footerRef = useRef(null);

  useEffect(() => {
    const el = footerRef.current;
    if (!el) return;

    const ctx = gsap.context(() => {
      gsap.fromTo(
        el.querySelectorAll('.home-footer__col'),
        { y: 20, opacity: 0 },
        {
          y: 0,
          opacity: 1,
          duration: ANIMATIONS.footer.revealDuration,
          ease: ANIMATIONS.footer.revealEase,
          stagger: ANIMATIONS.footer.stagger,
          scrollTrigger: {
            trigger: el,
            start: ANIMATIONS.footer.triggerStart,
            once: true,
          },
        }
      );
    });

    return () => ctx.revert();
  }, []);

  return (
    <footer ref={footerRef} className="home-footer" data-reveal-pending="">
      <div className="home-footer__col home-footer__left">
        <span>INDEPENDENT DESIGN &amp; ART DIRECTION</span>
      </div>

      <div className="home-footer__col home-footer__center">
        <Link to={`/${currentLang}/works`} data-hover="">
          {selectedCount} / {totalWorks} <span className="home-footer__selected-text">selected </span>Works
        </Link>
      </div>

      <div className="home-footer__col home-footer__right">
        <span>&copy; 2026 evakee</span>
      </div>
    </footer>
  );
}

