#!/usr/bin/env python3
"""Crawl the NARA catalog for RG 615 (UAP Records Collection) items."""
import json, sqlite3, time, urllib.request, urllib.parse, os, sys
from datetime import datetime, timezone

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
DB = os.path.join(ROOT, "data", "uap.db")
BASE = "https://catalog.archives.gov/proxy/records/search"

def fetch(q, page, limit=100):
    url = f"{BASE}?" + urllib.parse.urlencode({"q": q, "limit": limit, "page": page})
    req = urllib.request.Request(url, headers={
        "Accept": "application/json",
        "User-Agent": "UAP-records-archive/1.0 (research compilation)",
    })
    with urllib.request.urlopen(req, timeout=60) as r:
        return json.loads(r.read().decode("utf-8"))

def extract(hit):
    s = hit.get("_source", {})
    rec = s.get("record", {})
    anc = rec.get("ancestors", []) or []
    rg = None
    series = None
    for a in anc:
        if a.get("levelOfDescription") == "recordGroup":
            rg = a
        if a.get("levelOfDescription") == "series":
            series = a
    objs = rec.get("digitalObjects") or []
    ident = None
    for v in rec.get("variantControlNumbers") or []:
        if "UAP Record Identifier" in (v.get("note") or ""):
            ident = v.get("number")
    dates = rec.get("inclusiveStartDate") or {}
    return {
        "naid": hit.get("_id"),
        "title": rec.get("title"),
        "level": rec.get("levelOfDescription"),
        "record_group": (rg or {}).get("recordGroupNumber"),
        "record_group_title": (rg or {}).get("title"),
        "series_title": (series or {}).get("title"),
        "series_naid": (series or {}).get("naId"),
        "uap_id": ident,
        "accession": ",".join(rec.get("accessionNumbers") or []),
        "scope": (rec.get("scopeAndContentNote") or "")[:4000],
        "date_start": (dates.get("logicalDate") if isinstance(dates, dict) else None),
        "objects": [{"url": o.get("objectUrl"), "filename": o.get("objectFilename"),
                     "bytes": o.get("objectFileSize"), "type": o.get("objectType")}
                    for o in objs if o.get("objectUrl")],
        "raw": json.dumps(s, ensure_ascii=False),
    }

def main():
    con = sqlite3.connect(DB)
    con.executescript("""
    DROP TABLE IF EXISTS nara_items;
    CREATE TABLE nara_items (
      naid TEXT PRIMARY KEY,
      title TEXT,
      level TEXT,
      record_group INTEGER,
      record_group_title TEXT,
      series_title TEXT,
      series_naid TEXT,
      uap_id TEXT,
      accession TEXT,
      scope TEXT,
      date_start TEXT,
      objects_json TEXT,
      raw_json TEXT,
      query TEXT,
      fetched_at TEXT
    );
    CREATE INDEX idx_nara_uap ON nara_items(uap_id);
    """)
    now = datetime.now(timezone.utc).isoformat(timespec="seconds")
    total_new = 0
    for q in ["UAP", "UFO"]:
        page = 1
        while page <= 60:
            try:
                d = fetch(q, page)
            except Exception as e:
                print("fetch error", q, page, e, flush=True)
                time.sleep(5)
                break
            hits = d.get("body", {}).get("hits", {}).get("hits", [])
            if not hits:
                break
            added = 0
            for h in hits:
                it = extract(h)
                if it["record_group"] != 615:
                    continue
                con.execute("""INSERT OR REPLACE INTO nara_items
                  (naid,title,level,record_group,record_group_title,series_title,series_naid,
                   uap_id,accession,scope,date_start,objects_json,raw_json,query,fetched_at)
                  VALUES (?,?,?,?,?,?,?,?,?,?,?,?,?,?,?)""",
                  (it["naid"], it["title"], it["level"], it["record_group"], it["record_group_title"],
                   it["series_title"], it["series_naid"], it["uap_id"], it["accession"], it["scope"],
                   it["date_start"], json.dumps(it["objects"]), it["raw"], q, now))
                added += 1
            con.commit()
            total_new += added
            print(f"{q} page {page}: {len(hits)} hits, {added} RG615, total {total_new}", flush=True)
            if added == 0 and page > 3:
                print("no more RG615 hits, stopping", q, flush=True)
                break
            page += 1
            time.sleep(1.2)
    print("nara items:", con.execute("SELECT COUNT(*) FROM nara_items").fetchone()[0])
    print("with objects:", con.execute("SELECT COUNT(*) FROM nara_items WHERE objects_json != '[]'").fetchone()[0])
    con.close()

if __name__ == "__main__":
    main()
