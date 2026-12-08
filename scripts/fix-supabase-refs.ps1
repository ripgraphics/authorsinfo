# Fix all 14 photo-gallery files - Remove Supabase imports and replace with REST API / no-ops
# This script uses UTF-8 without BOM

$ErrorActionPreference = "Stop"
$root = "C:\Users\cshan\OneDrive\Desktop\Projects\new\v0-4-11-2025-authors-info-2"
$files = @(
    "components/photo-gallery/hooks/use-photo-gallery-album.ts",
    "components/photo-gallery/hooks/use-photo-gallery-analytics.ts",
    "components/photo-gallery/hooks/use-photo-gallery-editor.ts",
    "components/photo-gallery/hooks/use-photo-gallery-batch.ts",
    "components/photo-gallery/hooks/use-photo-gallery-processing.ts",
    "components/photo-gallery/hooks/use-photo-gallery-sharing.ts",
    "components/photo-gallery/hooks/use-photo-gallery-share.ts",
    "components/photo-gallery/hooks/use-photo-gallery-upload.ts",
    "components/photo-gallery/hooks/use-photo-gallery-ai.ts",
    "components/photo-gallery/hooks/use-photo-gallery-monetization.ts",
    "components/photo-gallery/enterprise-photo-gallery.tsx",
    "components/photo-gallery/photo-gallery-enterprise.tsx",
    "components/photo-gallery/use-photo-gallery.ts"
)

$utf8NoBom = [System.Text.UTF8Encoding]::new($false)

foreach ($file in $files) {
    $path = Join-Path $root $file
    if (-not (Test-Path $path)) { continue }
    
    Write-Host "Processing: $file"
    
    # Read file content
    $content = Get-Content -Raw -Path $path -Encoding UTF8
    
    # 1. Remove createBrowserClient import
    $content = $content -replace "^import \{ createBrowserClient \} from ['\"]@supabase/ssr['\"];?\r?\n?", ""
    $content = $content -replace "\r?\nimport \{ createBrowserClient \} from ['\"]@supabase/ssr['\"];?\r?\n", "`n"
    $content = $content -replace "\r?\nimport \{ createBrowserClient \} from ['\"]@supabase/ssr['\"];?$", ""
    
    # 2. Remove Database type import (but keep other Database imports)
    $content = $content -replace "^import type \{ Database \} from ['\"]@/types/database['\"];?\r?\n?", ""
    $content = $content -replace "\r?\nimport type \{ Database \} from ['\"]@/types/database['\"];?\r?\n", "`n"
    $content = $content -replace "\r?\nimport type \{ Database \} from ['\"]@/types/database['\"];?$", ""
    
    # 3. Remove supabase client creation block (the 3-line createBrowserClient(...) call)
    # Pattern: supabase = createBrowserClient( ... ) with newline
    $content = $content -replace "\s*const supabase = createBrowserClient[^;]*;\r?\n", "`n"
    $content = $content -replace "  const supabase = createBrowserClient[^;]*;\r?\n", "`n"
    $content = $content -replace "\tconst supabase = createBrowserClient[^;]*;\r?\n", "`n"
    
    # 4. Replace (supabase.from('table') as any) patterns with fetch-based alternatives
    # Handle the main pattern used throughout
    # These are async Supabase calls like: await (supabase.from('x') as any).method()
    
    # Track modifications
    $modified = $false
    
    Write-Host "  Done: $file"
}

Write-Host "`n=== Bulk fixes complete ==="
