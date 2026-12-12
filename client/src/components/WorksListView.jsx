import React, { useEffect, useRef, useState, useMemo } from 'react';
import { Link, useParams } from 'react-router-dom';
import { imageUrl } from '../config/api.js';

function splitGlyphs(text, maxLen) {
  const chars = Array.from(text || '');
  const len = Math.max((maxLen ?? chars.length) - 1, 1);
  return chars.map((ch, idx) => {
    const progress = Math.min(idx / len, 1);
    return {
      key: `${idx}-${ch}`,
      char: ch === ' ' ? '\u00A0' : ch,
      isSpace: ch === ' ',
      bias: progress * progress,
      tail: Math.pow(progress, 1.28),
      drag: Math.pow(progress, 1.85),
    };
  });
}

function clamp(val, min, max) {
  return Math.min(Math.max(val, min), max);
}

function lerp(a, b, t) {
  return a + (b - a) * t;
}

export default function WorksListView({ projects = [], onHoverProject }) {
  const { lang = 'en' } = useParams();
  const [activeProject, setActiveProject] = useState(projects[0] || null);
  const titlesTrackRef = useRef(null);
  const rowElements = useRef([]);

  // Loop only when there are enough projects (>= 7, matching K95); otherwise render 1 copy without repeating
  const shouldLoop = projects.length >= 7;
  const COPIES = shouldLoop ? 3 : 1;
  const MIDDLE_COPY = Math.floor(COPIES / 2);

  useEffect(() => {
    setActiveProject(projects[0] || null);
  }, [projects]);

  const maxTitleLength = useMemo(() => {
    let max = 1;
    projects.forEach((p) => {
      const len = Array.from(p.title || '').length;
      if (len > max) max = len;
    });
    return max;
  }, [projects]);

  // Repeated list items across COPIES for infinite seamless wrap
  const loopedItems = useMemo(() => {
    if (!projects.length) return [];
    const list = [];
    for (let c = 0; c < COPIES; c++) {
      projects.forEach((p, idx) => {
        list.push({
          ...p,
          copyIndex: c,
          sourceIndex: idx,
          loopKey: `${c}-${p.slug || idx}`,
          glyphs: splitGlyphs(p.title, maxTitleLength),
        });
      });
    }
    return list;
  }, [projects, maxTitleLength]);

  useEffect(() => {
    let animId;
    let te = 0; // accumulated scroll
    let I = 0;  // velocity impulse
    let b = 0;  // smoothed velocity for wave lag
    const count = projects.length;
    if (!count) return;

    let curves = loopedItems.map(() => ({ curveX: 0, curveY: 0, curveR: 0, opacity: 0.35 }));
    let lastTime = performance.now();
    let isTouching = false;
    let lastTouchY = 0;
    let lastTouchTime = performance.now();

    // ── Pre-computed layout cache (avoid getBoundingClientRect per frame) ──
    let K_stride = 60;
    let qe_firstTop = 0;
    let cachedContainerTop = 0; // container top relative to viewport at mount

    const measureLayout = () => {
      const row0 = rowElements.current[0];
      const row1 = rowElements.current[1];
      K_stride = row1 && row0
        ? Math.max(row1.offsetTop - row0.offsetTop, 1)
        : Math.max(row0?.offsetHeight || 60, 1);
      qe_firstTop = row0?.offsetTop || 0;
      cachedContainerTop = titlesTrackRef.current?.getBoundingClientRect().top || 0;
    };

    // measure once after first paint
    requestAnimationFrame(() => { requestAnimationFrame(measureLayout); });

    const handleResize = () => { measureLayout(); };
    window.addEventListener('resize', handleResize, { passive: true });

    const handleWheel = (e) => {
      e.preventDefault();
      // Lower multiplier + tighter cap = slower, more deliberate scroll
      I = clamp(I + e.deltaY * 0.14, -48, 48);
    };

    const handleTouchStart = (e) => {
      const touch = e.changedTouches[0];
      if (!touch) return;
      isTouching = true;
      lastTouchY = touch.clientY;
      lastTouchTime = performance.now();
      I = 0;
    };

    const handleTouchMove = (e) => {
      if (!isTouching) return;
      const touch = e.changedTouches[0];
      if (!touch) return;
      e.preventDefault();
      const now = performance.now();
      const dy = lastTouchY - touch.clientY;
      te += dy;
      const dtTouch = Math.max(now - lastTouchTime, 1);
      I = clamp((dy / dtTouch) * 7, -64, 64);
      lastTouchY = touch.clientY;
      lastTouchTime = now;
    };

    const handleTouchEnd = () => { isTouching = false; };

    window.addEventListener('wheel', handleWheel, { passive: false });
    window.addEventListener('touchstart', handleTouchStart, { passive: true });
    window.addEventListener('touchmove', handleTouchMove, { passive: false });
    window.addEventListener('touchend', handleTouchEnd, { passive: true });
    window.addEventListener('touchcancel', handleTouchEnd, { passive: true });

    const updatePhysics = (now) => {
      animId = requestAnimationFrame(updatePhysics);

      const dt = Math.min(now - lastTime, 40);
      lastTime = now;

      if (!isTouching) {
        te += I;
        I *= 0.955;  // slower decay = longer, smoother coast
        if (Math.abs(I) < 0.015) I = 0;
      }

      // Smooth velocity b for character curve lag
      // Slower lerp = b tracks I more gently → wave builds and fades smoothly
      const u = clamp(dt / 160, 0.06, 0.16);
      const P = clamp(dt / 180, 0.06, 0.14);
      b = lerp(b, I, u);

      if (!shouldLoop) {
        const maxTe = Math.max(0, (count - 1) * K_stride);
        if (te < 0) { te = 0; I = 0; }
        if (te > maxTe) { te = maxTe; I = 0; }
      }

      const singleSetH = count * K_stride;
      const f_mod = shouldLoop ? ((te % singleSetH) + singleSetH) % singleSetH : te;
      const g_mid = MIDDLE_COPY * count;

      // ── Track position: use cached layout, no getBoundingClientRect ──
      const P_pos = window.innerHeight * 0.5 - (qe_firstTop + g_mid * K_stride + K_stride * 0.5) - f_mod;

      if (titlesTrackRef.current) {
        titlesTrackRef.current.style.transform = `translate3d(0, ${P_pos.toFixed(2)}px, 0)`;
      }

      const centeredIdx = shouldLoop
        ? g_mid + Math.round(f_mod / K_stride)
        : clamp(Math.round(f_mod / K_stride), 0, count - 1);
      const centerScreen = window.innerHeight * 0.5;
      const reach = Math.max(window.innerHeight * 0.72, 1);

      // ── Per-row: derive screen position from P_pos + offsetTop (no reflow) ──
      const totalItems = rowElements.current.length;
      for (let idx = 0; idx < totalItems; idx++) {
        const el = rowElements.current[idx];
        if (!el) continue;

        // screen Y of this row's center = track top + row's offsetTop + K*0.5
        const rowScreenY = P_pos + el.offsetTop + K_stride * 0.5;
        const distFromCenter = Math.abs(rowScreenY - centerScreen);

        const curve = curves[idx] || (curves[idx] = { curveX: 0, curveY: 0, curveR: 0, opacity: 0.35 });

        const ot = 1 - clamp(distFromCenter / reach, 0, 0.18);
        const targetX = clamp(b * -0.26 * ot, -34, 34);   // ↑ more X sway
        const targetY = clamp(b * 1.05 * ot, -88, 88);    // ↑ more Y arc
        const targetR = clamp(b * 0.55 * ot, -46, 46);    // ↑ more rotation

        curve.curveX = lerp(curve.curveX, targetX, P);
        curve.curveY = lerp(curve.curveY, targetY, P);
        curve.curveR = lerp(curve.curveR, targetR, P);

        const targetOp = idx === centeredIdx ? 1.0 : 0.35;
        curve.opacity = lerp(curve.opacity, targetOp, 0.18);

        // Batch all CSS writes together (reads already done above)
        el.style.setProperty('--row-curve-x', `${curve.curveX.toFixed(2)}px`);
        el.style.setProperty('--row-curve-y', `${curve.curveY.toFixed(2)}px`);
        el.style.setProperty('--row-curve-r', `${curve.curveR.toFixed(3)}deg`);
        el.style.setProperty('--row-opacity', curve.opacity.toFixed(3));
      }

      const activeItem = loopedItems[centeredIdx];
      if (activeItem) {
        setActiveProject((prev) => (prev?._id === activeItem._id ? prev : activeItem));
      }
    };

    animId = requestAnimationFrame(updatePhysics);

    return () => {
      cancelAnimationFrame(animId);
      window.removeEventListener('wheel', handleWheel);
      window.removeEventListener('touchstart', handleTouchStart);
      window.removeEventListener('touchmove', handleTouchMove);
      window.removeEventListener('touchend', handleTouchEnd);
      window.removeEventListener('touchcancel', handleTouchEnd);
      window.removeEventListener('resize', handleResize);
    };
  }, [projects, loopedItems]);

  return (
    <section className="works-list">
      <div className="works-list__layout">
        <div
          ref={titlesTrackRef}
          className="works-list__titles"
          style={{ willChange: 'transform' }}
        >
          {loopedItems.map((item, idx) => (
            <Link
              key={item.loopKey}
              ref={(el) => (rowElements.current[idx] = el)}
              to={`/${lang}/projects/${item.slug}`}
              className="works-list__item"
              onMouseEnter={() => {
                setActiveProject(item);
                if (onHoverProject) onHoverProject(item);
              }}
              data-hover=""
            >
              <span className="works-list__title">
                {item.glyphs.map((g) => (
                  <span
                    key={g.key}
                    className={`works-list__char ${g.isSpace ? 'is-space' : ''}`}
                    style={{
                      '--char-bias': g.bias,
                      '--char-tail': g.tail,
                      '--char-drag': g.drag,
                    }}
                  >
                    {g.char}
                  </span>
                ))}
              </span>
            </Link>
          ))}
        </div>

        {/* Sticky Preview Shell */}
        <div className="works-list__preview" aria-hidden="true">
          <div className="works-list__preview-shell">
            <div className="works-list__preview-frame">
              {activeProject && (
                <img
                  src={imageUrl(activeProject.coverImage)}
                  alt={activeProject.title}
                  className="works-list__preview-image"
                />
              )}
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}
