"""Test key app pages for errors."""
from playwright.sync_api import sync_playwright
import sys

BASE_URL = "http://localhost:3034"
FAILURES = []

def log_error(page, title, error_msg):
    FAILURES.append((title, error_msg))
    print(f"❌ {title}: {error_msg}")

def check_page_error(page, page_name):
    """Check for console errors on a page."""
    errors = [m.text for m in page.context.new_page().evaluate('() => window.__consoleErrors || []')]
    return errors

pages_to_test = [
    ("/", "Homepage"),
    ("/authors", "Authors List"),
    ("/books", "Books List"),
]

# Get a user ID from local Convex data for testing
USER_ID = None
AUTHOR_ID = None

with sync_playwright() as p:
    browser = p.chromium.launch(headless=True)
    
    # First, get test data
    context = browser.new_context()
    
    # Try to access a known book or author page
    try:
        # Test homepage first
        print("Testing Homepage...")
        page = context.new_page()
        page.on("console", lambda msg: print(f"  Console [{msg.type}]: {msg.text[:100]}"))
        page.goto(BASE_URL, wait_until="networkidle", timeout=30000)
        page.wait_for_selector("main", timeout=10000)
        
        # Check for any error messages in the page
        content = page.content()
        if "error" in content.lower() and "invalid" in content.lower():
            log_error(page, "Homepage", "Contains error message")
        else:
            print("✓ Homepage loaded without obvious errors")
        
    except Exception as e:
        log_error(page, "Homepage", str(e)[:200])
    
    # Test authors list
    try:
        print("\nTesting Authors List...")
        page = context.new_page()
        page.on("console", lambda msg: print(f"  Console [{msg.type}]: {msg.text[:100]}"))
        page.goto(f"{BASE_URL}/authors", wait_until="networkidle", timeout=30000)
        page.wait_for_timeout(2000)
        
        # Look for navigation links to get real IDs
        links = page.locator("a[href*='/authors/']").all()
        if links:
            href = links[0].get_attribute("href")
            print(f"  Found author link: {href}")
            
            # Extract author ID
            parts = href.split("/")
            author_id = parts[-1] if len(parts) > 0 else None
            
            # Try to navigate to the author detail page
            if author_id:
                print(f"\nTesting Author Detail: {author_id}...")
                page.goto(f"{BASE_URL}{href}", wait_until="networkidle", timeout=30000)
                page.wait_for_selector("main", timeout=10000)
                
                # Check for errors
                if page.locator('text=/Invalid|Error|not found/i').count() > 0:
                    log_error(page, "Author Detail", "Page shows error/not found")
                else:
                    print(f"✓ Author page loaded for {author_id}")
                    
    except Exception as e:
        log_error(page, "Authors List", str(e)[:200])
    
    # Test books list
    try:
        print("\nTesting Books List...")
        page = context.new_page()
        page.on("console", lambda msg: print(f"  Console [{msg.type}]: {msg.text[:100]}"))
        page.goto(f"{BASE_URL}/books", wait_until="networkidle", timeout=30000)
        page.wait_for_timeout(2000)
        
        # Look for book links
        links = page.locator("a[href*='/books/']").all()
        if links:
            href = links[0].get_attribute("href")
            print(f"  Found book link: {href}")
            
            parts = href.split("/")
            book_id = parts[-1] if len(parts) > 0 else None
            
            if book_id:
                print(f"\nTesting Book Detail: {book_id}...")
                page.goto(f"{BASE_URL}{href}", wait_until="networkidle", timeout=30000)
                page.wait_for_selector("main", timeout=10000)
                
                if page.locator('text=/Invalid|Error|not found/i').count() > 0:
                    log_error(page, "Book Detail", "Page shows error/not found")
                else:
                    print(f"✓ Book page loaded for {book_id}")
                    
    except Exception as e:
        log_error(page, "Books List", str(e)[:200])
    
    browser.close()

print("\n" + "=" * 60)
print(f"RESULTS: {len(FAILURES)} failures detected")
if FAILURES:
    print("FAILED TESTS:")
    for name, err in FAILURES:
        print(f"  - {name}: {err}")
    sys.exit(1)
else:
    print("All tests passed!")
    sys.exit(0)
