import { chromium } from 'playwright';
import { mkdir } from 'node:fs/promises';
import assert from 'node:assert/strict';

// Capture only the static Pages demo. All requests are local fixtures.
const browser = await chromium.launch({ executablePath: process.env.CHROME_PATH || undefined });
try {
  await mkdir('screenshots', { recursive: true });
  const page = await browser.newPage({
    viewport: { width: 1344, height: 1150 },
    reducedMotion: 'reduce',
    timezoneId: 'Asia/Shanghai',
    locale: 'zh-CN',
  });
  const errors = [];
  page.on('pageerror', e => errors.push(e.message));
  await page.route('**/*', route => {
    const url = new URL(route.request().url());
    if (url.origin !== 'https://preview.invalid' || !/^\/(?:assets\/|$)/.test(url.pathname)) {
      errors.push('Unexpected request ' + url);
      return route.abort();
    }
    return route.fulfill({ path: url.pathname === '/' ? 'docs/index.html' : 'docs' + url.pathname });
  });
  await page.goto('https://preview.invalid/');
  await page.waitForSelector('.node-card.online');
  await page.waitForFunction(() => !document.querySelector('#boot'));
  async function phase(name, scene) {
    await page.evaluate(async ([name, scene]) => {
      document.querySelector('[data-mode="' + name + '"]').click();
      document.querySelector('[data-scene="' + scene + '"]').click();
      for (const selector of ['.sky-picture', '#bg-wallpaper']) {
        const image = new Image();
        image.src = getComputedStyle(document.querySelector(selector)).backgroundImage.slice(5, -2);
        await image.decode();
      }
      document.activeElement.blur();
      await document.fonts.ready;
    }, [name, scene]);
    await page.waitForTimeout(500);
  }
  const photo = name => page.screenshot({ path: 'screenshots/' + name + '.jpg', type: 'jpeg', quality: 90 });
  await phase('dusk', 2);
  const bottom = await page.locator('.node-card').first().evaluate(el => Math.ceil(el.getBoundingClientRect().bottom));
  await page.setViewportSize({ width: 1344, height: bottom + 10 });
  await page.waitForTimeout(450);
  await page.screenshot({ path: 'preview.png' });
  await page.setViewportSize({ width: 1140, height: 800 });
  for (const [name, scene] of [['dawn', 0], ['day', 1], ['dusk', 2], ['night', 0]]) {
    await phase(name, scene);
    await photo(name);
  }
  await page.setViewportSize({ width: 390, height: 844 });
  for (const [view, palette, scene] of [['list', 'dusk', 2], ['stats', 'day', 0], ['network', 'night', 0]]) {
    await phase(palette, scene);
    await page.locator('.orbit-nav [data-page=' + view + ']').click();
    await page.waitForTimeout(400);
    await photo('mobile-' + view);
  }
  assert.deepEqual(errors, []);
} finally {
  await browser.close();
}
