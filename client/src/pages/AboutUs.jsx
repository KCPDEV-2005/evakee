import React, { useRef, useEffect, useState, useCallback } from 'react';
import { useParams, Link } from 'react-router-dom';
import { ScrollTrigger } from 'gsap/ScrollTrigger';
import SiteFooter from '../components/SiteFooter';
import { useLenis } from '../context/LenisContext';
import { useContentReveal } from '../hooks/useContentReveal';
import { useSeo } from '../hooks/useSeo';
import { getAboutContent } from '../data/aboutContent';
import { ABOUT_PAGE, FAQ_ACCORDION } from '../config/animations';
import '../styles/AboutPage.css';

export default function AboutUs() {
  const { lang = 'en' } = useParams();
  const pageRef = useRef(null);
  const faqSectionRef = useRef(null);
  const processSectionRef = useRef(null);
  const stepRefs = useRef([]);
  const buttonRefs = useRef([]);
  const content = getAboutContent(lang);
  const lenis = useLenis();

  // Active step in Process section (1-indexed: 1..6)
  const [activeStep, setActiveStep] = useState(1);

  // Accordion state: openIndex is null or index 0..5
  const [openIndex, setOpenIndex] = useState(null);
  const hasAutoOpenedRef = useRef(false);

  // Unified line-mask and smooth scrolling text reveal
  useContentReveal(pageRef, {
    duration: 1.1,         // Smooth, relaxed reveal
    ease: 'power2.out',    // Natural deceleration curve
    contentY: 18,          // Subtle upward movement
    stagger: 0.1,          // Graceful flow between sequential items
    start: 'top 85%',
  });

  // Update SEO meta title, description and canonical
  useSeo({
    title: content.metaTitle,
    description: content.metaDescription,
    path: `/${lang}/about-us`,
  });

  // Set CSS custom properties from animations.js config for transitions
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

  // Process Section: IntersectionObserver with center rootMargin
  // Only the step nearest the vertical center is full opacity, others dim to 0.35
  useEffect(() => {
    if (typeof window === 'undefined') return;
    const isMobile = window.innerWidth <= 1024;
    if (isMobile) return;

    // rootMargin focused on vertical center of viewport (-35% from top, -35% from bottom)
    const observer = new IntersectionObserver(
      (entries) => {
        entries.forEach((entry) => {
          if (entry.isIntersecting) {
            const stepNum = parseInt(entry.target.getAttribute('data-step'), 10);
            if (!isNaN(stepNum)) {
              setActiveStep(stepNum);
            }
          }
        });
      },
      {
        rootMargin: '-35% 0px -35% 0px',
        threshold: 0.1,
      }
    );

    stepRefs.current.forEach((el) => {
      if (el) observer.observe(el);
    });

    return () => observer.disconnect();
  }, [content.processSteps.length]);

  // Optional: open first item when FAQ enters viewport if ABOUT_PAGE.openFirst is true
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

  // Resize handler for Lenis + ScrollTrigger during/after transition & auto-scroll check
  const handleTransitionEnd = useCallback((index) => {
    if (lenis && typeof lenis.resize === 'function') {
      lenis.resize();
    }
    ScrollTrigger.refresh();

    // Auto-scroll check when item opened: if bottom of answered item extends below viewport, scroll smoothly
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

  // Toggle item click handler
  const handleToggle = (index) => {
    setOpenIndex((prev) => (prev === index ? null : index));
  };

  // Keyboard navigation: Enter/Space toggles, Up/Down arrows move focus between questions
  const handleKeyDown = (e, index) => {
    const total = content.faqs.length;
    if (e.key === 'ArrowDown') {
      e.preventDefault();
      const nextIdx = (index + 1) % total;
      buttonRefs.current[nextIdx]?.focus();
    } else if (e.key === 'ArrowUp') {
      e.preventDefault();
      const prevIdx = (index - 1 + total) % total;
      buttonRefs.current[prevIdx]?.focus();
    } else if (e.key === 'Home') {
      e.preventDefault();
      buttonRefs.current[0]?.focus();
    } else if (e.key === 'End') {
      e.preventDefault();
      buttonRefs.current[total - 1]?.focus();
    }
  };

  return (
    <div ref={pageRef} className="about-page">
      {/* Hero Section */}
      <section className="about-hero">
        <div className="about-hero__title-wrap">
          <h1 className="about-hero__title reveal-title">
            {content.heroTag}
          </h1>
        </div>

        <div className="about-hero__intro">
          {content.introLines.map((line, idx) => (
            <p key={idx} className="about-hero__intro-p reveal-content">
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
      </section>

      {/* Positioning Statement */}
      <section className="about-section about-section--divider">
        <div className="about-statement">
          <div className="about-statement__label-col">
            <h2 className="about-section__label reveal-on-scroll">
              {content.statementLabel}
            </h2>
          </div>
          <div className="about-statement__content-col">
            <p className="about-statement__text reveal-on-scroll">
              {content.statement}
            </p>
          </div>
        </div>
      </section>

      {/* Stats Row (Optional toggle via ABOUT_PAGE.showStats) */}
      {ABOUT_PAGE.showStats && (
        <section className="about-section about-section--divider">
          <div className="about-stats">
            {content.stats.map((st, idx) => (
              <div key={idx} className="about-stats__item reveal-on-scroll">
                <span className="about-stats__num">{st.figure}</span>
                <span className="about-stats__label">{st.label}</span>
              </div>
            ))}
          </div>
        </section>
      )}

      {/* ======================================================================
          1. VALUES: Redesigned Full-Width 3-Column Strip
          ====================================================================== */}
      <section className="about-section about-section--divider">
        <div className="about-values">
          <div className="about-values__top reveal-on-scroll">
            <div className="about-microlabel">
              <span className="about-microlabel__dot" aria-hidden="true" />
              <span>01 VALUES</span>
            </div>
            <h2 className="about-display-heading">
              {content.valuesSectionTitle}
            </h2>
            <p className="about-values__intro-statement">
              {content.valuesIntro}
            </p>
          </div>

          <div className="about-values__strip">
            {content.values.map((val, idx) => (
              <div key={idx} className="about-values__column reveal-on-scroll">
                <span className="about-values__column-numeral about-numeral">
                  {val.numeral}.
                </span>
                <h3 className="about-values__column-title">
                  {val.title}
                </h3>
                <p className="about-values__column-body">
                  {val.body}
                </p>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* ======================================================================
          2. PROCESS: Redesigned Sticky Split Layout
          Left (5 of 12 sticky): micro-label, display heading, dynamic counter
          Right (starts at content edge): 6 steps with center intersection dimming
          ====================================================================== */}
      <section ref={processSectionRef} className="about-section about-section--divider">
        <div className="about-process">
          <div className="about-process__left reveal-on-scroll">
            <div className="about-microlabel">
              <span className="about-microlabel__dot" aria-hidden="true" />
              <span>02 PROCESS</span>
            </div>
            <h2 className="about-display-heading">
              {content.processHeading}
            </h2>
            <div className="about-process__counter" aria-live="polite">
              <span className="about-process__counter-current">
                {String(activeStep).padStart(2, '0')}
              </span>
              <span> / 06</span>
            </div>
          </div>

          <div className="about-process__right">
            {content.processSteps.map((step, idx) => {
              const stepNumber = idx + 1;
              const isActive = activeStep === stepNumber;

              return (
                <div
                  key={idx}
                  ref={(el) => (stepRefs.current[idx] = el)}
                  data-step={stepNumber}
                  className="about-process__step"
                >
                  <span className="about-numeral">{step.numeral}.</span>
                  <div className="about-process__step-content">
                    <h3 className="about-process__step-title">{step.title}</h3>
                    <p className="about-process__step-desc">{step.description}</p>
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      </section>

      {/* ======================================================================
          3. FAQ: Redesigned Centered Stack
          Container: clamp(560px, 52vw, 1040px) centered with margin-inline: auto
          Left-aligned text within accordion rows
          ====================================================================== */}
      <section ref={faqSectionRef} className="about-section about-section--divider about-faq">
        <div className="about-faq__container">
          <div className="about-faq__header-centered reveal-on-scroll">
            <div className="about-microlabel">
              <span className="about-microlabel__dot" aria-hidden="true" />
              <span>03 FAQ</span>
            </div>
            <h2 className="about-display-heading">
              {content.faqHeading}
            </h2>
            <p className="about-faq__intro-centered">
              {content.faqIntro}
            </p>
          </div>

          <div className="about-faq__list">
            {content.faqs.map((faq, idx) => {
              const isOpen = openIndex === idx;
              const qId = `faq-q-${idx}`;
              const aId = `faq-a-${idx}`;

              return (
                <div
                  key={idx}
                  className={`about-faq__item reveal-on-scroll ${isOpen ? 'is-open' : ''}`}
                >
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
                    <span className="about-numeral">{faq.numeral}.</span>
                    <span className="about-faq__q">{faq.question}</span>
                    <span className="about-faq__icon" aria-hidden="true">
                      <svg className="about-faq__arrow" viewBox="0 0 16 16" fill="none" xmlns="http://www.w3.org/2000/svg">
                        <path d="M2 5L8 11L14 5" stroke="currentColor" strokeWidth="1.2" strokeLinecap="round" strokeLinejoin="round"/>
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
                      <p className="about-faq__a">{faq.answer}</p>
                    </div>
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      </section>

      {/* Closing Let's Connect CTA */}
      <section className="about-closing">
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
  );
}
