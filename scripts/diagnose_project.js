const { chromium } = require('playwright');
const path = require('path');

async function testProjectPage() {
  const browser = await chromium.launch({
    headless: false,
    args: [
      '--use-gl=angle',
      '--use-angle=swiftshader',
      '--enable-unsafe-swiftshader',
      '--ignore-gpu-blocklist',
      '--enable-webgl',
    ],
  });

  const context = await browser.newContext({
    viewport: { width: 1440, height: 900 },
  });

  const page = await context.newPage();

  page.on('console', msg => {
    console.log(`[BROWSER ${msg.type().toUpperCase()}]:`, msg.text());
  });
  page.on('pageerror', err => {
    console.error('[PAGE ERROR]:', err);
  });

  console.log('Navigating to http://localhost:5173/en/projects/aura-spatial-identity ...');
  await page.goto('http://localhost:5173/en/projects/aura-spatial-identity', {
    waitUntil: 'networkidle',
    timeout: 30000,
  });

  await page.waitForTimeout(1000);

  // Take screenshot at scroll 0
  await page.screenshot({ path: path.resolve(__dirname, '../analysis/diag_scroll_0_before.png') });
  console.log('Saved diag_scroll_0_before.png');

  // Check state of elements and canvas
  const diagData = await page.evaluate(() => {
    const canvas = document.querySelector('.project-webgl-canvas');
    const heroImg = document.querySelector('.hero__panel img');
    const heroWrap = document.querySelector('.hero__panel .project-media-wrapper');
    const canvasStyle = canvas ? window.getComputedStyle(canvas) : null;
    const heroWrapStyle = heroWrap ? window.getComputedStyle(heroWrap) : null;
    const heroImgStyle = heroImg ? window.getComputedStyle(heroImg) : null;

    return {
      hasCanvas: !!canvas,
      canvasZIndex: canvasStyle?.zIndex,
      canvasWidth: canvas?.width,
      canvasHeight: canvas?.height,
      heroWrapBg: heroWrapStyle?.background,
      heroWrapOpacity: heroWrapStyle?.opacity,
      heroImgOpacity: heroImgStyle?.opacity,
      heroImgSrc: heroImg?.src,
      heroImgComplete: heroImg?.complete,
      heroImgNaturalWidth: heroImg?.naturalWidth,
    };
  });
  console.log('DOM & Canvas Diagnostic:', diagData);

  // Poll 100ms logs for 1 second during fast scroll
  console.log('Starting fast scroll simulation...');
  const logs = [];
  const logInterval = setInterval(async () => {
    try {
      const state = await page.evaluate(() => {
        return window.__webglDebugState || { message: 'no __webglDebugState found' };
      });
      logs.push(state);
    } catch (e) {}
  }, 100);

  for (let i = 0; i < 10; i++) {
    await page.mouse.wheel(0, 200);
    await page.waitForTimeout(100);
  }

  clearInterval(logInterval);

  await page.screenshot({ path: path.resolve(__dirname, '../analysis/diag_scroll_mid_before.png') });
  console.log('Saved diag_scroll_mid_before.png');
  console.log('Logged frames:', JSON.stringify(logs.slice(-5), null, 2));

  await page.close();
  await context.close();
  await browser.close();
}

testProjectPage().catch(err => {
  console.error(err);
  process.exit(1);
});

