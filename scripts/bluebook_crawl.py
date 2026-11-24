#!/usr/bin/env python3
"""Crawl the NARA catalog for Project Blue Book (RG 341) file units.

Writes site/data/site/bluebook_records.json; touches nothing else. The catalog
search stops at 10,000 results, so the 10,622 case files are fetched in
slices: by month name (most titles end "Month Year"), then by year and by the
transcribers' [ILLEGIBLE]/[BLANK] marks for the rest, merged by NAID. 1947 and
1969 are left out because they match the series' own dates, i.e. everything.
"""
import json, sys, time, urllib.parse, urllib.request
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
OUT = ROOT / "site" / "data" / "site" / "bluebook_records.json"
BASE = "https://catalog.archives.gov/proxy/records/search"
UA = "UAP-records-archive/1.0 (research compilation)"
CASES = 597821
SERIES = {CASES: "case files", 595175: "administrative files", 542184: "FTD Blue Book files"}
SLICES = ["January", "February", "March", "April", "May", "June", "July", "August",
          "September", "October", "November", "December", "Spring", "Summer", "Fall", "Winter",
          "ILLEGIBLE", "BLANK", *map(str, range(1948, 1969))]


def fetch(params):
    url = f"{BASE}?" + urllib.parse.urlencode(params)
    for attempt in range(6):
        try:
            req = urllib.request.Request(url, headers={"Accept": "application/json", "User-Agent": UA})
            with urllib.request.urlopen(req, timeout=90) as r:
                body = r.read()
            if body.strip():
                d = json.loads(body)
                return d.get("body", d)
        except (OSError, ValueError) as e:
            print(f"  retry {attempt + 1}: {e!r}"[:200], file=sys.stderr)
        # The catalog sometimes answers with an empty body; back off and ask again.
        time.sleep(5 * (attempt + 1))
    raise SystemExit(f"no answer from {url}")


def slim(hit, series):
    r = hit["_source"]["record"]
    objs = r.get("digitalObjects") or []
    roll = next((m.get("note") for m in r.get("microformPublications") or []), None)
    return {
        "naid": int(hit["_id"]),
        "series": series,
        "title": r.get("title"),
        "pages": len(objs),
        "roll_note": roll,
        "access": (r.get("accessRestriction") or {}).get("status"),
        "use": (r.get("useRestriction") or {}).get("status"),
        "scope": (r.get("scopeAndContentNote") or "")[:2000] or None,
    }


def crawl(series, q=None):
    found, page = {}, 1
    while True:
        params = {"ancestorNaId": series, "limit": 100, "page": page}
        if q:
            params["q"] = q
        b = fetch(params)
        hits = b["hits"]["hits"]
        for h in hits:
            if h["_source"]["record"].get("levelOfDescription") == "fileUnit":
                found[int(h["_id"])] = slim(h, series)
        total = b["hits"]["total"]["value"]
        print(f"{series} {q or '-'} page {page}: {len(found)}/{total}", flush=True)
        if not hits or page * 100 >= min(total, 10000):
            return found, total
        page += 1
        time.sleep(2)


def main():
    records = {}
    for series in SERIES:
        if series == CASES:
            for q in SLICES:
                got, _ = crawl(series, q)
                records.update(got)
                time.sleep(2)
            got, expected = crawl(series)
            records.update(got)
            have = sum(1 for r in records.values() if r["series"] == CASES)
            print(f"case files: {have} of {expected}", flush=True)
        else:
            got, _ = crawl(series)
            records.update(got)
    rows = sorted(records.values(), key=lambda r: r["naid"])
    OUT.write_text("[\n" + ",\n".join(json.dumps(r, ensure_ascii=False) for r in rows) + "\n]\n")
    print(f"wrote {len(records)} records to {OUT}")


if __name__ == "__main__":
    main()
