import React, { useEffect, useRef } from 'react';
import { useParams } from 'react-router-dom';
import { gsap } from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';
import { useContentReveal } from '../hooks/useContentReveal';
import { useSeo } from '../hooks/useSeo';

gsap.registerPlugin(ScrollTrigger);

export default function Studio() {
  const { lang = 'en' } = useParams();
  const containerRef = useRef(null);
  const heroRef = useRef(null);
  const progressRef = useRef({ value: 0 });

  useSeo({
    title: 'Studio — evakee',
    description: 'Brand strategy, art direction, and digital experiences at Evakee Studio.',
    path: `/${lang}/studio`,
  });

  useContentReveal(containerRef);

  useEffect(() => {
    const container = containerRef.current;
    if (!container) return;

    const ctx = gsap.context(() => {
      // 1. Hero pinned with scrub .12, pin length innerHeight * max(1.5, sections * .62)
      const sectionsCount = 3;
      const pinEnd = () => `+=${window.innerHeight * Math.max(1.5, sectionsCount * 0.62)}`;

      gsap.to(progressRef.current, {
        value: 1,
        ease: 'none',
        scrollTrigger: {
          trigger: heroRef.current,
          start: 'top top',
          end: pinEnd,
          pin: true,
          pinType: 'transform',
          scrub: 0.12,
          anticipatePin: 0.8,
          invalidateOnRefresh: true,
        },
      });

      // 2. Image parallax yPercent 8 to -30 scrub
      const cookImg = container.querySelector('.studio-image-parallax');
      if (cookImg) {
        gsap.fromTo(
          cookImg,
          { yPercent: 8 },
          {
            yPercent: -30,
            ease: 'none',
            scrollTrigger: {
              trigger: cookImg,
              start: 'top bottom',
              end: 'bottom top',
              scrub: true,
              invalidateOnRefresh: true,
            },
          }
        );
      }

      // 3. Service lines scaleX 0 to 1, 1.1s expo.out, stagger .12
      const serviceLines = container.querySelectorAll('.studio-service-line');
      if (serviceLines.length) {
        gsap.set(serviceLines, { scaleX: 0, transformOrigin: 'left center' });
        gsap.to(serviceLines, {
          scaleX: 1,
          duration: 1.1,
          ease: 'expo.out',
          stagger: 0.12,
          scrollTrigger: {
            trigger: '.studio-services-section',
            start: 'top 90%',
            once: true,
          },
        });
      }

      // 4. Award lines scaleX 0 to 1, 1.1s expo.out, stagger .08
      const awardLines = container.querySelectorAll('.studio-award-line');
      if (awardLines.length) {
        gsap.set(awardLines, { scaleX: 0, transformOrigin: 'left center' });
        gsap.to(awardLines, {
          scaleX: 1,
          duration: 1.1,
          ease: 'expo.out',
          stagger: 0.08,
          scrollTrigger: {
            trigger: '.studio-awards-section',
            start: 'top 94%',
            once: true,
          },
        });
      }
    }, container);

    return () => ctx.revert();
  }, []);

  return (
    <div ref={containerRef} style={{ minHeight: '250vh', color: 'var(--color-white)' }}>
      {/* Pinned Hero Section */}
      <section
        ref={heroRef}
        style={{
          height: '100vh',
          display: 'flex',
          flexDirection: 'column',
          justifyContent: 'center',
          padding: '0 var(--margin)',
          position: 'relative',
        }}
      >
        <span style={{ fontSize: 'var(--typesize-14)', opacity: 0.5, letterSpacing: '0.1em', textTransform: 'uppercase' }}>
          {lang === 'it' ? 'Lo Studio' : 'The Studio'}
        </span>
        <h1
          style={{
            fontSize: 'clamp(2.5rem, 7vw, 6rem)',
            fontWeight: 700,
            lineHeight: 1.05,
            letterSpacing: '-0.03em',
            maxWidth: '1100px',
            marginTop: '24px',
            textTransform: 'uppercase',
          }}
        >
          {lang === 'it'
            ? 'Progettiamo identità cinetiche e spazi digitali per marchi visionari.'
            : 'We architect kinetic visual systems and sensory digital artifacts for visionary brands.'}
        </h1>
      </section>

      {/* Image Parallax Section */}
      <section style={{ padding: '80px var(--margin)', overflow: 'hidden' }}>
        <div style={{ height: '600px', width: '100%', overflow: 'hidden', position: 'relative', borderRadius: '4px' }}>
          <img
            src="https://images.unsplash.com/photo-1497366216548-37526070297c?auto=format&fit=crop&w=1600&q=80"
            alt="Studio Workshop"
            className="studio-image-parallax"
            style={{
              width: '100%',
              height: '140%',
              objectFit: 'cover',
              position: 'absolute',
              top: '-20%',
              left: 0,
            }}
          />
        </div>
      </section>

      {/* Services Section */}
      <section className="studio-services-section" style={{ padding: '100px var(--margin)' }}>
        <h2 style={{ fontSize: 'var(--typesize-28)', marginBottom: '40px', textTransform: 'uppercase' }}>
          {lang === 'it' ? 'Competenze' : 'Disciplines'}
        </h2>
        {[
          'Direction & Brand Architecture',
          '3D Spatial Environments & WebGL Systems',
          'Interactive Kinetic Typographies',
          'Creative Technology & Machine Synthesis',
        ].map((service, idx) => (
          <div key={idx} style={{ padding: '24px 0', position: 'relative' }}>
            <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: 'var(--typesize-20)', fontWeight: 500 }}>
              <span>{service}</span>
              <span style={{ opacity: 0.4 }}>0{idx + 1}</span>
            </div>
            <div
              className="studio-service-line"
              style={{
                height: '1px',
                backgroundColor: 'rgba(255, 255, 255, 0.25)',
                width: '100%',
                marginTop: '24px',
              }}
            />
          </div>
        ))}
      </section>

      {/* Awards Section */}
      <section className="studio-awards-section" style={{ padding: '100px var(--margin) 160px var(--margin)' }}>
        <h2 style={{ fontSize: 'var(--typesize-28)', marginBottom: '40px', textTransform: 'uppercase' }}>
          {lang === 'it' ? 'Riconoscimenti' : 'Accolades'}
        </h2>
        {[
          { year: '2026', title: 'Site of the Year — Kinetic Systems', org: 'Awwwards' },
          { year: '2025', title: 'Design Innovation Distinction', org: 'FWA of the Day' },
          { year: '2025', title: 'Top Independent Digital Studio', org: 'Type Directors Club' },
        ].map((award, idx) => (
          <div key={idx} style={{ padding: '20px 0', position: 'relative' }}>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'baseline' }}>
              <span style={{ fontSize: 'var(--typesize-18)', fontWeight: 600 }}>{award.title}</span>
              <span style={{ opacity: 0.5, fontSize: 'var(--typesize-14)' }}>{award.org} · {award.year}</span>
            </div>
            <div
              className="studio-award-line"
              style={{
                height: '1px',
                backgroundColor: 'rgba(255, 255, 255, 0.2)',
                width: '100%',
                marginTop: '20px',
              }}
            />
          </div>
        ))}
      </section>
    </div>
  );
}
