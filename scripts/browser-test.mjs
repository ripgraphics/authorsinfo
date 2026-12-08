#!/usr/bin/env node
/**
 * Comprehensive browser test using real production Convex data.
 * Run: node scripts/browser-test.mjs
 */

import { chromium } from 'playwright';
import { ConvexHttpClient } from 'convex/browser';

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

  // Get real production data
  const convex = new ConvexHttpClient(URL);

  const users = await convex.query('queries/users:listUsers', {});
  check('listUsers returns real data', Array.isArray(users) && users.length > 0, { count: users?.length });

  if (!users.length) {
    console.error('\nNo users found — cannot continue tests.');
    process.exit(1);
  }

  // Find a user with a permalink we can navigate to
  const testUser = users.find(u => u.permalink && typeof u.supabaseId === 'string');
  check('Found test user with permalink', !!testUser, testUser?.name);

  if (!testUser) {
    console.error('\nNo usable test user. Exiting.');
    process.exit(1);
  }

  console.log(`\nUsing user: ${testUser.name} (${testUser.email})`);
  console.log(`Profile URL: /profile/${testUser.permalink}\n`);

  // Get a book
  const books = await convex.query('queries/books:listBooks', { limit: 5 });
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

  try {
    // Test 1: Homepage loads
    console.log('[Test 1] Homepage load...');
    await page.goto(URL, { waitUntil: 'networkidle' });
    check('Homepage responds with HTML', page.url().startsWith(URL));
    await expect(page.locator('main')).not.toBeEmpty();

    // Test 2: Profile page loads with real UUID
    console.log('\n[Test 2] Profile page load...');
    const profileUrl = `/profile/${testUser.permalink}`;
    await page.goto(URL + profileUrl, { waitUntil: 'networkidle' });
    check('Profile page loads without crash', !page.url().includes('error'));

    // Check for console errors on profile
    const profileErrors = consoleErrors.filter(e => e.includes('Invalid') || e.includes('Error') || e.includes('undefined'));
    check('No console errors on profile', profileErrors.length === 0, profileErrors.slice(0, 3));

    // Test 3: Book page with real UUID
    console.log('\n[Test 3] Book page with real UUID...');
    const bookUrl = `/books/${testBook.supabaseId}`;
    await page.goto(URL + bookUrl, { waitUntil: 'networkidle' });
    check('Book page loads without crash', !page.url().includes('error'));

    // Check for console errors on book page
    const bookErrors = consoleErrors.filter(e => e.includes('Invalid bookId format'));
    check('No Invalid bookId format error', bookErrors.length === 0, bookErrors);

    // Test 4: Navigation between pages
    console.log('\n[Test 4] Navigation...');
    await page.goBack();
    check('Navigation back works', page.url().includes(profileUrl));

    await page.goForward();
    check('Navigation forward works', page.url().includes(bookUrl));

    // Test 5: Check no raw JWT leaks in page content
    console.log('\n[Test 5] Security checks...');
    const pageContent = await page.content();
    const jwtLeaks = (pageContent.match(/eyJ[A-Za-z0-9-_]+\.eyJ[A-Za-z0-9-_]+\.[A-Za-z0-9-_]+/g) || []).filter(jwt => !jwt.includes('dummy'));
    check('No raw JWT tokens in page HTML', jwtLeaks.length === 0, jwtLeaks);

    // Test 6: Author page
    console.log('\n[Test 6] Author page...');
    const authors = await convex.query('queries/authors:listAuthors', { limit: 3 });
    if (authors.length > 0) {
      const testAuthor = authors[0];
      const authorUrl = `/author/${encodeURIComponent(testAuthor.permalink || testAuthor.supabaseId)}`;
      await page.goto(URL + authorUrl, { waitUntil: 'networkidle' });
      check('Author page loads', !page.url().includes('error'));
    }

    // Test 7: Search functionality
    console.log('\n[Test 7] Search...');
    await page.goto(URL, { waitUntil: 'networkidle' });
    // Try searching for a known author name
    const searchQuery = testBook.title.split(' ').find(w => w.length > 4) || 'book';
    // Look for search input
    const searchInput = page.locator('input[type="search"], input[placeholder*="search" i], input[placeholder*="Search" i]').first();
    if (await searchInput.isVisible().catch(() => false)) {
      await searchInput.fill(searchQuery);
      await searchInput.press('Enter');
      await page.waitForTimeout(2000);
      check('Search navigates', page.url().includes('/search') || page.url().includes('/books'));
    } else {
      console.log('  ~ Search input not found, skipping');
    }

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
    console.log('\nAll tests passed!');
  }
};

// Polyfill expect for simple assertions
global.expect = await import('@playwright/test').then(m => m.expect);

main().catch(err => {
  console.error('Test runner error:', err);
  process.exit(1);
});
