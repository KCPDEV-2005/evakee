import React, { useState } from 'react';
import { Link, useLocation } from 'react-router-dom';
import { usePageTransition, PageTransitionShell } from './PageTransition';

function TextRollLink({ to, label, isActive, onMouseEnter }) {
  const chars = label.split('');
  const { navigateWithTransition } = usePageTransition();

  const handleClick = (e) => {
    e.preventDefault();
    navigateWithTransition(to);
  };

  return (
    <Link
      to={to}
      onClick={handleClick}
      onMouseEnter={onMouseEnter}
      className={`nav__link ${isActive ? 'is-active' : ''}`}
      data-hover=""
    >
      <span className="nav__link-dot" aria-hidden="true" />
      <span className="nav__link-text">
        {chars.map((char, index) => (
          <span
            key={index}
            className="nav__link-char"
            style={{ '--i': index }}
          >
            <span className="char-top">{char === ' ' ? '\u00A0' : char}</span>
            <span className="char-bot" aria-hidden="true">{char === ' ' ? '\u00A0' : char}</span>
          </span>
        ))}
      </span>
    </Link>
  );
}

function MobileMenuLink({ to, label, onClick }) {
  const chars = label.split('');
  const { navigateWithTransition } = usePageTransition();

  const handleClick = (e) => {
    e.preventDefault();
    if (onClick) onClick();
    navigateWithTransition(to);
  };

  return (
    <Link to={to} className="mobile-overlay__link" onClick={handleClick} data-hover="">
      {chars.map((char, j) => (
        <span
          key={j}
          className="mobile-overlay__link-char"
          style={{ '--j': j }}
        >
          {char === ' ' ? '\u00A0' : char}
        </span>
      ))}
    </Link>
  );
}

function SocialIcons() {
  return (
    <div className="nav__socials">
      <a
        href="https://www.instagram.com/evakeeee/?hl=en"
        target="_blank"
        rel="noopener noreferrer"
        className="nav__social-link"
        aria-label="Instagram"
        data-hover=""
      >
        <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
          <rect x="2" y="2" width="20" height="20" rx="5" ry="5" />
          <path d="M16 11.37A4 4 0 1 1 12.63 8 4 4 0 0 1 16 11.37z" />
          <line x1="17.5" y1="6.5" x2="17.51" y2="6.5" />
        </svg>
      </a>
      <a
        href="https://api.whatsapp.com/send/?phone=917387970031&text=Hi+I+came+across+your+work+and+I+am+interested+in+branding+services.+Can+we+discuss%3F&type=phone_number&app_absent=0"
        target="_blank"
        rel="noopener noreferrer"
        className="nav__social-link"
        aria-label="WhatsApp"
        data-hover=""
      >
        <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
          <path d="M21 11.5a8.38 8.38 0 0 1-.9 3.8 8.5 8.5 0 0 1-7.6 4.7 8.38 8.38 0 0 1-3.8-.9L3 21l1.9-5.7a8.38 8.38 0 0 1-.9-3.8 8.5 8.5 0 0 1 4.7-7.6 8.38 8.38 0 0 1 3.8-.9h.5a8.48 8.48 0 0 1 8 8v.5z" />
        </svg>
      </a>
    </div>
  );
}

export default function Layout({ children, currentLang }) {
  const location = useLocation();
  const [isMenuOpen, setIsMenuOpen] = useState(false);
  const { navigateWithTransition, isNavigating } = usePageTransition();

  // Strip lang prefix to allow language switching on current page
  const pathWithoutLang = location.pathname.replace(/^\/(en|it)/, '') || '';

  const isWorks = location.pathname.includes('/works');
  const isAbout = location.pathname.includes('/about-us') || location.pathname.includes('/studio');
  const isContacts = location.pathname.includes('/contacts');

  const prefetchAbout = () => {
    import('../pages/AboutUs');
  };

  const handleLogoClick = (e) => {
    e.preventDefault();
    setIsMenuOpen(false);
    navigateWithTransition(`/${currentLang}`);
  };

  return (
    <div className="layout-root" onClickCapture={(event) => {
      if (isNavigating.current && event.target.closest('a, button, [role="button"], [data-ui]')) {
        event.preventDefault();
        event.stopPropagation();
      }
    }}>
      {/* Primary Navigation */}
      <nav className="nav">
        <Link to={`/${currentLang}`} onClick={handleLogoClick} className="nav__logo" data-hover="">
          <img
            src="/brand/Evakee_wordmark_2.svg"
            alt="evakee"
            height="22"
            style={{ display: 'block', height: '22px', width: 'auto' }}
            className="nav__logo-img"
          />
        </Link>

        {/* Right Section: Nav Links + Language Switch / Mobile Menu Pill */}
        <div className="nav__right">
          <div className="nav__links">
            <TextRollLink
              to={`/${currentLang}/works`}
              label="ALL WORKS"
              isActive={isWorks}
            />
            <TextRollLink
              to={`/${currentLang}/about-us`}
              label="ABOUT US"
              isActive={isAbout}
              onMouseEnter={prefetchAbout}
            />
            <TextRollLink
              to={`/${currentLang}/contacts`}
              label="CONTACT"
              isActive={isContacts}
            />
          </div>

          <SocialIcons />

          <button
            type="button"
            className="nav__menu-pill"
            onClick={() => setIsMenuOpen(true)}
            data-hover=""
          >
            <span style={{ display: 'inline-block', width: '6px', height: '6px', borderRadius: '50%', background: 'currentColor', marginRight: '6px' }} />
            MENU
          </button>
        </div>
      </nav>

      {/* Fullscreen Mobile Menu Overlay */}
      <div className={`mobile-overlay ${isMenuOpen ? 'is-open' : ''}`}>
        <div className="mobile-overlay__header">
          <Link
            to={`/${currentLang}`}
            className="nav__logo"
            onClick={() => setIsMenuOpen(false)}
            data-hover=""
          >
            <img
              src="/brand/Evakee_wordmark_2.svg"
              alt="evakee"
              height="20"
              style={{ display: 'block', height: '20px', width: 'auto' }}
              className="nav__logo-img"
            />
          </Link>
          <button
            type="button"
            className="nav__menu-pill mobile-overlay__close-pill"
            onClick={() => setIsMenuOpen(false)}
            data-hover=""
          >
            <span className="mobile-overlay__close-icon" aria-hidden="true">&times;</span>
            CLOSE
          </button>
        </div>

        <div className="mobile-overlay__links">
          <MobileMenuLink
            to={`/${currentLang}`}
            label="HOME"
            onClick={() => setIsMenuOpen(false)}
          />
          <MobileMenuLink
            to={`/${currentLang}/works`}
            label="ALL WORKS"
            onClick={() => setIsMenuOpen(false)}
          />
          <MobileMenuLink
            to={`/${currentLang}/about-us`}
            label="ABOUT US"
            onClick={() => setIsMenuOpen(false)}
          />
          <MobileMenuLink
            to={`/${currentLang}/contacts`}
            label="CONTACT"
            onClick={() => setIsMenuOpen(false)}
          />
        </div>

        <div className="mobile-overlay__footer">
          <a
            href="https://www.instagram.com/evakeeee/?hl=en"
            target="_blank"
            rel="noopener noreferrer"
            className="mobile-overlay__social-link"
            data-hover=""
          >
            Instagram
          </a>
          <a
            href="https://api.whatsapp.com/send/?phone=917387970031&text=Hi+I+came+across+your+work+and+I+am+interested+in+branding+services.+Can+we+discuss%3F&type=phone_number&app_absent=0"
            target="_blank"
            rel="noopener noreferrer"
            className="mobile-overlay__social-link"
            data-hover=""
          >
            WhatsApp
          </a>
        </div>
      </div>

      <main>
        <PageTransitionShell>{children}</PageTransitionShell>
      </main>
    </div>
  );
}
