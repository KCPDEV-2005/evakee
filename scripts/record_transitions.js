const { chromium } = require('playwright');
const fs = require('fs');
const path = require('path');

const outDir = path.resolve(__dirname, '../analysis/reference');
const args = [
  '--use-gl=angle',
  '--use-angle=swiftshader',
  '--enable-unsafe-swiftshader',
  '--ignore-gpu-blocklist',
  '--enable-webgl'
];

async function recordTransitions() {
  console.log('Recording project_enter_1440.webm...');
  const browser = await chromium.launch({
    headless: false,
    args: args
  });

  const recordDirEnter = path.join(outDir, 'temp_rec_enter');
  if (fs.existsSync(recordDirEnter)) fs.rmSync(recordDirEnter, { recursive: true, force: true });
  fs.mkdirSync(recordDirEnter, { recursive: true });

  const contextEnter = await browser.newContext({
    viewport: { width: 1440, height: 900 },
    recordVideo: {
      dir: recordDirEnter,
      size: { width: 1440, height: 900 }
    }
  });

  const page = await contextEnter.newPage();
  await page.goto('https://k95.it/en/works', { waitUntil: 'networkidle', timeout: 90000 });
  await page.waitForTimeout(4000);

  // Click on the center/first card on canvas
  // On works page, cards are 3D WebGL objects on the canvas; clicking near center triggers navigation
  await page.mouse.move(720, 450);
  await page.waitForTimeout(500);
  await page.mouse.click(720, 450);
  
  // Wait 6s of the transition
  await page.waitForTimeout(6000);

  await page.close();
  await contextEnter.close();

  const filesEnter = fs.readdirSync(recordDirEnter);
  const videoEnter = filesEnter.find(f => f.endsWith('.webm'));
  if (videoEnter) {
    fs.renameSync(path.join(recordDirEnter, videoEnter), path.join(outDir, 'project_enter_1440.webm'));
  }
  fs.rmSync(recordDirEnter, { recursive: true, force: true });

  console.log('Recording project_next_1440.webm...');
  const recordDirNext = path.join(outDir, 'temp_rec_next');
  if (fs.existsSync(recordDirNext)) fs.rmSync(recordDirNext, { recursive: true, force: true });
  fs.mkdirSync(recordDirNext, { recursive: true });

  const contextNext = await browser.newContext({
    viewport: { width: 1440, height: 900 },
    recordVideo: {
      dir: recordDirNext,
      size: { width: 1440, height: 900 }
    }
  });

  const pageNext = await contextNext.newPage();
  await pageNext.goto('https://k95.it/en/projects/ortigia-design', { waitUntil: 'networkidle', timeout: 90000 });
  await pageNext.waitForTimeout(4000);

  // Scroll to bottom
  await pageNext.evaluate(() => window.scrollTo(0, document.body.scrollHeight));
  await pageNext.waitForTimeout(2000);

  // Look for next project link or text or button
  const nextTarget = await pageNext.$('a[href*="/projects/"]:not([href*="ortigia-design"]), .next-project, [class*="next"] a');
  if (nextTarget) {
    try {
      await nextTarget.hover({ force: true });
      await pageNext.waitForTimeout(1000);
      await nextTarget.click({ force: true });
    } catch (e) {
      console.log('Fallback click for next project');
      await pageNext.mouse.click(720, 750);
    }
  } else {
    // Click bottom area
    await pageNext.mouse.move(720, 750);
    await pageNext.waitForTimeout(500);
    await pageNext.mouse.click(720, 750);
  }
  
  // Record 6s
  await pageNext.waitForTimeout(6000);

  await pageNext.close();
  await contextNext.close();
  await browser.close();

  const filesNext = fs.readdirSync(recordDirNext);
  const videoNext = filesNext.find(f => f.endsWith('.webm'));
  if (videoNext) {
    fs.renameSync(path.join(recordDirNext, videoNext), path.join(outDir, 'project_next_1440.webm'));
  }
  fs.rmSync(recordDirNext, { recursive: true, force: true });

  // Clean up any old temp dir
  const oldTemp = path.join(outDir, 'temp_rec_trans');
  if (fs.existsSync(oldTemp)) fs.rmSync(oldTemp, { recursive: true, force: true });

  console.log('TRANSITIONS DONE');
}

recordTransitions().catch(err => {
  console.error(err);
  process.exit(1);
});

