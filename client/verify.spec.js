const { test, expect } = require('@playwright/test');

test('verify canvas count and scroll bend/split', async ({ page }) => {
  test.setTimeout(90000);

  const getCanvases = async () => {
    return await page.evaluate(() => {
      const canvases = Array.from(document.querySelectorAll('canvas'));
      return canvases.map(c => ({
        scene: c.getAttribute('data-scene') || 'none',
        className: c.className,
        width: c.width,
        height: c.height,
        clientW: c.clientWidth,
        clientH: c.clientHeight,
        display: window.getComputedStyle(c).display,
        opacity: window.getComputedStyle(c).opacity
      }));
    });
  };

  const measureScrollBend = async () => {
    await page.mouse.move(720, 450);
    let peakBend = 0;
    let peakSplit = 0;

    for (let i = 0; i < 12; i++) {
      await page.mouse.wheel(0, 350);
      await page.waitForTimeout(50);
      const state = await page.evaluate(() => window.__webglDebugState);
      if (state && state.planes) {
        state.planes.forEach(p => {
          if (Math.abs(p.uBend) > Math.abs(peakBend)) peakBend = p.uBend;
          if (Math.abs(p.uSplit) > Math.abs(peakSplit)) peakSplit = p.uSplit;
        });
      }
    }
    return { peakBend: parseFloat(peakBend.toFixed(4)), peakSplit: parseFloat(peakSplit.toFixed(5)) };
  };

  console.log('=== STARTING 3-ROUND VERIFICATION ===');

  for (let r = 1; r <= 3; r++) {
    console.log(`\n================ ROUND ${r} ================`);

    // 1. Home
    await page.goto('http://localhost:4173/en', { waitUntil: 'networkidle' });
    await page.waitForTimeout(600);
    const homeCanvases = await getCanvases();
    console.log(`Round ${r} Arrival: HOME | count: ${homeCanvases.length}`, homeCanvases.map(c => `[scene=${c.scene} size=${c.width}x${c.height}]`).join(', '));
    expect(homeCanvases.length).toBeLessThanOrEqual(2);

    // 2. Client-side navigate to project from home (clicking card or navigate)
    const firstSlug = await page.evaluate(async () => {
      const res = await fetch('/api/projects?lang=en');
      const data = await res.json();
      return data[0]?.slug;
    });
    console.log(`Navigating to project: ${firstSlug}`);

    // Client-side navigate via window.history / react router
    await page.evaluate((slug) => {
      window.history.pushState({}, '', `/en/projects/${slug}`);
      window.dispatchEvent(new PopStateEvent('popstate'));
    }, firstSlug);
    await page.waitForTimeout(1000);

    let proj1Canvases = await getCanvases();
    console.log(`Round ${r} Arrival: PROJECT 1 | count: ${proj1Canvases.length}`, proj1Canvases.map(c => `[scene=${c.scene} size=${c.width}x${c.height}]`).join(', '));
    expect(proj1Canvases.length).toBeLessThanOrEqual(2);

    const motionNav = await measureScrollBend();
    console.log(`Round ${r} PROJECT 1 Client-Nav Motion: peak uBend = ${motionNav.peakBend}, peak uSplit = ${motionNav.peakSplit}`);

    // Hard refresh project page and compare
    await page.reload({ waitUntil: 'networkidle' });
    await page.waitForTimeout(1000);
    const motionHard = await measureScrollBend();
    console.log(`Round ${r} PROJECT 1 Hard-Refresh Motion: peak uBend = ${motionHard.peakBend}, peak uSplit = ${motionHard.peakSplit}`);

    // Back to home
    await page.evaluate(() => {
      window.history.pushState({}, '', '/en');
      window.dispatchEvent(new PopStateEvent('popstate'));
    });
    await page.waitForTimeout(600);
    const homeBackCanvases = await getCanvases();
    console.log(`Round ${r} Arrival: BACK TO HOME | count: ${homeBackCanvases.length}`, homeBackCanvases.map(c => `[scene=${c.scene} size=${c.width}x${c.height}]`).join(', '));
    expect(homeBackCanvases.length).toBeLessThanOrEqual(2);

    // Another project
    const secondSlug = await page.evaluate(async () => {
      const res = await fetch('/api/projects?lang=en');
      const data = await res.json();
      return data[1]?.slug || data[0]?.slug;
    });
    await page.evaluate((slug) => {
      window.history.pushState({}, '', `/en/projects/${slug}`);
      window.dispatchEvent(new PopStateEvent('popstate'));
    }, secondSlug);
    await page.waitForTimeout(1000);
    let proj2Canvases = await getCanvases();
    console.log(`Round ${r} Arrival: PROJECT 2 | count: ${proj2Canvases.length}`, proj2Canvases.map(c => `[scene=${c.scene} size=${c.width}x${c.height}]`).join(', '));
    expect(proj2Canvases.length).toBeLessThanOrEqual(2);

    // Back, then Works and a project
    await page.evaluate(() => {
      window.history.pushState({}, '', '/en/works');
      window.dispatchEvent(new PopStateEvent('popstate'));
    });
    await page.waitForTimeout(600);
    let worksCanvases = await getCanvases();
    console.log(`Round ${r} Arrival: WORKS | count: ${worksCanvases.length}`, worksCanvases.map(c => `[scene=${c.scene} size=${c.width}x${c.height}]`).join(', '));
    expect(worksCanvases.length).toBeLessThanOrEqual(2);

    await page.evaluate((slug) => {
      window.history.pushState({}, '', `/en/projects/${slug}`);
      window.dispatchEvent(new PopStateEvent('popstate'));
    }, firstSlug);
    await page.waitForTimeout(1000);
    let projFromWorksCanvases = await getCanvases();
    console.log(`Round ${r} Arrival: PROJECT FROM WORKS | count: ${projFromWorksCanvases.length}`, projFromWorksCanvases.map(c => `[scene=${c.scene} size=${c.width}x${c.height}]`).join(', '));
    expect(projFromWorksCanvases.length).toBeLessThanOrEqual(2);
  }
});
