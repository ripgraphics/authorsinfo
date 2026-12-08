"""Test app pages and capture all console errors."""
from playwright.sync_api import sync_playwright
import sys

BASE_URL = "http://localhost:3034"
all_errors = []
console_messages = []

with sync_playwright() as p:
    browser = p.chromium.launch(headless=True)
    context = browser.new_context()
    
    # Track console messages globally
    def handle_console(msg):
        console_messages.append((msg.type, msg.text[:200]))
        if msg.type == "error":
            all_errors.append((msg.text[:200], msg.url))
    
    page = context.new_page()
    page.on("console", handle_console)
    
    # Test 1: Homepage
    print("1. Testing Homepage...")
    page.goto(BASE_URL, wait_until="networkidle", timeout=30000)
    page.wait_for_timeout(2000)
    print(f"   URL: {page.url}")
    print(f"   Console messages so far: {len(console_messages)}")
    
    # Find a user link from the homepage
    users_link = page.locator("a[href*='/profile/']").first
    if users_link:
        profile_href = users_link.get_attribute("href")
        print(f"   Found profile link: {profile_href}")
        
        # Navigate to profile
        print("\n2. Testing Profile Page...")
        page.goto(BASE_URL + profile_href, wait_until="networkidle", timeout=30000)
        page.wait_for_timeout(2000)
        print(f"   URL: {page.url}")
    
    # Find an author link
    print("\n3. Testing Authors Page...")
    page.goto(BASE_URL + "/authors", wait_until="networkidle", timeout=30000)
    page.wait_for_timeout(2000)
    
    authors_links = page.locator("a[href*='/authors/']").all()
    if authors_links:
        author_href = authors_links[0].get_attribute("href")
        print(f"   Found author link: {author_href}")
        
        print("\n4. Testing Author Detail Page...")
        page.goto(BASE_URL + author_href, wait_until="networkidle", timeout=30000)
        page.wait_for_timeout(2000)
        print(f"   URL: {page.url}")
    
    # Find a book link
    print("\n5. Testing Books Page...")
    page.goto(BASE_URL + "/books", wait_until="networkidle", timeout=30000)
    page.wait_for_timeout(2000)
    
    books_links = page.locator("a[href*='/books/']").all()
    if books_links:
        book_href = books_links[0].get_attribute("href")
        print(f"   Found book link: {book_href}")
        
        print("\n6. Testing Book Detail Page...")
        page.goto(BASE_URL + book_href, wait_until="networkidle", timeout=30000)
        page.wait_for_timeout(2000)
        print(f"   URL: {page.url}")
    
    browser.close()

print("\n" + "=" * 80)
print("CONSOLE ERROR SUMMARY")
print("=" * 80)
print(f"Total console errors: {len(all_errors)}")

if all_errors:
    print("\nERRORS FOUND:")
    for err, url in all_errors[:10]:
        print(f"  [{url}] {err}")
    sys.exit(1)
else:
    print("\nNo console errors detected!")
    print("\nAll tests passed!")
    sys.exit(0)
