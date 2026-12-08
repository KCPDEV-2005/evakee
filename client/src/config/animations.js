/**
 * Central animation configuration
 * Measured and matched directly from reference bundle analysis
 */

// Parse ?slow=N multiplier from URL if present
const getSlowMultiplier = () => {
  if (typeof window === 'undefined') return 1;
  const match = window.location.search.match(/[?&]slow=([0-9.]+)/);
  return match ? parseFloat(match[1]) || 1 : 1;
};

export const TIME_SCALE = getSlowMultiplier();

export const PAGE_TRANSITION = {
  exitDuration: 0.45 * TIME_SCALE,
  exitEase: 'power2.in',
  exitY: -24,
  enterDuration: 0.5 * TIME_SCALE,
  enterEase: 'power2.out',
  gapDuration: 0.15 * TIME_SCALE,
  reducedDuration: 0.25 * TIME_SCALE,
};

export const REVEAL = {
  titleDuration: 0.9 * TIME_SCALE,
  titleEase: 'expo.out',
  titleStagger: 0.07 * TIME_SCALE,
  titleDelay: 0.1 * TIME_SCALE,
  contentDuration: 0.7 * TIME_SCALE,
  contentEase: 'power3.out',
  contentStagger: 0.08 * TIME_SCALE,
  contentY: 24,
  graphicsScaleFrom: 0.9,
};

export const WORKS_TO_PROJECT = {
  driftDuration: 0.5 * TIME_SCALE,
  driftEase: 'power2.out',
  cardsFadeDuration: 0.7 * TIME_SCALE,
  cardsFadeEase: 'power2.inOut',
  cardsStagger: 0.03 * TIME_SCALE,
  emptyBlueBeat: 0.25 * TIME_SCALE,
  titleDuration: 0.8 * TIME_SCALE,
  titleEase: 'expo.out',
  titleStagger: 0.1 * TIME_SCALE,
  yearY: 16,
  heroDelayAfterTitle: 0.3 * TIME_SCALE,
  heroDuration: 1.1 * TIME_SCALE,
  heroEase: 'power3.out',
  heroScaleFrom: 1.15,
  backHeroFadeDuration: 0.4 * TIME_SCALE,
  backGridDuration: 0.7 * TIME_SCALE,
  backGridStagger: 0.04 * TIME_SCALE,
  backGridEase: 'power2.out',
  reducedDuration: 0.25 * TIME_SCALE,
};

export const NEXT_PROJECT = {
  fadeOutDuration: 0.5 * TIME_SCALE,
  fadeOutEase: 'power2.inOut',
  coverMoveDuration: 1.2 * TIME_SCALE,
  coverMoveEase: 'power3.inOut',
  titleDelay: 0.35 * TIME_SCALE,
  titleDuration: 0.7 * TIME_SCALE,
  titleEase: 'expo.out',
  galleryRevealDuration: 0.7 * TIME_SCALE,
  galleryRevealEase: 'power3.out',
  galleryStagger: 0.08 * TIME_SCALE,
  directFadeDuration: 0.25 * TIME_SCALE,
};

export const BEND_MODEL = 'k95'; // 'k95' | 'legacy'

export const GALLERY_BEND = {
  V_MAX: 32.0,         // calibrate with window.__peakVelocity.max during a hard flick
  SMOOTHING: 0.1,      // framerate-independent decay; eases to 0 in ~0.5 s after stop
  BEND_X: 0.05,        // max horizontal scale delta per side at full speed (5% at screen edges)
  SEGMENTS_X: 16,
  SEGMENTS_Y: 48,      // ≥48 vertical segments for smooth parabola — no faceting
};

export const ANIMATIONS = {
  lenis: {
    lerp: 0.05,
    smoothWheel: true,
    wheelMultiplier: 1,
    touchMultiplier: 1,
    syncTouch: true,
    syncTouchLerp: 0.05,
  },
  easings: {
    expoOut: 'expo.out',
    expoInOut: 'expo.inOut',
    power2Out: 'power2.out',
    bezierPill: 'cubic-bezier(0.22, 1, 0.36, 1)',
    bezierNav: 'cubic-bezier(0.4, 0, 0.2, 1)',
    bezierMenuChar: 'cubic-bezier(0.4, 0, 0.2, 1)',
    bezierActiveDotEnter: 'cubic-bezier(0.22, 1, 0.36, 1)',
    bezierActiveDotExit: 'cubic-bezier(0.4, 0, 0.2, 1)',
  },
  nav: {
    charRollDuration: '0.35s',
    charRollStaggerMs: 40,
    activeDotEnter: '0.26s cubic-bezier(0.22, 1, 0.36, 1)',
    activeDotExit: '0.5s cubic-bezier(0.4, 0, 0.2, 1)',
  },
  mobileMenu: {
    charDuration: '0.6s',
    charStaggerMs: 40,
    charBaseDelayS: 0.15,
  },
  togglePill: {
    slideDuration: '0.42s',
    slideEasing: 'cubic-bezier(0.22, 1, 0.36, 1)',
    btnColorDuration: '0.22s',
    fadeIn: '0.7s ease 0.15s',
  },
  footer: {
    revealDuration: 1.0,
    revealEase: 'expo.out',
    stagger: 0.05,
    triggerStart: 'top 85%',
  },
  cursor: {
    lerp: 0.18,
    transitionDuration: '0.3s',
  },
  bootLoader: {
    counterDurationMs: 2200,
    patchDurationS: 1.0,
    patchEase: 'expo.inOut',
    fadeDurationS: 0.9,
    fadeEasing: 'cubic-bezier(0.22, 1, 0.36, 1)',
    fadeBlur: '28px',
  },
  works: {
    entranceDurationMs: 900,
    entranceDelayRandomSpanMs: 1200,
    mobileMountDelayMs: 1200,
    scrollLerp: 0.08,
    bendMultiplier: 13.5,
    bendMaxClamp: 0.34,
    bendSmoothing: 0.12,
    bendFloorFr: 0.60,
    hoverBendLift: 0.55,
    gridParallaxRatio: 0.18,
    viewSwitchDurationS: 0.56,
    viewSwitchDelayS: 0.4,
    previewRevealDurationS: 0.65,
    previewRevealDelayS: 0.8,
  },
  project: {
    titleDuration: 1.05,
    titleDelay: 0.5,
    titleLineStagger: 0.085,
    titleEase: 'expo.out',
    titleStart: 'top bottom',

    metaDuration: 1.05,
    metaDelay: 0.5,
    metaY: 24,
    metaEase: 'expo.out',
    metaStart: 'top bottom',

    infoDuration: 1.05,
    infoY: 24,
    infoStart: 'top 92%',
    infoClipFrom: 'inset(0 0 100% 0)',
    infoClipTo: 'inset(0 0 0% 0)',
    infoEase: 'expo.out',

    clipDuration: 1.2,
    clipEase: 'expo.out',
    clipInnerScaleFrom: 1.5,
    clipInnerScaleTo: 1.0,
    clipScaleDuration: 2.0,
    clipTriggerStart: 'top 88%',

    parallaxY: [60, 200, 340],
    parallaxTriggerStart: 'top bottom',
    parallaxTriggerEnd: 'center center',

    heroExpandDuration: 1.5,
    heroExpandEase: 'expo.inOut',
    nextTransitionDuration: 1.5,
    nextTransitionEase: 'expo.inOut',
    pageFadeOutDuration: 0.35,
    pageFadeOutEase: 'power2.out',

    // WebGL Gallery Bend & Split Motion
    velocityDivisor: 40.0,
    velocitySmoothing: 0.1,
    bendMultiplier: 0.07,
    splitMultiplier: 0.004,
    revealDuration: 1.2,
    revealEase: 'expo.out',
    scaleDuration: 2.0,
    scaleEase: 'expo.out',
    scaleFrom: 1.5,
    scaleTo: 1.0,
    revealTriggerStart: 'top 88%',
  },
  transition: {
    // Flight - smooth and matching reference pace
    flightDuration:  1.05,        // seconds
    flightEase:      'power2.inOut',
    navigateDelayMs: 400,         // ms after click to call navigate() — page mounts mid-flight

    // Target rect (fallback before hero mounts)
    targetWidthFrac: 0.30,        // 30 % of viewport width
    defaultAspect:   0.737,       // height = width / aspect

    // Overshoot — gentle width bump peaked at p ≈ 0.62
    overshootAmt:    0.03,        // subtle bump for ultra-smooth buttery feel

    // Bend
    bendMax:  0.06,
    peakSpeed: 2.0,

    // RGB split (follows same envelope as bend)
    splitMax: 0.003,

    // Fade-out durations (other planes, symbol, UI pills)
    fadeOtherDuration: 0.45,
    fadeSymbolDuration: 0.70,

    // Title / year reveal (project page, starts 0.3s after landing, smooth 0.75s expo.out)
    titleDelay:    0.30,          // seconds after landing
    titleDuration: 0.75,          // silky smooth reveal
    titleEase:     'expo.out',
    titleScaleYFrom: 0.15,

    // Reduced motion
    reducedMotionDuration: 0.30,
  },
};

// Unified home → project open sequence configuration.
// Multiplied by PROJECT_OPEN.speed (default 1.0, higher = slower) and global TIME_SCALE (?slow=N).
const PROJECT_OPEN_SPEED = 1.0;
const OPEN_SCALE = PROJECT_OPEN_SPEED * TIME_SCALE;

export const PROJECT_OPEN = {
  speed: PROJECT_OPEN_SPEED,
  // Other cards fade: 0.5s power1.inOut, starting immediately
  fadeOtherDuration: 0.5 * OPEN_SCALE,
  fadeOtherEase: 'power1.inOut',
  fadeSymbolDuration: 0.70 * OPEN_SCALE,
  fadeSymbolEase: 'power2.out',

  // Travel: 1.4s power3.inOut, starting at 0.15s (total landing at 0.15 + 1.4 = 1.55s)
  travelDelay: 0.15 * OPEN_SCALE,
  travelDuration: 1.4 * OPEN_SCALE,
  travelEase: 'power3.inOut',

  // Mount/navigate delay mid/near end of flight
  navigateDelayMs: 900 * OPEN_SCALE,

  // Title and year: starts 0.35s after landing
  titleDelay: 0.35 * OPEN_SCALE,
  titleDuration: 0.75 * OPEN_SCALE,
  titleEase: 'expo.out',
  titleScaleYFrom: 0.15,

  // Target rect & visual envelopes (geometry & bend amounts unchanged)
  targetWidthFrac: 0.30,
  defaultAspect: 0.737,
  overshootAmt: 0.03,
  bendMax: 0.06,
  peakSpeed: 2.0,
  splitMax: 0.003,

  // Background grid fade after landing
  bgFadeDelay: 0 * OPEN_SCALE,
  bgFadeDuration: 0.6 * OPEN_SCALE,
  bgFadeEase: 'power2.out',

  // Reduced motion
  reducedMotionDuration: 0.30 * TIME_SCALE,
};

// Aliased for backward compatibility with existing imports
export const PROJECT_OPEN_STAGES = PROJECT_OPEN;

// About Page Configuration
export const ABOUT_PAGE = {
  showStats: true, // Toggle stats figures on/off
  openFirst: false, // Default false; when true, first FAQ item opens upon viewport enter
  processDimDuration: 0.4 * TIME_SCALE,
  processDimEase: 'power2.out',
};

// FAQ Accordion Animations
export const FAQ_ACCORDION = {
  // Height transition (grid-template-rows 0fr to 1fr)
  openDuration: 0.5 * TIME_SCALE,
  openEase: 'cubic-bezier(0.22, 1, 0.36, 1)', // close to power3.out

  closeDuration: 0.35 * TIME_SCALE,
  closeEase: 'cubic-bezier(0.4, 0, 0.2, 1)', // fast in-out decay

  // Content fade & translateY
  contentDuration: 0.4 * TIME_SCALE,
  contentDelay: 0.08 * TIME_SCALE,
  contentY: '8px',

  // Icon plus to minus rotation
  iconDuration: 0.35 * TIME_SCALE,
  iconEase: 'cubic-bezier(0.22, 1, 0.36, 1)',

  // Auto-scroll when open item extends beyond bottom of viewport
  scrollDuration: 0.6 * TIME_SCALE,
};

// Gallery Hover Slowdown Configuration
export const HOVER_SLOW = {
  scale: 0.2,          // idle spin speed multiplier when hovering a card (range: 0.05 - 0.6)
  easeIn: 0.45,        // seconds to decelerate to slow speed
  easeOut: 0.8,        // seconds to accelerate back to normal speed
  releaseDelay: 0.12,  // grace period in seconds before accelerating back
};
