const { chromium } = require('playwright');
const path = require('path');

async function testProjectPageAfterFix() {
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

  console.log('Navigating to http://localhost:5173/en/projects/aura-spatial-identity ...');
  await page.goto('http://localhost:5173/en/projects/aura-spatial-identity', {
    waitUntil: 'networkidle',
    timeout: 30000,
  });

  // Wait 2 seconds at scroll 0 for reveal animation to complete
  await page.waitForTimeout(2000);
  await page.screenshot({ path: path.resolve(__dirname, '../analysis/diag_scroll_0_after.png') });
  console.log('Saved diag_scroll_0_after.png');

  // Fast scroll and sample every 100ms
  console.log('Sampling fast scroll...');
  const samples = [];
  const poll = async () => {
    const s = await page.evaluate(() => window.__webglDebugState);
    if (s) samples.push(s);
  };

  for (let i = 0; i < 10; i++) {
    await page.mouse.wheel(0, 200);
    await poll();
    await page.waitForTimeout(100);
  }

  await page.screenshot({ path: path.resolve(__dirname, '../analysis/diag_scroll_mid_after.png') });
  console.log('Saved diag_scroll_mid_after.png');

  console.log('=== MID-SCROLL CHECK RESULTS ===');
  console.log('Sample count:', samples.length);
  if (samples.length) {
    const midSample = samples[Math.floor(samples.length / 2)];
    console.log('Mid-scroll sample:', JSON.stringify(midSample, null, 2));
  }

  await page.close();
  await context.close();
  await browser.close();
}

testProjectPageAfterFix().catch(err => {
  console.error(err);
  process.exit(1);
});

