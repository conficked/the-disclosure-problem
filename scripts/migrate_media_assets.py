#!/usr/bin/env python3
"""Create media_assets and load data/media/manifest.csv. Additive only.

Never drops or rewrites records, documents, record_documents, or dvids_assets.
Re-running replaces media_assets from the manifest.
"""
from __future__ import annotations

import csv
import os
import sqlite3
import sys

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
DB = os.path.join(ROOT, "data", "uap.db")
MANIFEST = os.path.join(ROOT, "data", "media", "manifest.csv")
SCHEMA = os.path.join(ROOT, "scripts", "schema_media_assets.sql")

PROTECTED = [
    "records", "documents", "record_documents", "dvids_assets",
]


def main() -> int:
    if not os.path.isfile(DB):
        raise SystemExit(f"missing database: {DB}")
    if not os.path.isfile(MANIFEST):
        raise SystemExit(f"missing manifest: {MANIFEST}")
    con = sqlite3.connect(DB)
    con.execute("PRAGMA foreign_keys = ON")
    before = {t: con.execute(f"SELECT COUNT(*) FROM {t}").fetchone()[0] for t in PROTECTED}
    # also snapshot protected table schemas
    schemas = {
        t: list(con.execute(f"PRAGMA table_info({t})"))
        for t in PROTECTED
    }
    con.executescript(open(SCHEMA, encoding="utf-8").read())
    rows = list(csv.DictReader(open(MANIFEST, encoding="utf-8", newline="")))
    con.execute("DELETE FROM media_assets")
    sql = """
        INSERT INTO media_assets (
            record_id, filename, tranche, type, bytes, sha256, mime,
            official_url, source_url, source_kind, r2_url, github_release_url,
            notes, fetched_at
        ) VALUES (?,?,?,?,?,?,?,?,?,?,?,?,?,?)
    """
    for r in rows:
        bytes_ = int(r["bytes"]) if r.get("bytes") else None
        sha = r.get("sha256") or None
        con.execute(sql, [
            r["record_id"],
            r["filename"],
            int(r["tranche"]) if r.get("tranche") else None,
            r.get("type") or None,
            bytes_,
            sha,
            r.get("mime") or None,
            r.get("official_url") or None,
            r.get("source_url") or None,
            r.get("source_kind") or None,
            r.get("storage_uri") or None,
            r.get("backup_uri") or None,
            r.get("notes") or None,
            r.get("fetched_at") or None,
        ])
    con.commit()
    after = {t: con.execute(f"SELECT COUNT(*) FROM {t}").fetchone()[0] for t in PROTECTED}
    after_schemas = {t: list(con.execute(f"PRAGMA table_info({t})")) for t in PROTECTED}
    n = con.execute("SELECT COUNT(*) FROM media_assets").fetchone()[0]
    n_r2 = con.execute("SELECT COUNT(*) FROM media_assets WHERE r2_url IS NOT NULL AND r2_url != ''").fetchone()[0]
    n_gh = con.execute("SELECT COUNT(*) FROM media_assets WHERE github_release_url IS NOT NULL AND github_release_url != ''").fetchone()[0]
    print(f"loaded {n} media_assets rows (r2_url={n_r2}, github_release_url={n_gh})")
    for t in PROTECTED:
        print(f"  {t}: {before[t]} -> {after[t]}")
        if before[t] != after[t] or schemas[t] != after_schemas[t]:
            raise SystemExit(f"refusing to finish: protected table {t} changed")
    con.close()
    return 0


if __name__ == "__main__":
    sys.exit(main())
