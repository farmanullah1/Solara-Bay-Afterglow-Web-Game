import http from 'node:http';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const ROOT_DIR = path.resolve(__dirname, '..');
const DIST_DIR = path.join(ROOT_DIR, 'dist');

const MIME_TYPES = {
  '.html': 'text/html; charset=utf-8',
  '.js': 'application/javascript; charset=utf-8',
  '.mjs': 'application/javascript; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.json': 'application/json; charset=utf-8',
  '.wasm': 'application/wasm',
  '.png': 'image/png',
  '.jpg': 'image/jpeg',
  '.svg': 'image/svg+xml',
  '.ico': 'image/x-icon',
};

function startStaticServer(rootDir) {
  const server = http.createServer((req, res) => {
    const reqUrl = new URL(req.url || '/', 'http://127.0.0.1');
    let relPath = decodeURIComponent(reqUrl.pathname);
    if (relPath === '/') relPath = '/index.html';
    const filePath = path.resolve(rootDir, `.${relPath}`);
    if (!filePath.startsWith(rootDir)) {
      res.writeHead(403);
      res.end('Forbidden');
      return;
    }
    fs.readFile(filePath, (err, content) => {
      if (err) {
        res.writeHead(404);
        res.end('Not found');
        return;
      }
      const ext = path.extname(filePath).toLowerCase();
      res.writeHead(200, { 'Content-Type': MIME_TYPES[ext] || 'application/octet-stream' });
      res.end(content);
    });
  });

  return new Promise((resolve, reject) => {
    server.once('error', reject);
    server.listen(0, '127.0.0.1', () => {
      const addr = server.address();
      resolve({ server, url: `http://127.0.0.1:${addr.port}` });
    });
  });
}

async function runSmoke() {
  let playwright;
  try {
    playwright = await import('playwright');
  } catch {
    console.log('[browser_smoke] Playwright not installed in this environment; skipping headless browser smoke.');
    process.exit(0);
  }

  if (!fs.existsSync(path.join(DIST_DIR, 'index.html'))) {
    console.error('[browser_smoke] dist/index.html missing. Run "npm run build" first.');
    process.exit(1);
  }

  const { server, url } = await startStaticServer(DIST_DIR);
  let browser = null;

  try {
    browser = await playwright.chromium.launch({
      headless: true,
      args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-webgl', '--ignore-gpu-blocklist'],
    });
    const page = await browser.newPage({ viewport: { width: 1280, height: 720 } });
    const errors = [];
    page.on('pageerror', (err) => errors.push(`pageerror: ${err.message}`));
    page.on('console', (msg) => {
      if (msg.type() === 'error') {
        errors.push(`console.error: ${msg.text()}`);
      }
    });

    await page.goto(`${url}/?autostart=1`, { waitUntil: 'domcontentloaded', timeout: 30000 });
    await page.waitForSelector('canvas', { timeout: 15000 });
    await page.waitForFunction(() => document.body.dataset.state === 'playing', null, { timeout: 20000 });

    // 1. Brick Phone & LCD hardware header
    await page.keyboard.press('KeyN');
    await page.waitForFunction(() => !document.getElementById('phone-screen')?.classList.contains('hidden'), null, { timeout: 5000 });
    const hasLcd = await page.$('#phone-lcd-header');
    if (!hasLcd) throw new Error('#phone-lcd-header missing');
    await page.keyboard.press('Escape');
    await page.waitForFunction(() => document.getElementById('phone-screen')?.classList.contains('hidden'), null, { timeout: 5000 });

    // 2. City Map & Layer Filter Chips
    await page.keyboard.press('KeyM');
    await page.waitForFunction(() => !document.getElementById('map-screen')?.classList.contains('hidden'), null, { timeout: 5000 });
    const hasFilters = await page.$('#map-filters');
    if (!hasFilters) throw new Error('#map-filters missing');
    await page.keyboard.press('KeyM');
    await page.waitForFunction(() => document.getElementById('map-screen')?.classList.contains('hidden'), null, { timeout: 5000 });

    // 3. Minimap legend & zoom badge
    const hasLegend = await page.$('#minimap-legend');
    const hasZoomBadge = await page.$('#minimap-zoom-badge');
    if (!hasLegend || !hasZoomBadge) throw new Error('Minimap legend or zoom badge missing');

    // 4. Pause Menu Shortcuts & Settings Controls Reference Card + CRT filter toggle
    await page.keyboard.press('Escape');
    await page.waitForFunction(() => !document.getElementById('pause-screen')?.classList.contains('hidden'), null, { timeout: 5000 });
    const hasPhoneBtn = await page.$('#pause-phone-button');
    const hasQuickloadBtn = await page.$('#pause-quickload-button');
    const hasSettingsBtn = await page.$('#pause-settings-button');
    const hasPhotoBtn = await page.$('#pause-photo-button');
    const hasGalleryBtn = await page.$('#pause-gallery-button');
    if (!hasPhoneBtn || !hasQuickloadBtn || !hasSettingsBtn || !hasPhotoBtn || !hasGalleryBtn) {
      throw new Error('Pause menu shortcuts missing');
    }

    await page.click('#pause-settings-button');
    await page.waitForFunction(() => !document.getElementById('settings-screen')?.classList.contains('hidden'), null, { timeout: 5000 });
    const cardRows = await page.$$eval('#controls-cheat-sheet .controls-card-row', (els) => els.length);
    if (cardRows !== 10) throw new Error(`Expected 10 controls card rows, found ${cardRows}`);
    const hasRetro = await page.$('#select-retro-filter');
    if (!hasRetro) throw new Error('#select-retro-filter missing');
    await page.selectOption('#select-retro-filter', 'subtle');
    const retroAttr = await page.getAttribute('body', 'data-retro-filter');
    if (retroAttr !== 'subtle') throw new Error(`Expected data-retro-filter="subtle", got "${retroAttr}"`);
    await page.selectOption('#select-retro-filter', 'full');
    await page.keyboard.press('Escape');
    await page.keyboard.press('Escape');

    // 5. 1985 Photo Mode, Polaroid Gallery, and Turf Raid Banner
    const hasTurfBanner = await page.$('#turf-raid-banner');
    const hasGalleryModal = await page.$('#polaroid-gallery-modal');
    if (!hasTurfBanner || !hasGalleryModal) throw new Error('Turf banner or gallery modal missing');
    await page.keyboard.press('KeyP');
    await page.waitForFunction(() => !document.getElementById('photo-mode-overlay')?.classList.contains('hidden'), null, { timeout: 5000 });
    await page.keyboard.press('Escape');
    await page.waitForFunction(() => document.getElementById('photo-mode-overlay')?.classList.contains('hidden'), null, { timeout: 5000 });

    // 6. Mobile touch controls layout check (390x844 portrait & 844x390 landscape)
    await page.keyboard.press('Escape');
    await page.waitForFunction(() => !document.getElementById('pause-screen')?.classList.contains('hidden'), null, { timeout: 5000 });
    await page.click('#pause-settings-button');
    await page.waitForFunction(() => !document.getElementById('settings-screen')?.classList.contains('hidden'), null, { timeout: 5000 });
    await page.selectOption('#select-touch-controls', 'always');
    await page.keyboard.press('Escape');
    for (const vp of [{ width: 390, height: 844, name: 'portrait' }, { width: 844, height: 390, name: 'landscape' }]) {
      await page.setViewportSize({ width: vp.width, height: vp.height });
      await page.waitForTimeout(200);
      const tcInfo = await page.evaluate(() => {
        const root = document.getElementById('touch-controls');
        if (!root) return null;
        const stick = root.querySelector('#touch-joystick')?.getBoundingClientRect();
        const btns = root.querySelector('.touch-arc-onfoot')?.getBoundingClientRect();
        return {
          visible: !root.classList.contains('hidden'),
          stickOk: Boolean(stick && stick.width > 0 && stick.right <= window.innerWidth + 2 && stick.bottom <= window.innerHeight + 2),
          btnsOk: Boolean(btns && btns.width > 0 && btns.right <= window.innerWidth + 2 && btns.bottom <= window.innerHeight + 2),
        };
      });
      if (!tcInfo || !tcInfo.visible || !tcInfo.stickOk || !tcInfo.btnsOk) {
        throw new Error(`Touch controls layout issue at ${vp.name} (${vp.width}x${vp.height}): ${JSON.stringify(tcInfo)}`);
      }
      await page.screenshot({ path: path.join(ROOT_DIR, `tools/touch_${vp.name}.png`) });
    }

    if (errors.length > 0) {
      throw new Error(`Browser errors detected:\n${errors.join('\n')}`);
    }
    console.log('[browser_smoke] Headless smoke passed cleanly.');
  } finally {
    if (browser) await browser.close();
    server.close();
  }
}

runSmoke().catch((err) => {
  console.error('[browser_smoke] Failed:', err);
  process.exit(1);
});
