#!/usr/bin/env python3
"""Download RG 615 PDFs referenced by nara_items."""
import os, sqlite3, json, time, hashlib, sys, urllib.request

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
DB = os.path.join(ROOT, "data", "uap.db")
OUT = os.path.join(ROOT, "documents", "nara")
os.makedirs(OUT, exist_ok=True)

def get(url, dest, timeout=120):
    req = urllib.request.Request(url, headers={
        "User-Agent": "UAP-records-archive/1.0 (research compilation)",
        "Accept": "application/pdf,*/*",
    })
    with urllib.request.urlopen(req, timeout=timeout) as r, open(dest, "wb") as f:
        while True:
            b = r.read(1 << 20)
            if not b:
                break
            f.write(b)

def main():
    con = sqlite3.connect(DB)
    con.row_factory = sqlite3.Row
    n_ok = n_fail = n_skip = 0
    for row in con.execute("SELECT naid, objects_json FROM nara_items WHERE objects_json!='[]'"):
        objs = json.loads(row["objects_json"])
        for o in objs:
            url = o.get("url")
            if not url:
                continue
            fn = o.get("filename") or os.path.basename(url)
            dest = os.path.join(OUT, f"{row['naid']}_{fn}")
            if os.path.exists(dest) and os.path.getsize(dest) > 500:
                n_skip += 1
                continue
            try:
                get(url, dest)
                n_ok += 1
            except Exception as e:
                n_fail += 1
                print("FAIL", row["naid"], url, e, flush=True)
                continue
            if (n_ok + n_skip) % 50 == 0:
                print(f"downloaded {n_ok}, skipped {n_skip}, failed {n_fail}", flush=True)
            time.sleep(0.4)
    print(f"done: ok={n_ok} skip={n_skip} fail={n_fail}", flush=True)

if __name__ == "__main__":
    main()
