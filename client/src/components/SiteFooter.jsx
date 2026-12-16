import React from 'react';
import { Link } from 'react-router-dom';

export default function SiteFooter({ currentLang = 'en', variant = 'dark' }) {
  const isIt = currentLang === 'it';

  return (
    <footer className={`studio-footer studio-footer--${variant}`}>
      <div className="studio-footer__inner">
        <div className="studio-footer__four-cols">
          {/* Col 1: Email, then Copyright & VAT */}
          <div className="studio-footer__col-1">
            <a
              href="mailto:contact@evakee.com"
              className="studio-footer__email"
              data-hover=""
            >
              {'contact@evakee.com'.split('').map((ch, idx) => (
                <span
                  key={idx}
                  className="footer-link-char"
                  style={{ '--i': idx }}
                >
                  <span className="char-top">{ch === ' ' ? '\u00A0' : ch}</span>
                  <span className="char-bot" aria-hidden="true">{ch === ' ' ? '\u00A0' : ch}</span>
                </span>
              ))}
            </a>

            <div className="studio-footer__legal-block">
              <p className="studio-footer__legal-copy">
                &copy; {new Date().getFullYear()} Evakee. All rights reserved.
              </p>
              {/* <p className="studio-footer__legal-vat">
                VAT ID 00000000000
              </p> */}
            </div>
          </div>

          {/* Col 2: Navigation Menu + Privacy */}
          <div className="studio-footer__col-2">
            <ul className="studio-footer__menu" aria-label="Footer menu">
              {[
                { to: `/${currentLang}`, label: isIt ? 'HOME' : 'HOME' },
                { to: `/${currentLang}/works`, label: isIt ? 'TUTTI I PROGETTI' : 'ALL WORKS' },
                { to: `/${currentLang}/about-us`, label: isIt ? 'ABOUT US' : 'ABOUT US' },
                // { to: `/${currentLang}/works?filter=BRANDING`, label: 'BRANDING' },
                // { to: `/${currentLang}/works?filter=DIGITAL`, label: 'WEB DESIGN' },
                { to: `/${currentLang}/contacts`, label: isIt ? 'CONTATTI' : 'CONTACT' },
              ].map((item, idx) => (
                <li key={idx} className="studio-footer__menu-item">
                  <Link to={item.to} className="studio-footer__menu-link" data-hover="">
                    {item.label.split('').map((ch, cIdx) => (
                      <span key={cIdx} className="footer-link-char" style={{ '--i': cIdx }}>
                        <span className="char-top">{ch === ' ' ? '\u00A0' : ch}</span>
                        <span className="char-bot" aria-hidden="true">{ch === ' ' ? '\u00A0' : ch}</span>
                      </span>
                    ))}
                  </Link>
                </li>
              ))}
            </ul>

            <div className="studio-footer__privacy-block">
              <span className="studio-footer__legal-link">
                Privacy &amp; Cookie Policy
              </span>
            </div>
          </div>

          {/* Col 3 & 4: Labels and Values */}
          <div className="studio-footer__col-3-4">
            {/* Block 1: FIND US */}
            <div className="studio-footer__info-row">
              <span className="studio-footer__label">
                {isIt ? 'DOVE TROVARCI' : 'FIND US'}
              </span>
              <div className="studio-footer__value">
                <p>Pune, Maharashtra</p>

              </div>
            </div>

            {/* Block 2: FOLLOW US */}
            <div className="studio-footer__info-row">
              <span className="studio-footer__label">
                {isIt ? 'SEGUICI' : 'FOLLOW US'}
              </span>
              <ul className="studio-footer__value-list">
                {[
                  { href: 'https://www.instagram.com/evakeeee/?hl=en', label: 'Instagram' },
                  { href: 'https://www.linkedin.com/company/evakee-branding-studio/home/', label: 'LinkedIn' },
                ].map((soc, sIdx) => (
                  <li key={sIdx}>
                    <a
                      href={soc.href}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="studio-footer__meta-link"
                      data-hover=""
                    >
                      {soc.label.split('').map((ch, cIdx) => (
                        <span key={cIdx} className="footer-link-char" style={{ '--i': cIdx }}>
                          <span className="char-top">{ch}</span>
                          <span className="char-bot" aria-hidden="true">{ch}</span>
                        </span>
                      ))}
                    </a>
                  </li>
                ))}
              </ul>
            </div>

            {/* Block 3: MORE EVAKEE */}
            <div className="studio-footer__info-row">
              <span className="studio-footer__label">
                MORE EVAKEE
              </span>
              <ul className="studio-footer__value-list">
                {[
                  { href: 'https://www.behance.net/evakee', label: 'Behance' },
                  // { href: 'https://dribbble.com', label: 'Dribbble' },
                ].map((soc, sIdx) => (
                  <li key={sIdx}>
                    <a
                      href={soc.href}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="studio-footer__meta-link"
                      data-hover=""
                    >
                      {soc.label.split('').map((ch, cIdx) => (
                        <span key={cIdx} className="footer-link-char" style={{ '--i': cIdx }}>
                          <span className="char-top">{ch}</span>
                          <span className="char-bot" aria-hidden="true">{ch}</span>
                        </span>
                      ))}
                    </a>
                  </li>
                ))}
              </ul>
            </div>
          </div>
        </div>

        {/* Big Bottom Wordmark */}
        <div className="studio-footer__logo">
          <img
            src="/brand/Asset 4@4x1.png"
            alt="evakee"
            className="studio-footer__wordmark-svg"
          />
        </div>
      </div>
    </footer>
  );
}

