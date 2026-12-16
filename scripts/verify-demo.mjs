import { chromium } from '@playwright/test';
import { mkdirSync } from 'node:fs';
import { resolve } from 'node:path';

const baseURL = process.env.BASE_URL ?? 'http://127.0.0.1:3000';
const channel =
  process.env.PLAYWRIGHT_CHANNEL ??
  (process.platform === 'win32' ? 'msedge' : undefined);
const screenshots = resolve('docs/screenshots');
mkdirSync(screenshots, { recursive: true });

const browser = await chromium.launch(channel ? { channel } : {});
const pageErrors = [];
const context = await browser.newContext({ viewport: { width: 1440, height: 1000 } });
const page = await context.newPage();
page.on('pageerror', (error) => pageErrors.push(error.message));

try {
  await page.goto(`${baseURL}/`, { waitUntil: 'domcontentloaded' });
  await page.waitForSelector('.article-preview', { timeout: 15000 });
  console.log('home articles:', await page.locator('.article-preview').count());
  await page.screenshot({ path: resolve(screenshots, 'home.png'), fullPage: true });

  await page.goto(`${baseURL}/search?q=SQLite`, { waitUntil: 'domcontentloaded' });
  await page.waitForSelector('.article-preview', { timeout: 15000 });
  const searchTitles = await page.locator('.article-preview h1').allTextContents();
  console.log('search results:', searchTitles);
  if (!searchTitles.some((title) => title.toLowerCase().includes('sqlite'))) {
    throw new Error('Search did not return the SQLite article');
  }

  await page.goto(`${baseURL}/login`, { waitUntil: 'domcontentloaded' });
  await page.fill('input[name="email"]', 'demo@conduit.dev');
  await page.fill('input[name="password"]', 'demo12345');
  await Promise.all([
    page.waitForURL(`${baseURL}/`, { timeout: 15000 }),
    page.click('button[type="submit"]'),
  ]);
  await page.waitForSelector('a[href="/profile/demo"]');
  await page.waitForSelector('.article-preview');
  await page.screenshot({ path: resolve(screenshots, 'home-signed-in.png'), fullPage: true });

  await page.goto(`${baseURL}/article/sqlite-is-probably-enough`, {
    waitUntil: 'domcontentloaded',
  });
  await page.waitForSelector('.article-page h1');
  await page.waitForSelector('.article-content p');
  await page.screenshot({ path: resolve(screenshots, 'article.png'), fullPage: true });

  await page.goto(`${baseURL}/editor`, { waitUntil: 'domcontentloaded' });
  await page.waitForSelector('textarea[name="body"]');
  await page.fill('input[name="title"]', 'Notes on building in public');
  await page.fill('input[name="description"]', 'A small draft that should survive a refresh.');
  await page.fill(
    'textarea[name="body"]',
    'This paragraph is enough to verify that the local draft is saved.\n\nRefreshing the editor should bring it back.',
  );
  await page.fill('input[placeholder="Enter tags"]', 'writing');
  await page.press('input[placeholder="Enter tags"]', 'Enter');
  await page.waitForSelector('text=Draft saved at', { timeout: 5000 });
  await page.waitForTimeout(300);
  await page.reload({ waitUntil: 'domcontentloaded' });
  await page.waitForSelector('text=We restored a draft', { timeout: 15000 });
  const restoredTitle = await page.inputValue('input[name="title"]');
  console.log('restored draft title:', restoredTitle);
  if (restoredTitle !== 'Notes on building in public') {
    throw new Error('Draft was not restored after reload');
  }
  await page.screenshot({ path: resolve(screenshots, 'editor.png'), fullPage: true });
  await page.getByRole('button', { name: 'Discard draft' }).click();

  const mobile = await browser.newContext({ viewport: { width: 390, height: 844 } });
  const mobilePage = await mobile.newPage();
  await mobilePage.goto(`${baseURL}/`, { waitUntil: 'domcontentloaded' });
  await mobilePage.waitForSelector('.article-preview', { timeout: 15000 });
  await mobilePage.screenshot({
    path: resolve(screenshots, 'home-mobile.png'),
    fullPage: true,
  });
  await mobile.close();

  if (pageErrors.length > 0) {
    throw new Error(`Page errors: ${pageErrors.join(' | ')}`);
  }
  console.log('Search and draft autosave verified. Screenshots written to', screenshots);
} finally {
  await context.close();
  await browser.close();
}

