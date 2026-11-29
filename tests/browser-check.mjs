import { chromium } from 'playwright-core';
import { existsSync } from 'node:fs';
import { mkdir, writeFile } from 'node:fs/promises';
import path from 'node:path';

const BASE_URL = process.env.BASE_URL || 'http://localhost:5173';
const PREVIEW_URL = process.env.PREVIEW_URL || '';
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
const VIEWPORTS = [375, 768, 1440];
const rootDir = path.resolve(process.cwd(), '..');
const evidenceDir = path.join(rootDir, 'evidence');
const SCREENSHOT_NAMES = {
  375: 'mobile-375.png',
  768: 'tablet-768.png',
  1440: 'desktop-1440.png',
};

let activeBrowser = null;
let suppressExpectedNetworkError = false;

const results = {
  generatedAt: new Date().toISOString(),
  baseUrl: BASE_URL,
  previewUrl: PREVIEW_URL || null,
  browser: `Microsoft Edge (headless) via ${EDGE_PATH}`,
  checks: [],
  consoleErrors: [],
  screenshots: [],
};

function record(id, area, context, expected, actual, status, evidence = '') {
  results.checks.push({
    id,
    area,
    context,
    expected,
    actual,
    status,
    evidence,
  });
  console.log(`[${status}] ${id} ${area} (${context})${evidence ? ` — ${evidence}` : ''}`);
}

async function screenshot(page, filename) {
  const target = path.join(evidenceDir, 'screenshots', filename);
  await page.screenshot({ path: target, fullPage: true });
  const relative = path.relative(rootDir, target).split(path.sep).join('/');
  results.screenshots.push(relative);
  return relative;
}

async function openPage(browser, width, url = BASE_URL) {
  const context = await browser.newContext({
    viewport: { width, height: width < 768 ? 812 : 900 },
    deviceScaleFactor: 1,
  });
  const page = await context.newPage();

  page.on('console', (message) => {
    if (message.type() !== 'error') return;

    const text = message.text();
    if (suppressExpectedNetworkError && /Failed to load resource|ERR_FAILED/.test(text)) {
      return;
    }

    results.consoleErrors.push({ width, url, message: text });
  });
  page.on('pageerror', (error) => {
    results.consoleErrors.push({ width, url, message: error.message });
  });

  await page.goto(url, { waitUntil: 'networkidle' });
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

  if (data.consent) {
    await page.check('#consent');
  }

  return data;
}

async function waitForBodyText(page, text) {
  await page.waitForFunction(
    (expected) => document.body.innerText.includes(expected),
    text,
    { timeout: 10000 },
  );
}

async function main() {
  await mkdir(path.join(evidenceDir, 'screenshots'), { recursive: true });

  let browser;
  try {
    browser = await chromium.launch({
      executablePath: EDGE_PATH,
      headless: true,
    });
    activeBrowser = browser;
  } catch (error) {
    record(
      'T-BROWSER',
      'Environment',
      'headless Edge',
      'Browser launches for genuine testing',
      error.message,
      'FAIL',
    );
    await writeFile(path.join(evidenceDir, 'test-results.json'), JSON.stringify(results, null, 2));
    process.exitCode = 1;
    return;
  }

  // Responsive rendering checks at the three required widths.
  for (const width of VIEWPORTS) {
    const { context, page } = await openPage(browser, width);

    const dimensions = await page.evaluate(() => ({
      scrollWidth: document.documentElement.scrollWidth,
      innerWidth: window.innerWidth,
    }));
    const noOverflow = dimensions.scrollWidth <= dimensions.innerWidth + 1;
    record(
      width === 375 ? 'T-04' : `T-OVERFLOW-${width}`,
      width === 375 ? 'Hero' : 'Layout',
      `${width}px`,
      'No horizontal scrolling or overflow',
      `scrollWidth=${dimensions.scrollWidth}, innerWidth=${dimensions.innerWidth}`,
      noOverflow ? 'PASS' : 'FAIL',
    );

    const landmarks = await page.evaluate(() => ({
      header: document.querySelectorAll('header').length,
      main: document.querySelectorAll('main').length,
      footer: document.querySelectorAll('footer').length,
      nav: document.querySelectorAll('nav').length,
    }));
    const landmarksOk =
      landmarks.header >= 1 &&
      landmarks.main === 1 &&
      landmarks.footer === 1 &&
      landmarks.nav >= 2;
    record(
      `T-SEMANTIC-${width}`,
      'Accessibility',
      `${width}px`,
      'Header, main, footer and navigation landmarks are present',
      JSON.stringify(landmarks),
      landmarksOk ? 'PASS' : 'FAIL',
    );

    const brokenImages = await page.evaluate(() =>
      [...document.images]
        .filter((image) => !image.complete || image.naturalWidth === 0)
        .map((image) => image.currentSrc || image.src),
    );
    record(
      `T-IMAGES-${width}`,
      'Performance',
      `${width}px`,
      'All images load successfully',
      brokenImages.length === 0 ? 'No broken images' : brokenImages.join(', '),
      brokenImages.length === 0 ? 'PASS' : 'FAIL',
    );

    const sectionIds = ['benefits', 'programs', 'how-it-works', 'register', 'faq'];
    const missingSections = await page.evaluate(
      (ids) => ids.filter((id) => !document.getElementById(id)),
      sectionIds,
    );
    record(
      `T-SECTIONS-${width}`,
      'Content',
      `${width}px`,
      'All required sections are present',
      missingSections.length === 0 ? 'All sections present' : `Missing: ${missingSections.join(', ')}`,
      missingSections.length === 0 ? 'PASS' : 'FAIL',
    );

    const shot = await screenshot(page, SCREENSHOT_NAMES[width]);
    if (width === 1440) {
      const heroAligned = await page.evaluate(() => {
        const hero = document.querySelector('h1');
        const image = document.querySelector('picture img');
        if (!hero || !image) return false;
        const heroBox = hero.getBoundingClientRect();
        const imageBox = image.getBoundingClientRect();
        return heroBox.width > 0 && imageBox.width > 0 && imageBox.left > heroBox.left;
      });
      record(
        'T-03',
        'Hero',
        '1440px',
        'Headline copy and artwork appear side by side',
        heroAligned ? 'Headline left, artwork right' : 'Expected side-by-side layout not detected',
        heroAligned ? 'PASS' : 'FAIL',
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
        'T-05',
        'Benefits',
        '768px',
        'Three benefit cards share a single row',
        `Distinct card top positions: ${columns}`,
        columns === 1 ? 'PASS' : 'FAIL',
        shot,
      );
    }

    if (width === 375) {
      const programDetails = await page.evaluate(() => {
        const cards = [...document.querySelectorAll('#programs article')];
        return cards.every((card) => {
          const text = card.innerText;
          return (
            text.includes('weeks') &&
            text.includes('Register interest') &&
            card.getBoundingClientRect().width <= window.innerWidth
          );
        });
      });
      record(
        'T-06',
        'Programs',
        '375px',
        'All program durations, descriptions and registration links are visible',
        programDetails ? 'All three program cards complete' : 'One or more cards are incomplete',
        programDetails ? 'PASS' : 'FAIL',
        shot,
      );

      const toggle = page.locator('button[aria-controls="mobile-menu"]');
      await toggle.click();
      const expandedAfterOpen = await toggle.getAttribute('aria-expanded');
      const menuVisible = await page.locator('#mobile-menu').isVisible();
      await page.locator('#mobile-menu a[href="#faq"]').click();
      const expandedAfterNav = await toggle.getAttribute('aria-expanded');
      const menuHiddenAfterNav = await page.locator('#mobile-menu').isHidden();
      const menuOk =
        expandedAfterOpen === 'true' &&
        menuVisible &&
        expandedAfterNav === 'false' &&
        menuHiddenAfterNav;
      record(
        'T-02',
        'Header',
        '375px',
        'Mobile menu opens, exposes aria-expanded and closes after navigation',
        `opened=${expandedAfterOpen}, visible=${menuVisible}, closed=${expandedAfterNav}, hidden=${menuHiddenAfterNav}`,
        menuOk ? 'PASS' : 'FAIL',
      );

      await page.reload({ waitUntil: 'networkidle' });
      await toggle.focus();
      await page.keyboard.press('Enter');
      const keyboardOpen = await toggle.getAttribute('aria-expanded');
      await page.keyboard.press('Escape');
      const keyboardClosed = await toggle.getAttribute('aria-expanded');
      const focusReturned = await toggle.evaluate(
        (element) => document.activeElement === element,
      );
      record(
        'T-MOBILE-KEYBOARD',
        'Header',
        '375px keyboard',
        'Mobile toggle works with Enter and Escape returns focus',
        `opened=${keyboardOpen}, closed=${keyboardClosed}, focusReturned=${focusReturned}`,
        keyboardOpen === 'true' && keyboardClosed === 'false' && focusReturned
          ? 'PASS'
          : 'FAIL',
      );
    }

    if (width === 1440) {
      const headerHeight = await page.locator('header').evaluate((el) => el.getBoundingClientRect().height);
      const navVisible = await page.locator('nav[aria-label="Primary navigation"]').isVisible();
      const headerOk = navVisible && Math.round(headerHeight) === 80;
      record(
        'T-01',
        'Header',
        '1440px',
        'Desktop navigation is readable in an 80px header',
        `headerHeight=${Math.round(headerHeight)}px, navVisible=${navVisible}`,
        headerOk ? 'PASS' : 'FAIL',
        shot,
      );

      const altText = await page.evaluate(() =>
        [...document.images].map((image) => image.getAttribute('alt') || ''),
      );
      record(
        'T-ALT',
        'Accessibility',
        '1440px',
        'All images have informative alternative text',
        altText.every((alt) => alt.trim().length > 10)
          ? `${altText.length} images with descriptive alt text`
          : `Missing or thin alt text: ${JSON.stringify(altText)}`,
        altText.every((alt) => alt.trim().length > 10) ? 'PASS' : 'FAIL',
      );

      const requiredCopy = [
        'Practical skills. Real industrial confidence.',
        'Learn with a clear purpose',
        'Choose your next learning path',
        'A straightforward path to getting started',
        'Start your learning journey',
        'Frequently asked questions',
        'Skills for the next shift.',
        'No. This form records interest; enrollment details are shared separately.',
      ];
      const bodyText = await page.evaluate(() => document.body.textContent || '');
      const missingCopy = requiredCopy.filter((phrase) => !bodyText.includes(phrase));
      record(
        'T-COPY',
        'Content',
        '1440px',
        'All required section headings and approved copy are present',
        missingCopy.length === 0
          ? 'All sampled approved copy present'
          : `Missing: ${missingCopy.join(' / ')}`,
        missingCopy.length === 0 ? 'PASS' : 'FAIL',
      );
    }

    const footerLinks = await page.evaluate(() => {
      const links = [...document.querySelectorAll('footer a')];
      return links.map((link) => ({
        href: link.getAttribute('href'),
        targetExists: Boolean(document.querySelector(link.getAttribute('href'))),
      }));
    });
    const footerOk =
      footerLinks.length >= 2 && footerLinks.every((link) => link.targetExists);
    record(
      width === 1440 ? 'T-15' : `T-FOOTER-${width}`,
      'Footer',
      `${width}px`,
      'Footer links resolve to sections on the page',
      JSON.stringify(footerLinks),
      footerOk ? 'PASS' : 'FAIL',
    );

    await context.close();
  }

  // Registration validation and API integration.
  {
    const { context, page } = await openPage(browser, 1440);

    await page.click('#register button[type="submit"]');
    const emptyNameError = await page.locator('#fullName-error').textContent().catch(() => '');
    const nameInvalid = await page.locator('#fullName').getAttribute('aria-invalid');
    record(
      'T-08',
      'Registration',
      'empty name',
      'Accessible required error for full name',
      `${emptyNameError || 'no error'}; aria-invalid=${nameInvalid}`,
      emptyNameError.includes('required') && nameInvalid === 'true' ? 'PASS' : 'FAIL',
    );

    await page.reload({ waitUntil: 'networkidle' });
    await fillValidForm(page, { email: 'not-an-email' });
    await page.click('#register button[type="submit"]');
    const emailError = await page.locator('#email-error').textContent().catch(() => '');
    const emailInvalid = await page.locator('#email').getAttribute('aria-invalid');
    record(
      'T-09',
      'Registration',
      'bad email',
      'Accessible email-format error',
      `${emailError || 'no error'}; aria-invalid=${emailInvalid}`,
      emailError.includes('valid email') && emailInvalid === 'true' ? 'PASS' : 'FAIL',
    );

    await page.reload({ waitUntil: 'networkidle' });
    await fillValidForm(page, { consent: false });
    await page.click('#register button[type="submit"]');
    const consentError = await page.locator('#consent-error').textContent().catch(() => '');
    let submitCallsWithoutConsent = 0;
    page.on('request', (request) => {
      if (request.url().includes('/api/register')) submitCallsWithoutConsent += 1;
    });
    await page.click('#register button[type="submit"]').catch(() => {});
    record(
      'T-10',
      'Registration',
      'no consent',
      'Submission is blocked until consent is given',
      `${consentError || 'no error'}; additional requests=${submitCallsWithoutConsent}`,
      consentError.includes('consent') && submitCallsWithoutConsent === 0 ? 'PASS' : 'FAIL',
    );

    await page.reload({ waitUntil: 'networkidle' });
    await fillValidForm(page, { consent: true });
    let apiStatus = 0;
    const responsePromise = page.waitForResponse(
      (response) => response.url().includes('/api/register'),
      { timeout: 10000 },
    );
    await page.click('#register button[type="submit"]');
    const apiResponse = await responsePromise.catch(() => null);
    apiStatus = apiResponse?.status() || 0;
    await waitForBodyText(page, 'Thanks for your interest. Your request has been recorded.').catch(() => {});
    const successVisible = await page
      .locator('#register [role="status"]')
      .textContent()
      .catch(() => '');
    record(
      'T-07',
      'Registration',
      'valid',
      'Local API returns 201 and the success message is shown',
      `HTTP ${apiStatus}; message=${successVisible || 'not shown'}`,
      apiStatus === 201 && successVisible.includes('Thanks for your interest') ? 'PASS' : 'FAIL',
    );

    await page.reload({ waitUntil: 'networkidle' });
    suppressExpectedNetworkError = true;
    await page.route('**/api/register', (route) => route.abort('failed'));
    await fillValidForm(page, { consent: true });
    await page.click('#register button[type="submit"]');
    await waitForBodyText(page, 'Could not reach the local registration receiver').catch(() => {});
    const unavailableMessage = await page
      .locator('#register [role="alert"]')
      .textContent()
      .catch(() => '');
    record(
      'T-11',
      'Registration',
      'API unavailable',
      'A useful error state is shown when the local API cannot be reached',
      unavailableMessage || 'no error state shown',
      unavailableMessage.includes('local registration receiver') ? 'PASS' : 'FAIL',
    );
    suppressExpectedNetworkError = false;

    await context.close();
  }

  // Keyboard behavior and FAQ interaction.
  {
    const { context, page } = await openPage(browser, 1440);

    await page.keyboard.press('Tab');
    const firstFocus = await page.evaluate(() => ({
      tag: document.activeElement?.tagName,
      text: document.activeElement?.innerText?.trim() || '',
    }));
    await page.keyboard.press('Tab');
    await page.keyboard.press('Tab');
    const thirdFocus = await page.evaluate(() => ({
      tag: document.activeElement?.tagName,
      inHeader: Boolean(document.activeElement?.closest('header')),
      text: document.activeElement?.innerText?.trim() || '',
    }));
    const keyboardOk =
      firstFocus.text.includes('Skip to main content') && thirdFocus.inHeader;
    record(
      'T-13',
      'Accessibility',
      'keyboard',
      'Focus order starts with the skip link, then header controls',
      `first=${JSON.stringify(firstFocus)}; third=${JSON.stringify(thirdFocus)}`,
      keyboardOk ? 'PASS' : 'FAIL',
    );

    const firstSummary = page.locator('#faq summary').first();
    await firstSummary.focus();
    await page.keyboard.press('Enter');
    const faqOpen = await page.locator('#faq details').first().evaluate((el) => el.open);
    const faqAnswer = await page.locator('#faq details').first().locator('p').textContent();
    record(
      'T-12',
      'FAQ',
      'keyboard',
      'FAQ question is keyboard-focusable and opens with Enter',
      `open=${faqOpen}; answer=${faqAnswer || 'missing'}`,
      faqOpen && Boolean(faqAnswer) ? 'PASS' : 'FAIL',
    );

    await context.close();
  }

  // Hosted preview must not transmit personal data.
  if (PREVIEW_URL) {
    const { context, page } = await openPage(browser, 1440, PREVIEW_URL);
    let apiCalls = 0;
    page.on('request', (request) => {
      if (request.url().includes('/api/register')) apiCalls += 1;
    });

    await fillValidForm(page, { consent: true });
    await page.click('#register button[type="submit"]');
    await waitForBodyText(page, 'Thanks for your interest. Your request has been recorded.').catch(() => {});
    const localConfirmation = await page
      .locator('#register [role="status"]')
      .textContent()
      .catch(() => '');
    record(
      'T-HOSTED',
      'Registration',
      'hosted preview',
      'Hosted preview confirms locally and sends no registration request',
      `apiCalls=${apiCalls}; message=${localConfirmation || 'not shown'}`,
      apiCalls === 0 && localConfirmation.includes('Thanks for your interest') ? 'PASS' : 'FAIL',
    );
    await context.close();
  }

  record(
    'T-CONSOLE',
    'Quality',
    'all tested contexts',
    'No browser console errors',
    results.consoleErrors.length === 0
      ? 'No console errors observed'
      : results.consoleErrors.map((entry) => entry.message).join(' | '),
    results.consoleErrors.length === 0 ? 'PASS' : 'FAIL',
  );

  await browser.close();
  await writeFile(path.join(evidenceDir, 'test-results.json'), JSON.stringify(results, null, 2));

  const failed = results.checks.filter((check) => check.status === 'FAIL');
  console.log(`\nBrowser checks: ${results.checks.length}, failures: ${failed.length}`);
  if (failed.length > 0) process.exitCode = 1;
}

main().catch(async (error) => {
  console.error(error);
  await activeBrowser?.close().catch(() => {});
  results.checks.push({
    id: 'T-SCRIPT',
    area: 'Testing',
    context: 'browser-check.mjs',
    expected: 'Test script completes',
    actual: error.message,
    status: 'FAIL',
    evidence: '',
  });
  await writeFile(path.join(evidenceDir, 'test-results.json'), JSON.stringify(results, null, 2));
  process.exitCode = 1;
});
