const { chromium } = require('playwright');
const path = require('path');

async function takeScreenshots() {
  const browser = await chromium.launch({
    headless: true,
    args: ['--no-sandbox', '--disable-setuid-sandbox']
  });

  // Desktop 1440x900
  const contextDesk = await browser.newContext({
    viewport: { width: 1440, height: 900 },
  });
  const pageDesk = await contextDesk.newPage();
  await pageDesk.goto('http://localhost:5173/en/projects/aura-spatial-identity', { waitUntil: 'networkidle', timeout: 30000 });
  await pageDesk.waitForTimeout(2000);
  await pageDesk.screenshot({ path: path.resolve(__dirname, '../analysis/project_desktop_1440.png'), fullPage: false });
  await contextDesk.close();

  // Phone 390x844
  const contextPhone = await browser.newContext({
    viewport: { width: 390, height: 844 },
    isMobile: true,
    hasTouch: true,
  });
  const pagePhone = await contextPhone.newPage();
  await pagePhone.goto('http://localhost:5173/en/projects/aura-spatial-identity', { waitUntil: 'networkidle', timeout: 30000 });
  await pagePhone.waitForTimeout(2000);
  await pagePhone.screenshot({ path: path.resolve(__dirname, '../analysis/project_phone_390.png'), fullPage: false });
  await contextPhone.close();

  await browser.close();
  console.log('Screenshots saved: project_desktop_1440.png and project_phone_390.png');
}

takeScreenshots().catch(err => {
  console.error(err);
  process.exit(1);
});

