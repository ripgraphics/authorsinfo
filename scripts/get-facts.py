#!/usr/bin/env python3
"""Get exact facts - table counts from Supabase."""
import os
import psycopg2
import subprocess
import json

SUPABASE_HOST = os.environ.get("SUPABASE_DB_HOST", "db.adccinsmmmocxeylisbn.supabase.co")
SUPABASE_PASSWORD = os.environ["SUPABASE_DB_PASSWORD"]

def get_supabase_facts():
    conn = None
    try:
        conn = psycopg2.connect(
            host=SUPABASE_HOST,
            port=5432,
            user="postgres",
            password=SUPABASE_PASSWORD,
            dbname="postgres",
            sslmode="require"
        )
        cur = conn.cursor()
        
        # Table count
        cur.execute("""
            SELECT COUNT(*) 
            FROM information_schema.tables 
            WHERE table_schema NOT IN ('pg_catalog', 'information_schema')
            AND table_type = 'BASE TABLE'
        """)
        table_count = cur.fetchone()[0]
        
        # Row counts for all tables
        cur.execute("""
            SELECT table_schema, table_name 
            FROM information_schema.tables 
            WHERE table_schema NOT IN ('pg_catalog', 'information_schema')
            AND table_type = 'BASE TABLE'
            ORDER BY table_schema, table_name
        """)
        tables = cur.fetchall()
        
        total_rows = 0
        details = []
        for schema, table in tables:
            try:
                cur.execute(f'SELECT COUNT(*) FROM "{schema}"."{table}"')
                count = cur.fetchone()[0]
                total_rows += count
                details.append({"table": f"{schema}.{table}", "count": count})
            except Exception as e:
                details.append({"table": f"{schema}.{table}", "count": -1, "error": str(e)})
        
        return {
            "source": "Supabase",
            "host": SUPABASE_HOST,
            "total_tables": table_count,
            "total_rows": total_rows,
            "details": details
        }
    finally:
        if conn:
            conn.close()

def get_convex_local_facts():
    """Run convex data commands to count rows."""
    cmd = ["npx", "convex", "data"]
    result = subprocess.run(cmd, capture_output=True, text=True)
    
    lines = [l.strip() for l in result.stdout.strip().split('\n') if l.strip()]
    
    # Parse table list (skip header lines)
    tables = []
    for line in lines:
        if not line.startswith('Name') and not line.startswith('|'):
            parts = line.split()
            if parts:
                tables.append(parts[0])
    
    results = []
    total_rows = 0
    for table in tables[:30]:  # First 30 tables to save time
        count_cmd = ["npx", "convex", "data", table, "--limit", "100000", "--format", "jsonl"]
        count_result = subprocess.run(count_cmd, capture_output=True, text=True)
        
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
        total_rows += count
    
    return {
        "source": "Convex Local",
        "total_tables": len(tables),
        "total_rows_sampled": total_rows,
        "tables_sampled": min(30, len(tables)),
        "details": results
    }

if __name__ == "__main__":
    print("=" * 80)
    print("FACT CHECK: Database Comparisons")
    print("=" * 80)
    
    print("\n[SUPABASE]")
    supabase_data = get_supabase_facts()
    print(f"  Total Tables: {supabase_data['total_tables']}")
    print(f"  Total Rows: {supabase_data['total_rows']}")
    
    print("\n[CONVEX LOCAL]")
    convex_data = get_convex_local_facts()
    print(f"  Total Tables: {convex_data['total_tables']}")
    print(f"  Total Rows Sampled: {convex_data['total_rows_sampled']}")
    print(f"  Tables Sampled: {convex_data['tables_sampled']}")
    
    print("\n" + "=" * 80)
    print("TOP 20 TABLES BY ROW COUNT (Supabase)")
    print("=" * 80)
    top_tables = sorted(supabase_data['details'], key=lambda x: max(x['count'], 0), reverse=True)[:20]
    for item in top_tables:
        print(f"  {item['table']:50} {item['count']:<10}")
    
    print("\n" + "=" * 80)
    print("TOP 20 TABLES BY ROW COUNT (Convex Local)")
    print("=" * 80)
    top_convex = sorted(convex_data['details'], key=lambda x: x['count'], reverse=True)[:20]
    for item in top_convex:
        print(f"  {item['table']:50} {item['count']:<10}")
