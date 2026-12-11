#!/usr/bin/env python3
"""Assert invariants on build/site.db and build/sql. Exits non-zero on any failure.

SSN-shaped matches are reported as counts only, never values.
"""
import json
import os
import re
import sqlite3
import sys
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
EXPECT_RECORDS = 16490
# Catalogue-only collections: the files stay with the UK, Canadian and U.S. National Archives (Blue Book and the other NARA UFO records), so these records have no media.
HELD_ELSEWHERE = 13011
EXPECT_CLAIMS = 387
EXPECT_EVIDENCE = 542
# Blue Book scans are added as scripts/bluebook_scans.py copies them, so their count comes from its manifest.
_BB = Path(__file__).resolve().parent.parent / "data" / "site" / "bluebook_media.json"
BLUEBOOK_HOSTED = len(json.loads(_BB.read_text())) if _BB.exists() else 0
EXPECT_MEDIA = 3489 + BLUEBOOK_HOSTED
EXPECT_MEDIA_HOSTED = 3485 + BLUEBOOK_HOSTED
EXPECT_INCIDENT_FIXES = 135

SSN = re.compile(r"(?<![\d-])\d{3}-\d{2}-\d{4}(?![\d-])")
LOCAL_PATH = re.compile(r"(^|[\s'\"(])(/home/|(documents|data|raw)/[\w.-]+/)")


def check(build):
    db = sqlite3.connect(f"file:{build / 'site.db'}?mode=ro", uri=True)
    q = lambda sql, *a: db.execute(sql, a).fetchall()
    one = lambda sql, *a: q(sql, *a)[0][0]
    failures = []

    def expect(cond, msg):
        if not cond:
            failures.append(msg)

    expect(one("SELECT count(*) FROM records") == EXPECT_RECORDS, "records count")
    expect(one("SELECT count(*) FROM records WHERE slug IS NULL") == 0, "null slugs")
    expect(one("SELECT count(DISTINCT slug) FROM records") == EXPECT_RECORDS, "slugs not unique")
    expect(one("SELECT count(*) FROM records WHERE id NOT IN (SELECT record_id FROM record_media) "
               "AND collection NOT IN ('uk-mod', 'ca-lac', 'usaf-bluebook', 'nara-uap') "
               "AND NOT (collection = 'archives-nz' AND id >= 390100)") == 0, "records without media link")
    expect(one("SELECT count(*) FROM records WHERE collection IN ('uk-mod', 'ca-lac', 'usaf-bluebook', 'nara-uap') AND official_url IS NULL") == 0,
           "catalogue-only records need a link")
    expect(one("SELECT count(*) FROM records WHERE collection IN ('uk-mod', 'ca-lac', 'usaf-bluebook', 'nara-uap')") == HELD_ELSEWHERE,
           "catalogue-only record count")
    expect(one("SELECT count(*) FROM media WHERE id NOT IN (SELECT media_id FROM record_media)") == 0,
           "media without record link")
    expect(one("SELECT count(*) FROM record_media WHERE role = 'primary'") >= EXPECT_RECORDS - HELD_ELSEWHERE,
           "every record needs a primary media row")

    expect(one("SELECT count(*) FROM records WHERE incident_date_status = 'pivot_fixed'") == EXPECT_INCIDENT_FIXES,
           "incident date corrections")
    expect(one("SELECT count(*) FROM records WHERE incident_date_status = 'pivot_fixed' "
               "AND incident_year NOT BETWEEN 1945 AND 1967") == 0, "corrected years out of 1945..1967")
    expect(one("SELECT count(*) FROM records WHERE incident_year > 2026") == 0, "incident_year > 2026")
    expect(one("SELECT count(*) FROM records WHERE (release_tranche IS NULL) != (collection IS NOT NULL)") == 0,
           "every record needs exactly one of a tranche or a collection")
    expect(one("SELECT sum(record_count) FROM releases") == one("SELECT count(*) FROM records WHERE collection IS NULL"),
           "tranche ledgers must cover every PURSUE record")
    expect(one("SELECT count(*) FROM records WHERE length(incident_date) = 10 AND incident_date > release_date") == 0,
           "incident date after the record's own release date")

    expect(one("SELECT count(*) FROM claims") == EXPECT_CLAIMS, "claims count")
    expect(one("SELECT count(*) FROM claim_evidence") == EXPECT_EVIDENCE, "claim_evidence count")
    expect(one("SELECT count(*) FROM claim_stats") == EXPECT_CLAIMS, "claim_stats coverage")
    live_none = one("SELECT count(*) FROM claims WHERE claim_id NOT IN (SELECT claim_id FROM claim_evidence)")
    expect(one("SELECT count(*) FROM claim_stats WHERE evidence_state = 'none'") == live_none,
           "evidence_state none mismatch")

    expect(one("SELECT count(*) FROM media") == EXPECT_MEDIA, "media count")
    expect(one("SELECT count(*) FROM media WHERE status = 'hosted'") == EXPECT_MEDIA_HOSTED, "hosted media count")
    expect(one("SELECT count(*) FROM media_pages") == one("SELECT sum(n) FROM (SELECT count(*) n FROM media_pages GROUP BY media_id)")
           and one("SELECT count(DISTINCT media_id) FROM media_pages") == BLUEBOOK_HOSTED + 3,
           "every Blue Book and Archives NZ file has its page sources")
    expect(one("SELECT count(*) FROM media_pages WHERE url LIKE 'http%'") == 0, "page source urls are stored without the host")
    expect(one("SELECT count(*) FROM media WHERE status = 'hosted' AND path IS NULL") == 0, "hosted media without path")
    expect(one("SELECT count(*) FROM media WHERE path LIKE '%r2.dev%' OR path LIKE 'http%'") == 0,
           "media.path must be a bare key")

    expect(q("PRAGMA foreign_key_check") == [], "foreign key violations")
    expect(one("SELECT count(*) FROM summaries") == 0, "prepare must not write summaries")

    tables = [r[0] for r in q("SELECT name FROM sqlite_master WHERE type = 'table' "
                              "AND name NOT LIKE 'sqlite_%' AND name NOT LIKE 'search_fts_%'")]
    ssn_hits, key_hits, path_hits, blank_hits = {}, {}, {}, {}
    for t in tables:
        cols = [r[1] for r in q(f"PRAGMA table_info({t})")]
        for c in cols:
            for (v,) in q(f'SELECT "{c}" FROM "{t}" WHERE typeof("{c}") = \'text\''):
                where = f"{t}.{c}"
                if SSN.search(v):
                    ssn_hits[where] = ssn_hits.get(where, 0) + 1
                if "api_key" in v:
                    key_hits[where] = key_hits.get(where, 0) + 1
                if LOCAL_PATH.search(v):
                    path_hits[where] = path_hits.get(where, 0) + 1
                if not v.strip():
                    blank_hits[where] = blank_hits.get(where, 0) + 1
    expect(not ssn_hits, f"SSN-shaped text (counts only): {ssn_hits}")
    expect(not key_hits, f"api_key in tables: {key_hits}")
    expect(not path_hits, f"local paths in tables: {path_hits}")
    expect(not blank_hits, f"empty strings not normalized to NULL: {blank_hits}")

    for f in sorted((build / "sql").glob("*.sql")):
        text = f.read_text()
        expect("api_key" not in text, f"api_key in {f.name}")
        expect(not SSN.search(text), f"SSN-shaped text in {f.name} (count {len(SSN.findall(text))})")
        expect(len(text.encode()) <= 5_000_000, f"{f.name} over 5 MB")
        longest = max((len(l.encode()) for l in text.split(";\n")), default=0)
        expect(longest < 100_000, f"{f.name} has a statement over 100 KB")

    db.close()
    return failures


def main():
    build = Path(os.environ.get("SITE_BUILD", ROOT / "build"))
    failures = check(build)
    for f in failures:
        print(f"FAIL {f}")
    if failures:
        return 1
    print("ok")
    return 0


if __name__ == "__main__":
    sys.exit(main())
