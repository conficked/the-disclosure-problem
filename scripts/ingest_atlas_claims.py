#!/usr/bin/env python3
"""Load data/research/atlas/*.json into claims and claim_evidence.

Rebuilds those two tables from the JSON files so the database matches the
files (no duplicate rows). Does not touch records, documents, or other
government-record tables. People rows must already exist (see people.csv
and migrate_expansion.py).
"""
import json, os, sqlite3, sys
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
DB = ROOT / "data" / "uap.db"
ATLAS = ROOT / "data" / "research" / "atlas"

CLAIM_COLS = [
    "claim_id", "person_id", "claim_date", "venue", "venue_detail",
    "quote_text", "quote_type", "primary_source_url", "primary_source_title",
    "claim_type", "verification_status", "verification_notes",
    "related_record_ids", "ingested_at",
]
EV_COLS = [
    "claim_id", "relationship", "source_kind", "source_title", "source_url",
    "source_date", "excerpt", "notes", "added_at",
]
ALLOWED_STATUS = {"corroborated", "contradicted", "unverified", "unfalsifiable"}
ALLOWED_REL = {"supports", "contradicts", "official_finding", "contextual"}


def blank(v):
    if v is None:
        return None
    if isinstance(v, str) and v.strip() == "":
        return ""
    return v


def main():
    con = sqlite3.connect(DB)
    con.execute("PRAGMA foreign_keys = ON")
    people = {r[0] for r in con.execute("SELECT person_id FROM people")}
    before_records = con.execute("SELECT COUNT(*) FROM records").fetchone()[0]
    before_docs = con.execute("SELECT COUNT(*) FROM documents").fetchone()[0]

    claims, evidence = [], []
    seen = {}
    files = sorted(p for p in ATLAS.glob("*.json"))
    for path in files:
        data = json.loads(path.read_text(encoding="utf-8"))
        for c in data.get("claims") or []:
            cid = c.get("claim_id")
            if not cid:
                raise SystemExit(f"{path.name}: claim missing claim_id")
            if cid in seen:
                raise SystemExit(f"duplicate claim_id {cid} in {path.name} and {seen[cid]}")
            seen[cid] = path.name
            pid = c.get("person_id")
            if pid not in people:
                raise SystemExit(f"{path.name}: unseeded person_id {pid} on {cid}")
            if c.get("verification_status") not in ALLOWED_STATUS:
                raise SystemExit(f"{path.name}: bad status on {cid}: {c.get('verification_status')}")
            row = {k: blank(c.get(k, "" if k != "claim_date" else c.get(k))) for k in CLAIM_COLS}
            # keep empty strings as "" for text fields; dates may be null
            if not row["claim_date"]:
                row["claim_date"] = None
            claims.append(row)
        for e in data.get("evidence") or []:
            cid = e.get("claim_id")
            if cid not in seen:
                raise SystemExit(f"{path.name}: evidence for unknown claim_id {cid}")
            if e.get("relationship") not in ALLOWED_REL:
                raise SystemExit(f"{path.name}: bad relationship on {cid}: {e.get('relationship')}")
            if not e.get("source_url"):
                raise SystemExit(f"{path.name}: evidence missing source_url for {cid}")
            row = {k: blank(e.get(k)) for k in EV_COLS if k != "added_at"}
            if not row.get("source_date"):
                row["source_date"] = None
            # added_at: prefer explicit, else parent claim ingested_at
            parent = next(c for c in claims if c["claim_id"] == cid)
            row["added_at"] = e.get("added_at") or parent.get("ingested_at")
            evidence.append(row)

    con.execute("DELETE FROM claim_evidence")
    con.execute("DELETE FROM claims")
    con.executemany(
        f"INSERT INTO claims ({','.join(CLAIM_COLS)}) VALUES ({','.join('?' for _ in CLAIM_COLS)})",
        [[c[k] for k in CLAIM_COLS] for c in claims],
    )
    con.executemany(
        f"INSERT INTO claim_evidence ({','.join(EV_COLS)}) VALUES ({','.join('?' for _ in EV_COLS)})",
        [[e[k] for k in EV_COLS] for e in evidence],
    )
    con.commit()
    after_records = con.execute("SELECT COUNT(*) FROM records").fetchone()[0]
    after_docs = con.execute("SELECT COUNT(*) FROM documents").fetchone()[0]
    if after_records != before_records or after_docs != before_docs:
        raise SystemExit("refusing to finish: existing records/documents counts changed")
    n_c = con.execute("SELECT COUNT(*) FROM claims").fetchone()[0]
    n_e = con.execute("SELECT COUNT(*) FROM claim_evidence").fetchone()[0]
    print(f"loaded {n_c} claims and {n_e} evidence rows from {len(files)} atlas JSON files")
    print("by status:")
    for status, n in con.execute(
        "SELECT verification_status, COUNT(*) FROM claims GROUP BY 1 ORDER BY 2 DESC"
    ):
        print(f"  {status}: {n}")
    print("by person (top):")
    for pid, n in con.execute(
        "SELECT person_id, COUNT(*) FROM claims GROUP BY 1 ORDER BY 2 DESC, 1"
    ):
        print(f"  {pid}: {n}")
    con.close()


if __name__ == "__main__":
    main()
