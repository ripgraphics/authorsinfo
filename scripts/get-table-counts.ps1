$ErrorActionPreference = "SilentlyContinue"
chcp 65001 | Out-Null

$results = @()
$tables = @(
    "achievements", "activity_log", "authors", "books", "book_authors", 
    "follows", "group_members", "groups", "images", "notifications", 
    "profiles", "publishers", "reviews", "users", "comments", 
    "events", "reading_progress", "book_clubs", "direct_conversations"
)

foreach ($table in $tables) {
    Write-Host "Counting $table..."
    try {
        $output = npx convex data $table --limit 100000 --format jsonl 2>&1 | Out-String
        $count = ($output -split "`n" | Where-Object { $_ -match '^\{' }).Count
        $results += [PSCustomObject]@{ Table = $table; Count = $count }
        Write-Host "  -> $count rows" -ForegroundColor Green
    } catch {
        $results += [PSCustomObject]@{ Table = $table; Count = -1; Error = $_.Exception.Message }
        Write-Host "  -> ERROR: $($_.Exception.Message)" -ForegroundColor Red
    }
}

# Output as JSON
$results | ConvertTo-Json -Depth 5
