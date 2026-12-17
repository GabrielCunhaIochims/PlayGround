import { createRequire } from 'node:module';
import { mkdir, readFile } from 'node:fs/promises';
import { join, resolve } from 'node:path';

const url = process.env.CAPTURE_URL;
const output = process.env.CAPTURE_DIR;
if (!url || !output) {
  console.error('CAPTURE_URL and CAPTURE_DIR are required.');
  process.exit(1);
}

const runtime = join(process.env.HOME, '.local/share/omgithub-playwright');
process.env.DISPLAY ||= `:${(await readFile(join(runtime, 'display'), 'utf8')).trim()}`;
const require = createRequire(join(runtime, 'package.json'));
let chromium;
let launchOptions;
try {
  ({ chromium } = require('playwright'));
  const settings = JSON.parse(await readFile(join(runtime, 'linux.json'), 'utf8'));
  launchOptions = settings.browser.launchOptions;
} catch (error) {
  console.error(`Browser setup unavailable: ${error.message}`);
  process.exit(75);
}

await mkdir(output, { recursive: true });
let browser;
let exitCode = 0;
try {
  try {
    browser = await chromium.launch({ ...launchOptions, timeout: 30000 });
  } catch (error) {
    console.error(`Browser launch failed: ${error.message}`);
    process.exitCode = 75;
    throw error;
  }

  for (const [name, width, height] of [['desktop', 1440, 900], ['mobile', 390, 844]]) {
    const page = await browser.newPage({ viewport: { width, height }, deviceScaleFactor: 1 });
    const failures = [];
    page.on('pageerror', error => failures.push(error.message));
    page.on('response', response => {
      if (response.status() >= 400 && new URL(response.url()).origin === new URL(url).origin) {
        failures.push(`HTTP ${response.status()} for ${response.url()}`);
      }
    });
    page.on('console', message => {
      if (message.type() === 'error') failures.push(`Console error: ${message.text()}`);
    });

    let response;
    try {
      response = await page.goto(url, { waitUntil: 'load', timeout: 45000 });
    } catch (error) {
      await page.close().catch(() => {});
      console.error(`Navigation/browser infrastructure failure for ${name}: ${error.message}`);
      process.exitCode = 75;
      throw error;
    }
    if (!response || !response.ok()) {
      const status = response?.status();
      await page.close().catch(() => {});
      const transient = !status || [408, 429, 500, 502, 503, 504].includes(status);
      console.error(`Preview returned HTTP ${status ?? 'no response'} for ${name}.`);
      process.exitCode = transient ? 75 : 1;
      throw new Error('Preview navigation failed.');
    }

    try {
      await page.locator('#start h1').waitFor({ state: 'visible', timeout: 15000 });
      await page.locator('#c').waitFor({ state: 'visible', timeout: 15000 });
      await page.waitForFunction(() => {
        const canvas = document.querySelector('#c');
        return canvas && canvas.width > 0 && canvas.height > 0 &&
          (canvas.getContext('webgl2') || canvas.getContext('webgl'));
      }, { timeout: 20000 });
      await page.waitForFunction(() => document.fonts.status === 'loaded', { timeout: 10000 });
      await page.waitForTimeout(1200);
      if (failures.length) throw new Error(`Rendered page reported errors: ${failures.join('; ')}`);
      await page.screenshot({ path: join(resolve(output), `final-${name}.png`), fullPage: false, timeout: 30000 });
      console.log(`Captured ${name} (${width}x${height}) from ${url}`);
    } catch (error) {
      console.error(`Rendering defect in ${name}: ${error.message}`);
      process.exitCode ||= 1;
      throw error;
    } finally {
      await page.close().catch(() => {});
    }
  }
} catch (error) {
  if (!process.exitCode) {
    console.error(error);
    process.exitCode = 1;
  }
} finally {
  try {
    await browser?.close();
  } catch (error) {
    console.error(`Could not close capture browser cleanly: ${error.message}`);
    process.exitCode ||= 75;
  }
}
