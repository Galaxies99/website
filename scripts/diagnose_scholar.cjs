// One normal Chrome navigation; no retries, custom user agent, proxies or cookies.
const fs = require('node:fs');
const { chromium } = require('../.cache/scholar-browser/node_modules/playwright');
const url = 'https://scholar.google.com/citations?user=Kyio_RAAAAAJ&hl=en&cstart=0&pagesize=100';

(async () => {
  const browser = await chromium.launch({ channel: 'chrome', headless: true });
  try {
    const page = await browser.newPage();
    const response = await page.goto(url, { waitUntil: 'domcontentloaded', timeout: 30000 });
    const result = { status: response.status(), url: page.url(), title: await page.title() };
    const body = await page.content();
    result.profileFound = await page.locator('#gsc_prf_in').count() === 1;
    if (result.status === 200 && result.profileFound) {
      fs.writeFileSync('.cache/browser-profile.html', body);
    } else {
      result.excerpt = (await page.locator('body').innerText()).replace(/\s+/g, ' ').slice(0, 350);
    }
    console.log(`::notice::Chrome result: ${JSON.stringify(result).replaceAll('%', '%25')}`);
  } finally {
    await browser.close();
  }
})().catch(error => { console.error(error); process.exitCode = 1; });
