#!/usr/bin/env python3
"""Get exact table counts from both Supabase and Convex."""

import os
import psycopg2
import subprocess
import json
import sys

# Supabase connection (credentials come from the environment, never hardcoded)
SUPABASE_HOST = os.environ.get("SUPABASE_DB_HOST", "db.adccinsmmmocxeylisbn.supabase.co")
SUPABASE_PORT = int(os.environ.get("SUPABASE_DB_PORT", "5432"))
SUPABASE_USER = os.environ.get("SUPABASE_DB_USER", "postgres")
SUPABASE_PASSWORD = os.environ["SUPABASE_DB_PASSWORD"]
SUPABASE_DB = os.environ.get("SUPABASE_DB_NAME", "postgres")

def get_supabase_counts():
    """Get row counts for all user tables in Supabase."""
    conn = None
    try:
        conn = psycopg2.connect(
            host=SUPABASE_HOST,
            port=SUPABASE_PORT,
            user=SUPABASE_USER,
            password=SUPABASE_PASSWORD,
            dbname=SUPABASE_DB
        )
        cur = conn.cursor()
        
        # Get all user tables (excluding system schemas)
        cur.execute("""
            SELECT table_schema, table_name 
            FROM information_schema.tables 
            WHERE table_schema NOT IN ('pg_catalog', 'information_schema')
            AND table_type = 'BASE TABLE'
            ORDER BY table_schema, table_name
        """)
        tables = cur.fetchall()
        
        results = []
        total_rows = 0
        for schema, table in tables:
            try:
                cur.execute(f'SELECT COUNT(*) FROM "{schema}"."{table}"')
                count = cur.fetchone()[0]
                total_rows += count
                results.append({
                    "table": f"{schema}.{table}",
                    "count": count
                })
            except Exception as e:
                results.append({
                    "table": f"{schema}.{table}",
                    "count": -1,
                    "error": str(e)
                })
        
        return {
            "source": "Supabase",
            "tables": len(results),
            "total_rows": total_rows,
            "details": results
        }
    finally:
        if conn:
            conn.close()

def get_convex_local_counts():
    """Get row counts from local Convex using data command."""
    cmd = ["npx", "convex", "data"]
    result = subprocess.run(cmd, capture_output=True, text=True, cwd=r"c:\Users\cshan\OneDrive\Desktop\Projects\new\v0-4-11-2025-authors-info-2")
    
    lines = result.stdout.strip().split('\n')
    results = []
    
    for line in lines:
        parts = line.split()
        if parts and not line.startswith('Name'):
            table = parts[0]
            # Try to get count
            count_cmd = [
                "npx", "convex", "data", table, "--limit", "100000", "--format", "jsonl"
            ]
            count_result = subprocess.run(count_cmd, capture_output=True, text=True, cwd=r"c:\Users\cshan\OneDrive\Desktop\Projects\new\v0-4-11-2025-authors-info-2")
            
            count = 0
            for l in count_result.stdout.split('\n'):
                l = l.strip()
                if l.startswith('{'):
                    try:
                        json.loads(l)
                        count += 1
                    except:
                        pass
            
            results.append({"table": table, "count": count})
    
    return {
        "source": "Convex Local",
        "tables": len(results),
        "total_rows": sum(r["count"] for r in results),
        "details": results
    }

def main():
    print("=" * 80)
    print("SUPABASE TABLE COUNTS")
    print("=" * 80)
    
    supabase_data = get_supabase_counts()
    print(f"Total Tables: {supabase_data['tables']}")
    print(f"Total Rows: {supabase_data['total_rows']}")
    print()
    
    for item in sorted(supabase_data['details'], key=lambda x: (-x['count'], x['table'])):
        error = ""
        if 'error' in item:
            error = f" (ERROR: {item['error']})"
        print(f"  {item['table']:50} {item['count']:>10}{error}")
    
    print()
    print("=" * 80)
    print("CONVEX LOCAL TABLE COUNTS")
    print("=" * 80)
    
    convex_data = get_convex_local_counts()
    print(f"Total Tables: {convex_data['tables']}")
    print(f"Total Rows: {convex_data['total_rows']}")
    print()
    
    for item in sorted(convex_data['details'], key=lambda x: (-x['count'], x['table'])):
        print(f"  {item['table']:50} {item['count']:>10}")
    
    print()
    print("=" * 80)
    print("COMPARISON (Key Tables)")
    print("=" * 80)
    
    # Extract just table names (without schema prefix) for matching
    supabase_dict = {}
    for item in supabase_data['details']:
        t = item['table'].split('.')[-1]  # Get table name only
        supabase_dict[t] = item['count']
    
    convex_dict = {}
    for item in convex_data['details']:
        convex_dict[item['table']] = item['count']
    
    all_tables = set(supabase_dict.keys()) | set(convex_dict.keys())
    
    key_tables = ['users', 'authors', 'books', 'follows', 'group_members', 'groups', 
                  'images', 'notifications', 'profiles', 'publishers', 'reviews', 'chapters']
    
    print(f"{'Table':<25} {'Supabase':>12} {'Convex':>12} {'Match':>10}")
    print("-" * 80)
    
    matched = 0
    diff_count = 0
    missing_supabase = 0
    missing_convex = 0
    
    for table in sorted(all_tables):
        sup = supabase_dict.get(table, 0)
        cvx = convex_dict.get(table, 0)
        
        if sup == 0 and cvx == 0:
            missing_supabase += 1
        elif sup != cvx:
            diff_count += 1
        
        match_str = "✓" if sup == cvx else f"✗ ({cvx:+d})"
        print(f"  {table:<25} {sup:>12} {cvx:>12} {match_str:>10}")
    
    print()
    print("=" * 80)
    print("SUMMARY")
    print("=" * 80)
    print(f"Supabase tables:     {supabase_data['tables']}")
    print(f"Convex tables:       {convex_data['tables']}")
    print(f"Tables with same count: {sum(1 for t in all_tables if supabase_dict.get(t, 0) == convex_dict.get(t, 0))}")
    print(f"Tables with different count: {diff_count}")

if __name__ == "__main__":
    main()
