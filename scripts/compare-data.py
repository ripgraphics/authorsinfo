#!/usr/bin/env python3
"""Compare row counts between local and production Convex deployments."""

import subprocess
import json
import sys
from pathlib import Path

# Config
LOCAL_DEPLOYMENT = "dev"  # dev deployment name
PROD_DEPLOYMENT = "main"   # main/prod deployment name

def get_table_list(deployment):
    """Get list of all tables from a deployment."""
    cmd = ["npx", "convex", "data", "--deployment", deployment]
    result = subprocess.run(cmd, capture_output=True, text=True, cwd=Path(__file__).parent.parent)
    
    tables = []
    for line in result.stdout.split('\n'):
        line = line.strip()
        if line and not line.startswith('Error') and not line.startswith('Table'):
            # Extract table name (first word on each line)
            parts = line.split()
            if parts:
                tables.append(parts[0])
    
    return tables

def get_row_count(deployment, table, limit=100000):
    """Get approximate row count for a table."""
    cmd = ["npx", "convex", "data", table, "--limit", str(limit), "--format", "jsonl", "--deployment", deployment]
    result = subprocess.run(cmd, capture_output=True, text=True, cwd=Path(__file__).parent.parent)
    
    # Count lines that start with { (valid JSON objects)
    count = 0
    for line in result.stdout.split('\n'):
        line = line.strip()
        if line.startswith('{'):
            try:
                json.loads(line)
                count += 1
            except json.JSONDecodeError:
                pass
    
    return count

def main():
    print("=" * 80)
    print("Convex Data Comparison: Local vs Production")
    print("=" * 80)
    print()
    
    # Get table list from local first
    print(f"Getting table list from {LOCAL_DEPLOYMENT}...")
    local_tables = get_table_list(LOCAL_DEPLOYMENT)
    print(f"Found {len(local_tables)} tables in local deployment")
    
    # Get table list from prod
    print(f"Getting table list from {PROD_DEPLOYMENT}...")
    prod_tables = get_table_list(PROD_DEPLOYMENT)
    print(f"Found {len(prod_tables)} tables in prod deployment")
    print()
    
    # Compare
    local_set = set(local_tables)
    prod_set = set(prod_tables)
    
    print("Tables only in LOCAL:")
    for t in sorted(local_set - prod_set):
        print(f"  - {t}")
    
    print("\nTables only in PROD:")
    for t in sorted(prod_set - local_set):
        print(f"  - {t}")
    
    # Common tables
    common_tables = local_set & prod_set
    print(f"\nCommon tables: {len(common_tables)}")
    
    # Row count comparison for key tables
    key_tables = ['users', 'authors', 'books', 'follows', 'notifications', 
                  'group_members', 'groups', 'images', 'profiles', 'publishers']
    
    print("\n" + "=" * 80)
    print("Row Count Comparison (key tables)")
    print("=" * 80)
    print(f"{'Table':<25} {'Local':>10} {'Prod':>10} {'Match':>10}")
    print("-" * 80)
    
    comparisons = []
    for table in sorted(key_tables):
        if table in common_tables:
            local_count = get_row_count(LOCAL_DEPLOYMENT, table)
            prod_count = get_row_count(PROD_DEPLOYMENT, table)
            match = "✓" if local_count == prod_count else f"✗ ({prod_count - local_count:+d})"
            print(f"{table:<25} {local_count:>10} {prod_count:>10} {match:>10}")
            comparisons.append((table, local_count, prod_count))
    
    # Now do ALL common tables
    print("\n" + "=" * 80)
    print("All Table Comparisons")
    print("=" * 80)
    
    missing_local = []
    missing_prod = []
    different_counts = []
    matching = []
    
    for table in sorted(common_tables):
        if table in key_tables:
            continue  # Already done
        
        local_count = get_row_count(LOCAL_DEPLOYMENT, table)
        prod_count = get_row_count(PROD_DEPLOYMENT, table)
        
        if local_count == 0:
            missing_local.append(table)
        elif prod_count == 0:
            missing_prod.append(table)
        elif local_count != prod_count:
            different_counts.append((table, local_count, prod_count))
        else:
            matching.append(table)
    
    print(f"\nMatching counts: {len(matching)}")
    print(f"Missing from local: {len(missing_local)}")
    for t in missing_local[:20]:
        print(f"  - {t}")
    if len(missing_local) > 20:
        print(f"  ... and {len(missing_local) - 20} more")
    
    print(f"\nMissing from prod: {len(missing_prod)}")
    for t in missing_prod[:20]:
        print(f"  - {t}")
    if len(missing_prod) > 20:
        print(f"  ... and {len(missing_prod) - 20} more")
    
    print(f"\nDifferent counts: {len(different_counts)}")
    for t, l, p in different_counts[:20]:
        print(f"  - {t}: local={l}, prod={p}")
    if len(different_counts) > 20:
        print(f"  ... and {len(different_counts) - 20} more")
    
    print("\n" + "=" * 80)
    print("SUMMARY")
    print("=" * 80)
    total_local = sum(get_row_count(LOCAL_DEPLOYMENT, t) for t in common_tables)
    total_prod = sum(get_row_count(PROD_DEPLOYMENT, t) for t in common_tables)
    print(f"Total rows (common tables) - Local: {total_local}, Prod: {total_prod}")
    print(f"Tables with matching counts: {len(matching)}")
    print(f"Tables missing from local: {len(missing_local)}")
    print(f"Tables with different counts: {len(different_counts)}")

if __name__ == "__main__":
    main()
