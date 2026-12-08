#!/usr/bin/env node
/**
 * Comprehensive browser test using real production Convex data.
 * Run: node scripts/browser-test.mjs
 */

import { chromium } from 'playwright';
import { execSync } from 'node:child_process';

const URL = 'http://localhost:3034';
let failures = 0;
let passed = 0;

const check = (name, condition, detail) => {
  if (condition) {
    passed++;
    console.log(`  ✓ ${name}`);
  } else {
    failures++;
    console.log(`  ✗ ${name}${detail ? ` -> ${JSON.stringify(detail).slice(0, 200)}` : ''}`);
  }
};

const main = async () => {
  console.log('Starting comprehensive browser test with production data...\n');

  // Get real production data via Convex CLI
  const getConvexData = (fn, args = '{}') => {
    try {
      const out = execSync(`npx convex run "${fn}" "${args}"`, {
        cwd: process.cwd(),
        encoding: 'utf8',
        timeout: 30000,
      });
      return JSON.parse(out.trim());
    } catch (e) {
      return [];
    }
  };

  const users = getConvexData('queries/users:listUsers', '{}');
  check('listUsers returns real data', Array.isArray(users) && users.length > 0, { count: users?.length });

  if (!users.length) {
    console.error('\nNo users found — cannot continue tests.');
    process.exit(1);
  }

  const testUser = users.find(u => u.permalink && typeof u.supabaseId === 'string');
  check('Found test user with permalink', !!testUser, testUser?.name);

  if (!testUser) {
    console.error('\nNo usable test user. Exiting.');
    process.exit(1);
  }

  console.log(`\nUsing user: ${testUser.name} (${testUser.email})`);
  console.log(`Profile URL: /profile/${testUser.permalink}\n`);

  const books = getConvexData('queries/books:listBooks', '{"limit":5}');
  check('listBooks returns real data', Array.isArray(books) && books.length > 0, { count: books?.length });

  if (!books.length) {
    console.error('\nNo books found. Exiting.');
    process.exit(1);
  }

  const testBook = books[0];
  console.log(`Using book: ${testBook.title} (${testBook.supabaseId})\n`);

  // Launch browser
  const browser = await chromium.launch({ headless: true });
  const context = await browser.newContext();
  const page = await context.newPage();

  // Collect console errors
  const consoleErrors = [];
  page.on('console', msg => {
    if (msg.type() === 'error') {
      consoleErrors.push(msg.text());
    }
  });
  page.on('pageerror', err => {
    consoleErrors.push(err.message);
  });

  try {
    // Test 1: Homepage loads
    console.log('[Test 1] Homepage load...');
    await page.goto(URL, { waitUntil: 'networkidle', timeout: 30000 });
    check('Homepage responds', page.url().startsWith(URL));
    const title = await page.title();
    check('Homepage has correct title', title.includes("Author's Info") || title.includes('Authors'), title);

    // Test 2: Profile page loads with real UUID
    console.log('\n[Test 2] Profile page load...');
    const profileUrl = `/profile/${testUser.permalink}`;
    await page.goto(URL + profileUrl, { waitUntil: 'networkidle', timeout: 30000 });
    const currentUrl = page.url();
    check('Profile page loads without error redirect', !currentUrl.includes('error'));
    const profileTitle = await page.title();
    check('Profile page has valid title', profileTitle.length > 0, profileTitle);

    // Check for console errors on profile
    const profileErrors = consoleErrors.filter(e => e.includes('Invalid') || e.includes('Error') || e.includes('undefined'));
    check('No console errors on profile', profileErrors.length === 0, profileErrors.slice(0, 3));

    // Test 3: Book page with real UUID (the original bug)
    console.log('\n[Test 3] Book page with real UUID...');
    const bookUrl = `/books/${testBook.supabaseId}`;
    await page.goto(URL + bookUrl, { waitUntil: 'networkidle', timeout: 30000 });
    const bookCurrentUrl = page.url();
    check('Book page loads without crash', !bookCurrentUrl.includes('error'));

    // Check for the specific Invalid bookId format error
    const bookIdErrors = consoleErrors.filter(e => e.includes('Invalid bookId format'));
    check('No Invalid bookId format error (original bug fixed)', bookIdErrors.length === 0, bookIdErrors);

    // Check for other console errors
    const otherErrors = consoleErrors.filter(e =>
      e.includes('Error') || e.includes('undefined') || e.includes('null')
    );
    check('No other console errors on book page', otherErrors.length === 0, otherErrors.slice(0, 3));

    // Test 4: Navigation between pages
    console.log('\n[Test 4] Navigation...');
    await page.goBack();
    await page.waitForLoadState('domcontentloaded');
    check('Navigation back works', page.url().includes(profileUrl));

    await page.goForward();
    await page.waitForLoadState('domcontentloaded');
    check('Navigation forward works', page.url().includes(testBook.supabaseId));

    // Test 5: Check no raw JWT leaks in page content
    console.log('\n[Test 5] Security checks...');
    const pageContent = await page.content();
    const jwtPattern = /eyJ[A-Za-z0-9-_]+\.eyJ[A-Za-z0-9-_]+\.[A-Za-z0-9-_]+/g;
    const jwtLeaks = (pageContent.match(jwtPattern) || []).filter(jwt => !jwt.includes('dummy'));
    check('No raw JWT tokens in page HTML', jwtLeaks.length === 0, jwtLeaks);

    // Test 6: Author page
    console.log('\n[Test 6] Author page...');
    const authors = getConvexData('queries/authors:listAuthors', '{"limit":3}');
    if (authors.length > 0) {
      const testAuthor = authors[0];
      const authorId = testAuthor.permalink || testAuthor.supabaseId;
      const authorUrl = `/author/${encodeURIComponent(authorId)}`;
      await page.goto(URL + authorUrl, { waitUntil: 'networkidle', timeout: 30000 });
      check('Author page loads', !page.url().includes('error'));
    } else {
      console.log('  ~ No authors available for testing');
    }

    // Test 7: Timeline tab
    console.log('\n[Test 7] Timeline tab...');
    if (books.length > 0) {
      const timelineBookId = books[0].supabaseId;
      const timelineUrl = `/books/${timelineBookId}?tab=timeline`;
      await page.goto(URL + timelineUrl, { waitUntil: 'networkidle', timeout: 30000 });
      check('Timeline tab loads', !page.url().includes('error'));
    }

    // Test 8: Books listing
    console.log('\n[Test 8] Books listing...');
    await page.goto(URL + '/books', { waitUntil: 'networkidle', timeout: 30000 });
    check('Books listing page loads', !page.url().includes('error'));

    // Test 9: Entity images endpoint
    console.log('\n[Test 9] Entity images API...');
    const imageUrl = `/api/entity-images?entityId=${testUser.supabaseId}&entityType=user`;
    const imageResponse = await page.evaluate(async (url) => {
      try {
        const res = await fetch(url);
        return { status: res.status, ok: res.ok };
      } catch (e) {
        return { status: 0, ok: false, error: e.message };
      }
    }, imageUrl);
    check('Entity images API responds', imageResponse.ok || imageResponse.status < 500, imageResponse);

    // Final summary of all console errors
    console.log('\n[Test 10] Final console error scan...');
    const criticalErrors = consoleErrors.filter(e =>
      e.includes('Invalid bookId format') ||
      e.includes('TypeError') ||
      e.includes('ReferenceError') ||
      e.includes('Cannot read properties')
    );
    check('No critical JS errors during full test run', criticalErrors.length === 0, criticalErrors);

  } finally {
    await browser.close();
  }

  // Summary
  console.log('\n' + '='.repeat(50));
  console.log(`Passed: ${passed}`);
  console.log(`Failed: ${failures}`);
  console.log('='.repeat(50));

  if (failures > 0) {
    console.log('\nSome tests failed. Review output above.');
    process.exit(1);
  } else {
    console.log('\nAll tests passed! Production data loaded successfully.');
  }
};

main().catch(err => {
  console.error('Test runner error:', err?.message || err);
  process.exit(1);
});
