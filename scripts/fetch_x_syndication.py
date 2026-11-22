#!/usr/bin/env python3
"""Capture X posts through the public syndication endpoint (no API credentials).

Discovery of post ids is a separate step: ids are collected from search results
(site:x.com/<handle> <keyword>) and written to a text file, one id per line.
This script only hydrates ids into data/raw/x/syndication/<id>.json.

Usage:
  python3 scripts/fetch_x_syndication.py ids.txt
  python3 scripts/ingest_x_syndication.py
"""
import os, subprocess, sys, time, urllib.request

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
OUT = os.path.join(ROOT, "data", "raw", "x", "syndication")
UA = ("Mozilla/5.0 (X11; Linux x86_64) AppleWebKit/537.36 (KHTML, like Gecko) "
      "Chrome/126.0 Safari/537.36")


def hydrate(post_id):
    dest = os.path.join(OUT, f"{post_id}.json")
    if os.path.exists(dest) and os.path.getsize(dest) > 300:
        return "cached"
    url = f"https://cdn.syndication.twimg.com/tweet-result?id={post_id}&lang=en&token=a"
    req = urllib.request.Request(url, headers={"User-Agent": UA})
    try:
        with urllib.request.urlopen(req, timeout=20) as r:
            body = r.read()
    except Exception as e:
        return f"error {e}"
    if len(body) < 300:
        return "empty"
    with open(dest, "wb") as f:
        f.write(body)
    return "ok"


def main():
    if len(sys.argv) < 2:
        raise SystemExit(__doc__)
    os.makedirs(OUT, exist_ok=True)
    ids = [l.strip() for l in open(sys.argv[1]) if l.strip().isdigit()]
    counts = {}
    for i, pid in enumerate(ids):
        res = hydrate(pid)
        counts[res.split()[0]] = counts.get(res.split()[0], 0) + 1
        time.sleep(0.4)
    print(f"{len(ids)} ids:", counts)


if __name__ == "__main__":
    main()
