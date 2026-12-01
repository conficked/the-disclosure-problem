#!/usr/bin/env python3
"""Catalogue the National Archives' UAP bulk-download entries that the site does not hold yet.

NARA lists its UFO/UAP holdings for bulk download at archives.gov/research/catalog/catalog-bulk-downloads/uap-bulk-download.
That page's titles are shifted against its NAIDs, so each entry is looked up in the catalog by NAID instead. Entries
already held (RG 615, Project Blue Book) are skipped. A series is expanded into its file units and items; in the
general series (Air Force photographs, air intelligence reports) only descriptions that are about UFOs are kept.
Catalogue only: the files stay at NARA. Writes site/data/site/nara_uap_records.json.
"""
import json, re, sqlite3, sys, time, urllib.parse, urllib.request
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
OUT = ROOT / "site" / "data" / "site" / "nara_uap_records.json"
BULK = "https://www.archives.gov/research/catalog/catalog-bulk-downloads/uap-bulk-download"
BASE = "https://catalog.archives.gov/proxy/records/search"
UA = "UAP-records-archive/1.0 (research compilation)"
TERM = re.compile(r"unidentified (flying|aerial|anomalous)|\bUFOs?\b|\bUAPs?\b|flying saucers?|\bsaucers?\b|"
                  r"blue ?book|unknown aerial|aerial phenomen|extraterrestrial", re.I)
# Series that cover far more than UFOs; their descendants must be about UFOs themselves.
GENERAL = {542185, 542326, 23857122}
# Progress reports and tests of the Avrocar, a real experimental aircraft, not UFO records.
SKIP = {68170, 68175, 68405}


def fetch(params):
    url = f"{BASE}?" + urllib.parse.urlencode(params)
    for attempt in range(8):
        try:
            req = urllib.request.Request(url, headers={"Accept": "application/json", "User-Agent": UA})
            with urllib.request.urlopen(req, timeout=90) as r:
                d = json.loads(r.read())
            return d.get("body", d)
        except (OSError, ValueError):
            # The catalog intermittently answers with an HTML error page; ask again.
            time.sleep(4 * (attempt + 1))
    raise SystemExit(f"no answer from {url}")


def date_of(r):
    for k in ("inclusiveStartDate", "coverageStartDate"):
        if r.get(k):
            s, e = r[k], r.get(k.replace("Start", "End")) or {}
            return s.get("logicalDate", "")[:10] if s.get("month") else str(s.get("year") or ""), str(e.get("year") or "")
    p = (r.get("productionDates") or [{}])[0]
    if p.get("year"):
        return (f"{p['year']:04d}-{p['month']:02d}-{p['day']:02d}" if p.get("day") else
                f"{p['year']:04d}-{p['month']:02d}" if p.get("month") else str(p["year"])), ""
    return "", ""


def slim(hit):
    r = hit["_source"]["record"]
    anc = sorted(r.get("ancestors") or [], key=lambda a: a.get("distance", 0))
    series = next((a for a in anc if a.get("levelOfDescription") == "series"), None)
    group = next((a for a in anc if a.get("levelOfDescription") in ("recordGroup", "collection")), None)
    start, end = date_of(r)
    return {
        "naid": int(hit["_id"]), "level": r.get("levelOfDescription"), "title": r.get("title"),
        "parent": anc[0]["title"] if anc and anc[0].get("levelOfDescription") == "fileUnit" else None,
        "series": series["title"] if series else None, "series_naid": series and series.get("naId"),
        "group": (r.get("dataControlGroup") or {}).get("groupName"),
        "record_group": (f"RG {group['recordGroupNumber']}: {group['title']}" if group and group.get("recordGroupNumber")
                         else group["title"] if group else None),
        "date": start or None, "date_end": end or None,
        "types": r.get("generalRecordsTypes") or [],
        "objects": len(r.get("digitalObjects") or []),
        "use": (r.get("useRestriction") or {}).get("status"),
        "access": (r.get("accessRestriction") or {}).get("status"),
        "foia": next((v["number"] for v in r.get("variantControlNumbers") or [] if "FOIA" in (v.get("type") or "")), None),
        "scope": (r.get("scopeAndContentNote") or "")[:1500] or None,
    }


def descendants(naid):
    found, page = {}, 1
    while True:
        b = fetch({"ancestorNaId": naid, "limit": 100, "page": page})
        hits = b["hits"]["hits"]
        for h in hits:
            found[int(h["_id"])] = slim(h)
        total = b["hits"]["total"]["value"]
        print(f"  {naid} page {page}: {len(found)}/{total}", flush=True)
        if not hits or page * 100 >= total:
            return list(found.values())
        page += 1
        time.sleep(2)


def main():
    db = sqlite3.connect(ROOT / "data" / "uap.db")
    held = {int(r[0]) for r in db.execute("SELECT naid FROM nara_items UNION SELECT series_naid FROM nara_items") if r[0]}
    bb = json.loads((ROOT / "site" / "data" / "site" / "bluebook_records.json").read_text())
    held |= {r["naid"] for r in bb} | {597821, 595175, 542184}
    req = urllib.request.Request(BULK, headers={"User-Agent": UA})
    page = urllib.request.urlopen(req, timeout=90).read().decode()
    entries = sorted({int(n) for n in re.findall(r"/bulk-downloads/uaps/zips/[\w-]+/(\d+)\.zip", page)} - held)
    print(len(entries), "entries not held", flush=True)
    out = {}
    for naid in entries:
        if naid in SKIP:
            continue
        top = slim(fetch({"naId": naid})["hits"]["hits"][0])
        time.sleep(1.5)
        if top["level"] in ("series", "collection"):
            kids = descendants(naid)
            kept = [k for k in kids if k["level"] in ("fileUnit", "item")
                    and (naid not in GENERAL or TERM.search(" ".join(filter(None, (k["title"], k["parent"], k["scope"])))))]
            # An item inside a file unit that is also listed is part of that file; keep the file unit only.
            units = {k["title"] for k in kept if k["level"] == "fileUnit"}
            kept = [k for k in kept if not (k["level"] == "item" and k["parent"] in units and naid not in GENERAL)]
            print(f"{naid} {top['title'][:60]}: {len(kept)} of {len(kids)} kept", flush=True)
            for k in kept:
                out.setdefault(k["naid"], {**k, "bulk_entry": naid})
        else:
            out.setdefault(naid, {**top, "bulk_entry": naid})
    rows = sorted((r for r in out.values() if r["naid"] not in held), key=lambda r: r["naid"])
    OUT.write_text("[\n" + ",\n".join(json.dumps(r, ensure_ascii=False) for r in rows) + "\n]\n")
    print(f"wrote {len(rows)} records to {OUT}")


if __name__ == "__main__":
    main()
