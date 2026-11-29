import { chromium } from 'playwright-core';
import { existsSync } from 'node:fs';
import { mkdir, writeFile } from 'node:fs/promises';
import path from 'node:path';
import { pathToFileURL } from 'node:url';

const EDGE_CANDIDATES = [
  process.env.EDGE_PATH,
  'C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe',
  'C:/Program Files/Microsoft/Edge/Application/msedge.exe',
  '/Applications/Microsoft Edge.app/Contents/MacOS/Microsoft Edge',
  '/usr/bin/microsoft-edge',
  '/usr/bin/microsoft-edge-stable',
].filter(Boolean);
const EDGE_PATH =
  EDGE_CANDIDATES.find((candidate) => existsSync(candidate)) || EDGE_CANDIDATES[0];
const OFFLINE_FILE = path.resolve(process.env.OFFLINE_FILE || '../index.html');
const OFFLINE_URL = pathToFileURL(OFFLINE_FILE).href;
const VIEWPORTS = [375, 768, 1440];
const rootDir = path.resolve(process.cwd(), '..');
const evidenceDir = path.join(rootDir, 'evidence');
const SCREENSHOT_NAMES = {
  375: 'offline-mobile-375.png',
  768: 'offline-tablet-768.png',
  1440: 'offline-desktop-1440.png',
};

let activeBrowser = null;

const results = {
  generatedAt: new Date().toISOString(),
  offlineFile: OFFLINE_FILE,
  offlineUrl: OFFLINE_URL,
  browser: `Microsoft Edge (headless) via ${EDGE_PATH}`,
  checks: [],
  consoleErrors: [],
  networkRequests: [],
  screenshots: [],
};

function record(id, area, context, expected, actual, status, evidence = '') {
  results.checks.push({ id, area, context, expected, actual, status, evidence });
  console.log(`[${status}] ${id} ${area} (${context})${evidence ? ` — ${evidence}` : ''}`);
}

async function screenshot(page, filename) {
  const target = path.join(evidenceDir, 'screenshots', filename);
  await page.screenshot({ path: target, fullPage: true });
  const relative = path.relative(rootDir, target).split(path.sep).join('/');
  results.screenshots.push(relative);
  return relative;
}

async function openPage(browser, width) {
  const context = await browser.newContext({
    viewport: { width, height: width < 768 ? 812 : 900 },
    deviceScaleFactor: 1,
  });
  const page = await context.newPage();

  page.on('console', (message) => {
    if (message.type() === 'error') {
      results.consoleErrors.push({ width, message: message.text() });
    }
  });
  page.on('pageerror', (error) => {
    results.consoleErrors.push({ width, message: error.message });
  });
  page.on('request', (request) => {
    const url = request.url();
    if (/^https?:\/\//i.test(url)) {
      results.networkRequests.push({ width, url });
    }
  });

  await page.goto(OFFLINE_URL, { waitUntil: 'load' });
  await page.waitForSelector('h1');
  return { context, page };
}

async function fillValidForm(page, overrides = {}) {
  const data = {
    fullName: 'Taylor Example',
    email: 'taylor@example.test',
    program: 'Quality Fundamentals',
    ...overrides,
  };

  await page.fill('#fullName', data.fullName);
  await page.fill('#email', data.email);
  await page.selectOption('#program', data.program);
  if (data.consent) await page.check('#consent');
  return data;
}

async function waitForBodyText(page, text) {
  await page.waitForFunction(
    (expected) => (document.body.textContent || '').includes(expected),
    text,
    { timeout: 10000 },
  );
}

async function main() {
  await mkdir(path.join(evidenceDir, 'screenshots'), { recursive: true });

  try {
    activeBrowser = await chromium.launch({
      executablePath: EDGE_PATH,
      headless: true,
    });
  } catch (error) {
    record(
      'T-OFF-BROWSER',
      'Environment',
      'headless Edge',
      'Browser launches for offline testing',
      error.message,
      'FAIL',
    );
    await writeFile(path.join(evidenceDir, 'offline-test-results.json'), JSON.stringify(results, null, 2));
    process.exitCode = 1;
    return;
  }

  for (const width of VIEWPORTS) {
    const { context, page } = await openPage(activeBrowser, width);

    const dimensions = await page.evaluate(() => ({
      scrollWidth: document.documentElement.scrollWidth,
      innerWidth: window.innerWidth,
    }));
    record(
      `T-OFF-OVERFLOW-${width}`,
      'Offline layout',
      `${width}px`,
      'No horizontal overflow in the offline file',
      `scrollWidth=${dimensions.scrollWidth}, innerWidth=${dimensions.innerWidth}`,
      dimensions.scrollWidth <= dimensions.innerWidth + 1 ? 'PASS' : 'FAIL',
    );

    const sectionIds = ['benefits', 'programs', 'how-it-works', 'register', 'faq'];
    const missingSections = await page.evaluate(
      (ids) => ids.filter((id) => !document.getElementById(id)),
      sectionIds,
    );
    record(
      `T-OFF-SECTIONS-${width}`,
      'Offline content',
      `${width}px`,
      'All required sections render offline',
      missingSections.length === 0 ? 'All sections present' : `Missing: ${missingSections.join(', ')}`,
      missingSections.length === 0 ? 'PASS' : 'FAIL',
    );

    const imageState = await page.evaluate(() =>
      [...document.images].map((image) => ({
        src: (image.getAttribute('src') || '').slice(0, 30),
        complete: image.complete,
        loaded: image.naturalWidth > 0,
      })),
    );
    const imagesOk = imageState.length >= 2 && imageState.every((image) => image.loaded);
    record(
      `T-OFF-IMAGES-${width}`,
      'Offline assets',
      `${width}px`,
      'Embedded image assets load from data URIs',
      `${imageState.length} images, all loaded=${imagesOk}`,
      imagesOk ? 'PASS' : 'FAIL',
    );

    const absoluteRefs = await page.evaluate(() =>
      [...document.querySelectorAll('[src], [href]')]
        .map((element) => element.getAttribute('src') || element.getAttribute('href') || '')
        .filter((value) => value.startsWith('/')),
    );
    record(
      `T-OFF-REFS-${width}`,
      'Offline assets',
      `${width}px`,
      'No absolute root asset paths remain',
      absoluteRefs.length === 0 ? 'No absolute paths' : absoluteRefs.join(', '),
      absoluteRefs.length === 0 ? 'PASS' : 'FAIL',
    );

    const shot = await screenshot(page, SCREENSHOT_NAMES[width]);

    if (width === 375) {
      const toggle = page.locator('button[aria-controls="mobile-menu"]');
      await toggle.focus();
      await page.keyboard.press('Enter');
      const opened = await toggle.getAttribute('aria-expanded');
      const visible = await page.locator('#mobile-menu').isVisible();
      await page.locator('#mobile-menu a[href="#faq"]').click();
      const closed = await toggle.getAttribute('aria-expanded');
      await toggle.focus();
      await page.keyboard.press('Enter');
      await page.keyboard.press('Escape');
      const escaped = await toggle.getAttribute('aria-expanded');
      const focusReturned = await toggle.evaluate(
        (element) => document.activeElement === element,
      );
      const menuOk =
        opened === 'true' && visible && closed === 'false' && escaped === 'false' && focusReturned;
      record(
        'T-OFF-MENU',
        'Offline navigation',
        '375px keyboard',
        'Mobile menu opens, closes on navigation and Escape',
        `opened=${opened}, visible=${visible}, closed=${closed}, escape=${escaped}, focusReturned=${focusReturned}`,
        menuOk ? 'PASS' : 'FAIL',
        shot,
      );
    }

    if (width === 768) {
      const columns = await page.evaluate(() => {
        const grid = document.querySelector('#benefits article')?.parentElement;
        if (!grid) return 0;
        return new Set(
          [...grid.children].map((child) => Math.round(child.getBoundingClientRect().top)),
        ).size;
      });
      record(
        'T-OFF-CARDS',
        'Offline layout',
        '768px',
        'Benefit cards use the tablet three-column layout',
        `Distinct card top positions: ${columns}`,
        columns === 1 ? 'PASS' : 'FAIL',
        shot,
      );
    }

    if (width === 1440) {
      const headerHeight = await page
        .locator('header')
        .evaluate((element) => element.getBoundingClientRect().height);
      const heroAligned = await page.evaluate(() => {
        const hero = document.querySelector('h1')?.getBoundingClientRect();
        const image = document.querySelector('picture img')?.getBoundingClientRect();
        return Boolean(hero && image && image.left > hero.left);
      });
      const scriptTypes = await page.evaluate(() =>
        [...document.scripts].map((script) => script.type || 'classic'),
      );
      const modeNote = await page.evaluate(() => document.body.textContent || '');
      record(
        'T-OFF-DESKTOP',
        'Offline layout',
        '1440px',
        'Desktop header and hero layout are preserved',
        `headerHeight=${Math.round(headerHeight)}px, heroAligned=${heroAligned}`,
        Math.round(headerHeight) === 80 && heroAligned ? 'PASS' : 'FAIL',
        shot,
      );
      record(
        'T-OFF-SCRIPT',
        'Offline runtime',
        '1440px',
        'Inline JavaScript runs as a classic script from file://',
        `script types: ${JSON.stringify(scriptTypes)}`,
        scriptTypes.length === 1 && scriptTypes[0] === 'classic' ? 'PASS' : 'FAIL',
      );
      record(
        'T-OFF-MODE',
        'Offline privacy',
        '1440px',
        'Form clearly identifies offline file mode',
        modeNote.includes('Offline file mode: no request is sent.')
          ? 'Offline file mode notice present'
          : 'Offline file mode notice missing',
        modeNote.includes('Offline file mode: no request is sent.') ? 'PASS' : 'FAIL',
      );
    }

    await context.close();
  }

  // Form behavior in the offline file.
  {
    const { context, page } = await openPage(activeBrowser, 1440);

    await page.click('#register button[type="submit"]');
    const nameError = await page.locator('#fullName-error').textContent().catch(() => '');
    record(
      'T-OFF-VALIDATION',
      'Offline form',
      'empty fields',
      'Required validation works without a server',
      nameError || 'no error shown',
      nameError.includes('required') ? 'PASS' : 'FAIL',
    );

    await page.reload({ waitUntil: 'load' });
    await fillValidForm(page, { email: 'bad-email' });
    await page.click('#register button[type="submit"]');
    const emailError = await page.locator('#email-error').textContent().catch(() => '');
    record(
      'T-OFF-EMAIL',
      'Offline form',
      'bad email',
      'Email validation works without a server',
      emailError || 'no error shown',
      emailError.includes('valid email') ? 'PASS' : 'FAIL',
    );

    await page.reload({ waitUntil: 'load' });
    await fillValidForm(page, { consent: true });
    await page.click('#register button[type="submit"]');
    await waitForBodyText(page, 'Thanks for your interest. Your request has been recorded.').catch(() => {});
    const confirmation = await page
      .locator('#register [role="status"]')
      .textContent()
      .catch(() => '');
    record(
      'T-OFF-CONFIRM',
      'Offline form',
      'valid',
      'Offline confirmation is shown after valid input',
      confirmation || 'no confirmation shown',
      confirmation.includes('Thanks for your interest') ? 'PASS' : 'FAIL',
    );

    await page.reload({ waitUntil: 'load' });
    const firstSummary = page.locator('#faq summary').first();
    await firstSummary.focus();
    await page.keyboard.press('Enter');
    const faqOpen = await page.locator('#faq details').first().evaluate((element) => element.open);
    record(
      'T-OFF-FAQ',
      'Offline accessibility',
      'keyboard',
      'FAQ remains keyboard-operable offline',
      `open=${faqOpen}`,
      faqOpen ? 'PASS' : 'FAIL',
    );

    await context.close();
  }

  record(
    'T-OFF-NETWORK',
    'Offline privacy',
    'all contexts',
    'No HTTP or HTTPS request is made',
    results.networkRequests.length === 0
      ? 'No network requests observed'
      : results.networkRequests.map((entry) => entry.url).join(' | '),
    results.networkRequests.length === 0 ? 'PASS' : 'FAIL',
  );

  record(
    'T-OFF-CONSOLE',
    'Offline quality',
    'all contexts',
    'No browser console errors',
    results.consoleErrors.length === 0
      ? 'No console errors observed'
      : results.consoleErrors.map((entry) => entry.message).join(' | '),
    results.consoleErrors.length === 0 ? 'PASS' : 'FAIL',
  );

  await activeBrowser.close();
  await writeFile(path.join(evidenceDir, 'offline-test-results.json'), JSON.stringify(results, null, 2));

  const failed = results.checks.filter((check) => check.status === 'FAIL');
  console.log(`\nOffline checks: ${results.checks.length}, failures: ${failed.length}`);
  if (failed.length > 0) process.exitCode = 1;
}

main().catch(async (error) => {
  console.error(error);
  await activeBrowser?.close().catch(() => {});
  results.checks.push({
    id: 'T-OFF-SCRIPT',
    area: 'Testing',
    context: 'offline-check.mjs',
    expected: 'Offline test script completes',
    actual: error.message,
    status: 'FAIL',
    evidence: '',
  });
  await writeFile(path.join(evidenceDir, 'offline-test-results.json'), JSON.stringify(results, null, 2));
  process.exitCode = 1;
});
