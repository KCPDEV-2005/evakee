import React, { useRef, useEffect, useState, useCallback } from 'react';
import { useParams, Link } from 'react-router-dom';
import { ScrollTrigger } from 'gsap/ScrollTrigger';
import SiteFooter from '../components/SiteFooter';
import AboutElement3D from '../components/AboutElement3D';
import { useLenis } from '../context/LenisContext';
import { useContentReveal } from '../hooks/useContentReveal';
import { useSeo } from '../hooks/useSeo';
import { getAboutContent } from '../data/aboutContent';
import { ABOUT_PAGE, FAQ_ACCORDION } from '../config/animations';
import '../styles/AboutPage.css';

// Editable hero corner meta lines
const HERO_META_LINES = {
  topLeft: 'BRANDING STUDIO',
  bottomLeft: 'BASED IN INDIA',
  bottomCenter: 'SCROLL',
  bottomRight: 'SINCE 2020',
};

// Flip this pair to invert section alternation (Hero = index 0)
const SECTION_THEME_PAIR = ['dark', 'blue'];

export default function AboutUs() {
  const { lang = 'en' } = useParams();
  const pageRef = useRef(null);
  const faqSectionRef = useRef(null);
  const buttonRefs = useRef([]);
  const content = getAboutContent(lang);
  const lenis = useLenis();

  const [openIndex, setOpenIndex] = useState(null);
  const hasAutoOpenedRef = useRef(false);

  useContentReveal(pageRef, {
    duration: 1.1,
    ease: 'power2.out',
    contentY: 18,
    stagger: 0.1,
    start: 'top 85%',
  });

  useSeo({
    title: content.metaTitle,
    description: content.metaDescription,
    path: `/${lang}/about-us`,
  });

  useEffect(() => {
    const el = pageRef.current;
    if (!el) return;
    el.style.setProperty('--faq-open-dur', `${FAQ_ACCORDION.openDuration}s`);
    el.style.setProperty('--faq-open-ease', FAQ_ACCORDION.openEase);
    el.style.setProperty('--faq-close-dur', `${FAQ_ACCORDION.closeDuration}s`);
    el.style.setProperty('--faq-close-ease', FAQ_ACCORDION.closeEase);
    el.style.setProperty('--faq-content-dur', `${FAQ_ACCORDION.contentDuration}s`);
    el.style.setProperty('--faq-content-delay', `${FAQ_ACCORDION.contentDelay}s`);
    el.style.setProperty('--faq-content-y', FAQ_ACCORDION.contentY);
    el.style.setProperty('--faq-icon-dur', `${FAQ_ACCORDION.iconDuration}s`);
    el.style.setProperty('--faq-icon-ease', FAQ_ACCORDION.iconEase);
  }, []);

  useEffect(() => {
    if (!ABOUT_PAGE.openFirst || hasAutoOpenedRef.current || !faqSectionRef.current) return;

    const trigger = ScrollTrigger.create({
      trigger: faqSectionRef.current,
      start: 'top 75%',
      once: true,
      onEnter: () => {
        if (!hasAutoOpenedRef.current) {
          hasAutoOpenedRef.current = true;
          setOpenIndex(0);
        }
      },
    });

    return () => trigger.kill();
  }, []);

  const handleTransitionEnd = useCallback((index) => {
    if (lenis && typeof lenis.resize === 'function') {
      lenis.resize();
    }
    ScrollTrigger.refresh();

    if (openIndex === index) {
      const btn = buttonRefs.current[index];
      const itemEl = btn?.closest('.about-faq__item');
      if (itemEl) {
        const rect = itemEl.getBoundingClientRect();
        const vh = window.innerHeight;
        if (rect.bottom > vh - 20) {
          const scrollDiff = rect.bottom - vh + 40;
          if (lenis && typeof lenis.scrollTo === 'function') {
            lenis.scrollTo(window.scrollY + scrollDiff, {
              duration: FAQ_ACCORDION.scrollDuration,
            });
          } else {
            window.scrollBy({ top: scrollDiff, behavior: 'smooth' });
          }
        }
      }
    }
  }, [lenis, openIndex]);

  const handleToggle = (index) => {
    setOpenIndex((prev) => (prev === index ? null : index));
  };

  const handleKeyDown = (e, index) => {
    const total = content.faqs.length;
    if (e.key === 'ArrowDown') {
      e.preventDefault();
      buttonRefs.current[(index + 1) % total]?.focus();
    } else if (e.key === 'ArrowUp') {
      e.preventDefault();
      buttonRefs.current[(index - 1 + total) % total]?.focus();
    } else if (e.key === 'Home') {
      e.preventDefault();
      buttonRefs.current[0]?.focus();
    } else if (e.key === 'End') {
      e.preventDefault();
      buttonRefs.current[total - 1]?.focus();
    }
  };

  const themeAt = (idx) => SECTION_THEME_PAIR[idx % SECTION_THEME_PAIR.length];

  return (
    <div ref={pageRef} className="about-page">
      <div className="about-content">
      {/* 1. HERO (dark) */}
      <section
        data-theme={themeAt(0)}
        className="about-hero"
      >
        <div className="about-hero__top-meta">
          <span>{HERO_META_LINES.topLeft}</span>
        </div>

        <div className="about-hero__center">
          <h1 className="about-hero__title reveal-title">
            {content.heroTag}
          </h1>
        </div>
        <AboutElement3D />

        <div className="about-hero__footer">
          <span>{HERO_META_LINES.bottomLeft}</span>
          <span>{HERO_META_LINES.bottomCenter}</span>
          <span>{HERO_META_LINES.bottomRight}</span>
        </div>
      </section>

      {/* 2. INTRO TEXT (blue) */}
      <section
        data-theme={themeAt(1)}
        className="about-section about-intro"
      >
        <div className="about-intro__grid">
          <div className="about-intro__right">
            <div className="about-intro__lines">
              {content.introLines.map((line, idx) => (
                <p key={idx} className="about-intro__p reveal-content">
                  {line}
                </p>
              ))}
            </div>
            <div className="about-hero__taglines reveal-content">
              {content.taglines.map((tag, idx) => (
                <span key={idx} className="about-hero__tagline-pill">
                  {tag}
                </span>
              ))}
            </div>
          </div>
        </div>
      </section>

      {/* 3. VALUES (dark) */}
      <section
        data-theme={themeAt(2)}
        className="about-section about-services"
      >
        <h2 className="about-services__title reveal-on-scroll">
          {content.valuesSectionTitle}
        </h2>
        <div className="about-services__table">
          {content.values.map((val, idx) => (
            <div key={idx} className="about-services__row reveal-on-scroll">
              <span className="about-services__line about-services__line--top" aria-hidden="true" />
              <h3 className="about-services__name">{val.title}</h3>
              <div className="about-services__description">
                <p>{val.body}</p>
              </div>
              {idx === content.values.length - 1 && (
                <span className="about-services__line about-services__line--bottom" aria-hidden="true" />
              )}
            </div>
          ))}
        </div>
      </section>

      {/* 4. PROCESS (blue) */}
      <section
        data-theme={themeAt(3)}
        className="about-section about-services"
      >
        <h2 className="about-services__title reveal-on-scroll">
          {content.processSectionTitle}
        </h2>
        <div className="about-services__table">
          {content.processSteps.map((step, idx) => (
            <div key={idx} className="about-services__row reveal-on-scroll">
              <span className="about-services__line about-services__line--top" aria-hidden="true" />
              <h3 className="about-services__name">{step.title}</h3>
              <div className="about-services__description">
                <p>{step.description}</p>
              </div>
              {idx === content.processSteps.length - 1 && (
                <span className="about-services__line about-services__line--bottom" aria-hidden="true" />
              )}
            </div>
          ))}
        </div>
      </section>

      {/* 5. FAQ (dark) */}
      <section
        ref={faqSectionRef}
        data-theme={themeAt(4)}
        className="about-section about-services about-faq"
      >
        <h2 className="about-services__title reveal-on-scroll">
          {content.faqSectionTitle}
        </h2>
        <div className="about-services__table">
          {content.faqs.map((faq, idx) => {
            const isOpen = openIndex === idx;
            const qId = `faq-q-${idx}`;
            const aId = `faq-a-${idx}`;

            return (
              <div
                key={idx}
                className={`about-services__row about-faq__item reveal-on-scroll ${isOpen ? 'is-open' : ''}`}
              >
                <span className="about-services__line about-services__line--top" aria-hidden="true" />
                <button
                  ref={(el) => (buttonRefs.current[idx] = el)}
                  id={qId}
                  type="button"
                  className="about-faq__btn"
                  aria-expanded={isOpen}
                  aria-controls={aId}
                  onClick={() => handleToggle(idx)}
                  onKeyDown={(e) => handleKeyDown(e, idx)}
                  data-hover=""
                >
                  <span className="about-services__name">{faq.question}</span>
                  <span className="about-faq__icon" aria-hidden="true">
                    <svg className="about-faq__arrow" viewBox="0 0 16 16" fill="none" xmlns="http://www.w3.org/2000/svg">
                      <path d="M2 5L8 11L14 5" stroke="currentColor" strokeWidth="1.2" strokeLinecap="round" strokeLinejoin="round" />
                    </svg>
                  </span>
                </button>

                <div
                  id={aId}
                  role="region"
                  aria-labelledby={qId}
                  className="about-faq__collapse"
                  onTransitionEnd={(e) => {
                    if (e.propertyName === 'grid-template-rows') {
                      handleTransitionEnd(idx);
                    }
                  }}
                  {...(!isOpen ? { inert: '' } : {})}
                >
                  <div className="about-faq__collapse-inner">
                    <p className="about-services__description about-faq__a">{faq.answer}</p>
                  </div>
                </div>
                {idx === content.faqs.length - 1 && (
                  <span className="about-services__line about-services__line--bottom" aria-hidden="true" />
                )}
              </div>
            );
          })}
        </div>
      </section>

      {/* 6. END / CLOSING CTA (blue) */}
      <section
        data-theme={themeAt(5)}
        className="about-closing"
      >
        <h2 className="about-closing__heading reveal-on-scroll">
          {content.closing.heading}
        </h2>
        <Link
          to={`/${lang}/contacts`}
          className="about-closing__cta reveal-on-scroll"
          data-hover=""
        >
          <span>{content.closing.ctaText}</span>
          <span className="arrow-icon" aria-hidden="true">&rarr;</span>
        </Link>
      </section>

      {/* Full Site Footer */}
      <SiteFooter currentLang={lang} variant="dark" />
      </div>
    </div>
  );
}
