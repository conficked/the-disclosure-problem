#!/usr/bin/env python3
"""Ingest DVIDS video metadata collected from the PURSUE page origin."""
import json, os, sqlite3, re
from datetime import datetime, timezone

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
RAW = os.path.join(ROOT, "raw", "dvids", "dvids_metadata.json")
DB = os.path.join(ROOT, "data", "uap.db")

def clean(s):
    if isinstance(s, (dict, list)):
        try:
            s = "; ".join(str(v) for v in (s.values() if isinstance(s, dict) else s) if v)
        except Exception:
            s = json.dumps(s, ensure_ascii=False)
    if not isinstance(s, str):
        return s
    return re.sub(r"\s+", " ", s).strip()

def main():
    data = json.load(open(RAW))
    con = sqlite3.connect(DB)
    con.executescript("""
    DROP TABLE IF EXISTS dvids_assets;
    CREATE TABLE dvids_assets (
      id TEXT PRIMARY KEY,
      title TEXT,
      description TEXT,
      date TEXT,
      date_published TEXT,
      unit_name TEXT,
      branch TEXT,
      location TEXT,
      credit TEXT,
      virin TEXT,
      duration REAL,
      url TEXT,
      mp4_url TEXT,
      mp4_bytes INTEGER,
      hls_url TEXT,
      thumbnail TEXT,
      keywords TEXT,
      raw_json TEXT,
      fetched_at TEXT
    );
    """)
    now = datetime.now(timezone.utc).isoformat(timespec="seconds")
    n = 0
    for vid, payload in data.items():
        r = payload.get("results") if isinstance(payload, dict) else None
        if isinstance(r, list):
            r = r[0] if r else None
        if not isinstance(r, dict):
            continue
        thumb = r.get("thumbnail")
        if isinstance(thumb, dict):
            thumb = thumb.get("url")
        files = r.get("files") or []
        mp4 = next((f for f in files if isinstance(f, dict) and str(f.get("type","")).startswith("video/mp4")), {})
        con.execute("""INSERT OR REPLACE INTO dvids_assets
          (id,title,description,date,date_published,unit_name,branch,location,credit,virin,duration,url,mp4_url,mp4_bytes,hls_url,thumbnail,keywords,raw_json,fetched_at)
          VALUES (?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?)""", (
            r.get("id") or f"video:{vid}", clean(r.get("title")), clean(r.get("description")),
            r.get("date"), r.get("date_published"), clean(r.get("unit_name")),
            clean(r.get("branch")), clean(r.get("location")), clean(r.get("credit")),
            r.get("virin"), r.get("duration"), r.get("url"),
            mp4.get("src"), mp4.get("size"), r.get("hls_url"),
            thumb, clean(r.get("keywords")),
            json.dumps(r, ensure_ascii=False), now))
        n += 1
    con.commit()
    print("dvids assets:", n)
    print("with hls:", con.execute("SELECT COUNT(*) FROM dvids_assets WHERE hls_url IS NOT NULL AND hls_url!=''").fetchone()[0])
    con.close()

if __name__ == "__main__":
    main()
