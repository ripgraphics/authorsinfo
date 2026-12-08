"""Simple browser test - navigate to key pages and capture errors."""
from playwright.sync_api import sync_playwright
import sys

BASE_URL = "http://localhost:3034"
errors = []

with sync_playwright() as p:
    browser = p.chromium.launch(headless=True)
    context = browser.new_context()
    
    # Test homepage with error catching
    print("Testing Homepage...")
    page = context.new_page()
    console_errors = []
    page.on("console", lambda msg: console_errors.append((msg.type, msg.text[:100])))
    
    try:
        response = page.goto(BASE_URL, wait_until="domcontentloaded", timeout=30000)
        page.wait_for_timeout(3000)  # Wait for JS to execute
        
        # Check for errors in console
        critical_errors = [e for e in console_errors if e[0] == "error"]
        if critical_errors:
            print(f"  Console errors found: {len(critical_errors)}")
            for err_type, err_msg in critical_errors[:3]:
                print(f"    [{err_type}] {err_msg[:80]}")
        
        # Check URL
        current_url = page.url
        print(f"  Current URL: {current_url}")
        
        # Try to find navigation links
        authors_link = page.locator("a[href*='/authors']").first
        books_link = page.locator("a[href*='/books']").first
        
        if authors_link:
            authors_href = authors_link.get_attribute("href")
            print(f"  Found Authors link: {authors_href}")
            
            # Navigate to authors page
            print("\nTesting Authors Page...")
            page.goto(BASE_URL + authors_href, wait_until="domcontentloaded", timeout=30000)
            page.wait_for_timeout(3000)
            print(f"  Authors URL: {page.url}")
            
            # Get author IDs from URLs
            author_links = page.locator("a[href*='/authors/']").all()
            print(f"  Found {len(author_links)} author detail links")
            
        if books_link:
            books_href = books_link.get_attribute("href")
            print(f"\nFound Books link: {books_href}")
            
            # Navigate to books page
            print("\nTesting Books Page...")
            page.goto(BASE_URL + books_href, wait_until="domcontentloaded", timeout=30000)
            page.wait_for_timeout(3000)
            print(f"  Books URL: {page.url}")
            
            # Get book IDs from URLs
            book_links = page.locator("a[href*='/books/']").all()
            print(f"  Found {len(book_links)} book detail links")
            
            if book_links:
                book_href = book_links[0].get_attribute("href")
                print(f"\nTesting Book Detail: {book_href}")
                page.goto(BASE_URL + book_href, wait_until="domcontentloaded", timeout=30000)
                page.wait_for_timeout(3000)
                print(f"  Book URL: {page.url}")
                
                # Check for errors on this page
                book_console_errors = [e for e in page.evaluate('() => window.__consoleErrors || []')]
                if book_console_errors:
                    print(f"  Book page console errors: {book_console_errors[:3]}")
                    
    except Exception as e:
        print(f"  ERROR: {str(e)[:200]}")
    
    browser.close()

print("\n" + "=" * 60)
print("TEST COMPLETE")
