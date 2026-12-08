const { chromium } = require('playwright');
const fs = require('fs');
const path = require('path');

const outDir = path.resolve(__dirname, '../analysis/reference');
if (!fs.existsSync(outDir)) {
  fs.mkdirSync(outDir, { recursive: true });
}

const args = [
  '--use-gl=angle',
  '--use-angle=swiftshader',
  '--enable-unsafe-swiftshader',
  '--ignore-gpu-blocklist',
  '--enable-webgl'
];

async function measureLayout(page) {
  return await page.evaluate(() => {
    const results = [];
    const elements = document.querySelectorAll('h1, h2, p, img, [class*="meta"], [class*="info"], [class*="next"], [class*="footer"], footer, section');
    
    // Also include specific targets
    elements.forEach(el => {
      const rect = el.getBoundingClientRect();
      const style = window.getComputedStyle(el);
      const text = (el.innerText || el.alt || '').replace(/\s+/g, ' ').trim().slice(0, 30);
      
      const item = {
        tag: el.tagName.toLowerCase(),
        className: el.className || '',
        text: text,
        x: Math.round(rect.left + window.scrollX),
        y: Math.round(rect.top + window.scrollY),
        width: Math.round(rect.width),
        height: Math.round(rect.height),
        aspectRatio: rect.height ? (rect.width / rect.height).toFixed(3) : 0,
        fontSize: style.fontSize,
        fontWeight: style.fontWeight,
        letterSpacing: style.letterSpacing,
        lineHeight: style.lineHeight,
        color: style.color,
        marginTop: style.marginTop,
        marginBottom: style.marginBottom,
        gap: style.gap
      };

      if (style.display === 'grid' || style.display === 'flex' || el.querySelector('img')) {
        item.gridTemplateColumns = style.gridTemplateColumns;
        item.columnGap = style.columnGap;
        item.rowGap = style.rowGap;
        item.display = style.display;
      }
      
      results.push(item);
    });

    return results;
  });
}

async function captureViewport(w, h, isMobile, hasTouch) {
  console.log(`Starting capture for ${w}x${h}...`);
  const browser = await chromium.launch({
    headless: false,
    args: args
  });

  const recordDir = path.join(outDir, `temp_rec_${w}`);
  if (!fs.existsSync(recordDir)) fs.mkdirSync(recordDir, { recursive: true });

  const context = await browser.newContext({
    viewport: { width: w, height: h },
    isMobile: isMobile,
    hasTouch: hasTouch,
    recordVideo: {
      dir: recordDir,
      size: { width: w, height: h }
    }
  });

  const page = await context.newPage();
  
  // 1. Load the page, wait for network idle + 6s
  await page.goto('https://k95.it/en/projects/ortigia-design', { waitUntil: 'networkidle', timeout: 90000 });
  await page.waitForTimeout(6000);

  // Scroll slowly to the bottom and back to force lazy-loaded images, then scroll to top.
  const scrollHeight = await page.evaluate(() => document.body.scrollHeight);
  const steps = 15;
  for (let i = 1; i <= steps; i++) {
    await page.evaluate((y) => window.scrollTo(0, y), (scrollHeight / steps) * i);
    await page.waitForTimeout(300);
  }
  await page.waitForTimeout(1000);
  for (let i = steps; i >= 0; i--) {
    await page.evaluate((y) => window.scrollTo(0, y), (scrollHeight / steps) * i);
    await page.waitForTimeout(200);
  }
  await page.waitForTimeout(1000);

  // 2. Screenshots: project_{w}_full.png and step screenshots
  await page.screenshot({ path: path.join(outDir, `project_${w}_full.png`), fullPage: true });

  const totalHeight = await page.evaluate(() => Math.max(document.body.scrollHeight, document.documentElement.scrollHeight));
  let stepIndex = 1;
  for (let curY = 0; curY < totalHeight; curY += h) {
    await page.evaluate((y) => window.scrollTo(0, y), curY);
    await page.waitForTimeout(300);
    const stepName = `project_${w}_s${String(stepIndex).padStart(2, '0')}.png`;
    await page.screenshot({ path: path.join(outDir, stepName) });
    stepIndex++;
  }

  // 4. MEASURE exact layout
  await page.evaluate(() => window.scrollTo(0, 0));
  await page.waitForTimeout(500);
  const layoutData = await measureLayout(page);
  fs.writeFileSync(path.join(outDir, `project_layout_${w}.json`), JSON.stringify(layoutData, null, 2));

  // 3. 25s slow scroll video with hovers
  const startTime = Date.now();
  const targetDuration = 25000;
  
  // Scroll down smoothly
  const totalScrollDownSteps = 60;
  for (let i = 1; i <= totalScrollDownSteps; i++) {
    const y = (totalHeight / totalScrollDownSteps) * i;
    await page.evaluate((top) => window.scrollTo(0, top), y);
    await page.waitForTimeout(200);
    
    // 3 mouse hovers over images (desktop only)
    if (!isMobile && (i === 15 || i === 30 || i === 45)) {
      const imgs = await page.$$('img');
      if (imgs.length > 0) {
        const targetImg = imgs[Math.min(imgs.length - 1, i === 15 ? 0 : (i === 30 ? 1 : 2))];
        try {
          await targetImg.hover({ timeout: 1000 });
          await page.waitForTimeout(600);
        } catch(e) {}
      }
    }
  }

  // Scroll back up 30%
  const backTarget = totalHeight * 0.7;
  const backSteps = 20;
  for (let i = 1; i <= backSteps; i++) {
    const y = totalHeight - ((totalHeight - backTarget) / backSteps) * i;
    await page.evaluate((top) => window.scrollTo(0, top), y);
    await page.waitForTimeout(150);
  }

  const elapsed = Date.now() - startTime;
  if (elapsed < targetDuration) {
    await page.waitForTimeout(targetDuration - elapsed);
  }

  await page.close();
  await context.close();
  await browser.close();

  // Rename recorded video
  const files = fs.readdirSync(recordDir);
  const videoFile = files.find(f => f.endsWith('.webm'));
  if (videoFile) {
    fs.renameSync(path.join(recordDir, videoFile), path.join(outDir, `project_${w}.webm`));
    fs.rmdirSync(recordDir, { recursive: true });
  }
}

async function recordTransitions() {
  console.log('Recording project_enter_1440.webm...');
  const browser = await chromium.launch({
    headless: false,
    args: args
  });

  const recordDir = path.join(outDir, 'temp_rec_trans');
  if (!fs.existsSync(recordDir)) fs.mkdirSync(recordDir, { recursive: true });

  const context = await browser.newContext({
    viewport: { width: 1440, height: 900 },
    recordVideo: {
      dir: recordDir,
      size: { width: 1440, height: 900 }
    }
  });

  const page = await context.newPage();
  await page.goto('https://k95.it/en/works', { waitUntil: 'networkidle', timeout: 90000 });
  await page.waitForTimeout(3000);

  // Click first card / link
  const card = await page.$('a[href*="/projects/"], canvas');
  if (card) {
    await card.click();
  } else {
    // fallback click on center
    await page.mouse.click(720, 450);
  }
  await page.waitForTimeout(6000);

  await page.close();
  await context.close();

  const files = fs.readdirSync(recordDir);
  const videoFile = files.find(f => f.endsWith('.webm'));
  if (videoFile) {
    fs.renameSync(path.join(recordDir, videoFile), path.join(outDir, 'project_enter_1440.webm'));
  }

  console.log('Recording project_next_1440.webm...');
  const contextNext = await browser.newContext({
    viewport: { width: 1440, height: 900 },
    recordVideo: {
      dir: recordDir,
      size: { width: 1440, height: 900 }
    }
  });

  const pageNext = await contextNext.newPage();
  await pageNext.goto('https://k95.it/en/projects/ortigia-design', { waitUntil: 'networkidle', timeout: 90000 });
  await pageNext.waitForTimeout(4000);

  // Scroll to bottom
  await pageNext.evaluate(() => window.scrollTo(0, document.body.scrollHeight));
  await pageNext.waitForTimeout(2000);

  // Find next project link or "View" button
  const nextBtn = await pageNext.$('a[href*="/projects/"], [class*="next"] a, text="View", text="VIEW"');
  if (nextBtn) {
    await nextBtn.hover();
    await pageNext.waitForTimeout(1000);
    await nextBtn.click();
  } else {
    await pageNext.mouse.click(720, 800);
  }
  await pageNext.waitForTimeout(6000);

  await pageNext.close();
  await contextNext.close();
  await browser.close();

  const filesNext = fs.readdirSync(recordDir);
  const videoNext = filesNext.find(f => f.endsWith('.webm'));
  if (videoNext) {
    fs.renameSync(path.join(recordDir, videoNext), path.join(outDir, 'project_next_1440.webm'));
  }
  fs.rmdirSync(recordDir, { recursive: true });
}

async function run() {
  await captureViewport(1440, 900, false, false);
  await captureViewport(390, 844, true, true);
  await recordTransitions();
  console.log('ALL CAPTURES COMPLETED');
}

run().catch(err => {
  console.error(err);
  process.exit(1);
});

