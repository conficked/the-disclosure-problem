#!/usr/bin/env python3
"""Apply expansion tables and load seed CSVs. Additive for keyed tables.

people, hearings, and official_findings use natural primary keys, so rows
are upserted with INSERT OR REPLACE. hearing_appearances has only a
surrogate id and the seed CSV has no id column, so that table is replaced
from the CSV on each run (delete-then-insert) to avoid duplicates.
Never drops or rewrites records, documents, claims, claim_evidence, or
x_sources.
"""
import csv, os, sqlite3

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
DB = os.path.join(ROOT, "data", "uap.db")
SEED = os.path.join(ROOT, "data", "seed")
SCHEMA = os.path.join(ROOT, "scripts", "schema_expansion.sql")

LOAD = {
    "people": "people.csv",
    "hearings": "hearings.csv",
    "hearing_appearances": "hearing_appearances.csv",
    "official_findings": "official_findings.csv",
}

# Tables whose seed CSV has no natural key. Re-running INSERT OR REPLACE
# would append a new surrogate row every time.
REPLACE_TABLES = {"hearing_appearances"}


def main():
    con = sqlite3.connect(DB)
    con.execute("PRAGMA foreign_keys = ON")
    con.executescript(open(SCHEMA, encoding="utf-8").read())
    before = {t: con.execute(f"SELECT COUNT(*) FROM {t}").fetchone()[0]
              for t in ["records", "documents", "people", "hearings", "hearing_appearances", "official_findings", "claims", "claim_evidence", "x_sources"]}
    for table, filename in LOAD.items():
        path = os.path.join(SEED, filename)
        rows = list(csv.DictReader(open(path, encoding="utf-8")))
        if not rows:
            continue
        if table in REPLACE_TABLES:
            con.execute(f"DELETE FROM {table}")
        cols = list(rows[0].keys())
        placeholders = ",".join(["?"] * len(cols))
        colnames = ",".join(cols)
        sql = f"INSERT OR REPLACE INTO {table} ({colnames}) VALUES ({placeholders})"
        for r in rows:
            con.execute(sql, [r[c] if r[c] != "" else None for c in cols])
        print(f"loaded {len(rows)} rows into {table}")
    con.commit()
    after = {t: con.execute(f"SELECT COUNT(*) FROM {t}").fetchone()[0]
             for t in before}
    print("counts before -> after:")
    for t in before:
        print(f"  {t}: {before[t]} -> {after[t]}")
    if after["records"] != before["records"] or after["documents"] != before["documents"]:
        raise SystemExit("refusing to finish: existing records/documents counts changed")
    con.close()

if __name__ == "__main__":
    main()
