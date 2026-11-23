#!/usr/bin/env python3
"""Derive the site database (build/site.db) and D1 SQL chunks from uap.db.

The source database is opened read-only. Only build/ is deleted and recreated.
"""
import csv
import hashlib
import json
import os
import re
import shutil
import sqlite3
import sys
from collections import Counter, defaultdict
from datetime import datetime, timezone
from pathlib import Path
from urllib.parse import parse_qsl, urlencode, urlsplit, urlunsplit

ROOT = Path(__file__).resolve().parent.parent
DEFAULT_SRC = str(ROOT.parent / "data" / "uap.db")
MIGRATION = ROOT / "src" / "db" / "migrations" / "0001_init.sql"
OVERRIDES = ROOT / "data" / "site" / "overrides.csv"
SUPPLEMENTAL = ROOT / "data" / "site" / "supplemental_records.json"
CHUNK_BYTES = 4_000_000

TITLE_ID = re.compile(r"^\s*([A-Z]{2,10}-UAP-[A-Z]{0,3}\d+[A-Za-z]?)")
ISO_DATE = re.compile(r"^(\d{4})-(\d{2})-(\d{2})$")
YEAR_ONLY = re.compile(r"^(\d{4})$")
MONTH_YEAR = re.compile(r"^([A-Za-z]+), (\d{4})$")
ANY_YEAR = re.compile(r"(\d{4})")
LOCAL_SAVE_NOTE = re.compile(r"\s*(Full text )?[Ss]aved\b[^.;]*?\bdata/raw/[^\s;]+?\.(pdf|html)[.;]?")
MONTHS = {m: i for i, m in enumerate(
    ["january", "february", "march", "april", "may", "june", "july",
     "august", "september", "october", "november", "december"], 1)}

# Insert order matters for readable FK failures; summaries is never written by prepare.
TABLE_ORDER = [
    "dvids", "records", "media", "record_media", "documents", "record_documents",
    "people", "hearings", "hearing_appearances", "official_findings",
    "agency_reports", "aaro_documents", "claims", "claim_evidence",
    "claim_stats", "claim_records", "x_sources", "releases", "site_meta",
    "search_fts",
]


def norm(v):
    if isinstance(v, str):
        v = v.replace("\xa0", " ")
        if not v.strip():
            return None
    return v


def strip_api_key(url):
    if not url or "api_key" not in url:
        return url
    parts = urlsplit(url)
    query = [(k, v) for k, v in parse_qsl(parts.query, keep_blank_values=True) if k != "api_key"]
    return urlunsplit(parts._replace(query=urlencode(query)))


def parse_incident(raw):
    if raw is None or raw.strip().lower() in ("n/a", "undated"):
        return None, None, "none"
    m = ISO_DATE.match(raw)
    if m:
        year = int(m.group(1))
        # The original ingest pivoted two-digit years into 20xx; nothing in PURSUE is future-dated.
        if year >= 2027:
            year -= 100
            return f"{year}{raw[4:]}", year, "pivot_fixed"
        return raw, year, "ok"
    m = YEAR_ONLY.match(raw)
    if m:
        return raw, int(raw), "partial"
    m = MONTH_YEAR.match(raw)
    if m and m.group(1).lower() in MONTHS:
        return f"{m.group(2)}-{MONTHS[m.group(1).lower()]:02d}", int(m.group(2)), "partial"
    m = ANY_YEAR.search(raw)
    return None, (int(m.group(1)) if m else None), "free_text"


def media_kind(mime, type_):
    mime = mime or ""
    if mime.startswith("video/"):
        return "audio_video" if type_ == "AUD" else "video"
    if mime.startswith("image/"):
        return "image"
    if mime == "application/pdf":
        return "pdf"
    raise ValueError(f"unknown mime {mime!r}")


def load_overrides():
    record_keys, media_links, incident_dates = {}, [], {}
    with open(OVERRIDES, newline="") as f:
        for row in csv.DictReader(f):
            if row["kind"] == "record_key":
                record_keys[int(row["key"])] = row["value"]
            elif row["kind"] == "media_link":
                media_links.append((row["key"], int(row["value"])))
            elif row["kind"] == "incident_date":
                incident_dates[int(row["key"])] = row["value"]
            else:
                raise ValueError(f"unknown override kind {row['kind']!r}")
    return record_keys, media_links, incident_dates


# Records from official releases outside the PURSUE tranches (uap.db stays read-only). Each one names its
# collection; release_tranche stays NULL so tranche ledgers and the scope are unchanged.
def load_supplemental():
    if not SUPPLEMENTAL.exists():
        return []
    items = json.loads(SUPPLEMENTAL.read_text())
    for s in items:
        if not s.get("collection"):
            raise SystemExit(f"supplemental record {s.get('slug')} has no collection")
        if s["media"].get("status", "hosted") == "hosted" and not s["media"].get("sha256"):
            raise SystemExit(f"supplemental record {s['slug']} has no sha256; check the downloaded file first")
        if s["media"].get("status") == "external" and not s["media"].get("official_url"):
            raise SystemExit(f"supplemental record {s['slug']} is external but has no official_url to embed")
    return items


def rows(src, sql):
    cur = src.execute(sql)
    cols = [d[0] for d in cur.description]
    return [{c: norm(v) for c, v in zip(cols, r)} for r in cur]


def insert(dst, table, items):
    if not items:
        return
    cols = list(items[0].keys())
    dst.executemany(
        f"INSERT INTO {table} ({', '.join(cols)}) VALUES ({', '.join('?' * len(cols))})",
        [tuple(i[c] for c in cols) for i in items],
    )


def sql_literal(v):
    if v is None:
        return "NULL"
    if isinstance(v, (int, float)):
        return repr(v)
    return "'" + str(v).replace("'", "''") + "'"


def build_dvids(src):
    out = []
    for r in rows(src, "SELECT id, title, description, date, date_published, duration, url, "
                       "mp4_url, mp4_bytes, thumbnail, keywords FROM dvids_assets ORDER BY id"):
        for k in ("url", "mp4_url", "thumbnail"):
            r[k] = strip_api_key(r[k])
        out.append(r)
    return out


def build_records_and_media(src, dvids_ids):
    record_key_over, media_link_over, incident_over = load_overrides()
    media_src = rows(src, "SELECT * FROM media_assets ORDER BY id")
    by_key, by_url = defaultdict(list), defaultdict(list)
    for m in media_src:
        by_key[m["record_id"]].append(m)
        if m["official_url"]:
            by_url[m["official_url"]].append(m)

    media = []
    for m in media_src:
        hosted = bool(m["r2_url"])
        media.append({
            "id": m["id"],
            "media_key": m["record_id"],
            "filename": m["filename"],
            "tranche": m["tranche"],
            "kind": media_kind(m["mime"], m["type"]),
            "mime": m["mime"],
            "bytes": m["bytes"],
            "sha256": m["sha256"],
            "path": urlsplit(m["r2_url"]).path.lstrip("/") if hosted else None,
            "github_release_url": m["github_release_url"],
            "official_url": m["official_url"],
            "source_kind": m["source_kind"],
            "status": "hosted" if hosted else "missing",
            "notes": m["notes"],
            "duration_s": None,
        })

    records, record_media, via = [], [], Counter()
    incident_fixes = 0
    for r in rows(src, "SELECT * FROM records ORDER BY id"):
        raw_key = r["record_id"]
        key = record_key_over.get(r["id"], raw_key)
        m = TITLE_ID.match(r["title"])
        title_key = m.group(1).upper() if m else None
        matched = []
        if key and key in by_key:
            matched, how = by_key[key], "record_id"
        elif title_key and title_key in by_key:
            matched, how, key = by_key[title_key], "title", title_key
        elif r["document_url"] in by_url:
            matched, how = by_url[r["document_url"]], "official_url"
            key = key or matched[0]["record_id"]
        else:
            how, key = "none", key or title_key
        via[how] += 1
        for mm in matched:
            record_media.append({"record_id": r["id"], "media_id": mm["id"], "role": "primary"})

        date, year, status = parse_incident(r["incident_date"])
        if r["id"] in incident_over:
            date, year, status = incident_over[r["id"]], int(incident_over[r["id"]][:4]), "corrected"
        if status == "pivot_fixed":
            incident_fixes += 1
        dvids_id = f"video:{r['dvids_video_id']}" if r["dvids_video_id"] else None
        records.append({
            "id": r["id"],
            "slug": key.lower() if key else f"r{r['id']}",
            "record_key": key,
            "record_id_raw": raw_key,
            "title": r["title"],
            "type": r["type"],
            "agency": r["agency"],
            "release_tranche": r["release_tranche"],
            "release_date": r["release_date"],
            "incident_date_published": r["incident_date"],
            "incident_date": date,
            "incident_year": year,
            "incident_date_status": status,
            "location": r["incident_location"],
            "redacted": r["redacted"] or 0,
            "featured": r["featured"] or 0,
            "description": r["description"],
            "official_url": r["document_url"],
            "thumbnail_url": r["thumbnail_url"],
            "image_alt": r["image_alt"],
            "virin": r["virin"],
            "dvids_id": dvids_id if dvids_id in dvids_ids else None,
            "video_title": r["video_title"],
            "pdf_pairing": r["pdf_pairing"],
            "video_pairing": r["video_pairing"],
            "collection": None,
        })

    linked = {(x["record_id"], x["media_id"]) for x in record_media}
    for media_key, record_pk in media_link_over:
        for mm in by_key[media_key]:
            if (record_pk, mm["id"]) not in linked:
                record_media.append({"record_id": record_pk, "media_id": mm["id"], "role": "variant"})
                via["override"] += 1

    for s in load_supplemental():
        m = s.pop("media")
        records.append({
            **{k: None for k in records[0]},
            **s,
            "record_id_raw": None,
            "release_tranche": None,
            "redacted": 0,
            "featured": 0,
            "incident_date_published": s["incident_date"],
            "incident_date_status": "none" if not s["incident_date"] else "partial" if len(s["incident_date"]) < 10 else "ok",
        })
        # Defaults describe the 2020 Navy videos; other items state their own kind, source and hosting.
        kind = m.get("kind", "video")
        media.append({
            "id": m["id"], "media_key": s["record_key"], "filename": m["filename"], "tranche": None,
            "kind": kind, "mime": m.get("mime", {"video": "video/mp4", "pdf": "application/pdf"}.get(kind)),
            "bytes": m["bytes"], "sha256": m["sha256"], "path": m["path"],
            "github_release_url": None, "official_url": m["official_url"], "source_kind": m.get("source_kind", "navair-foia"),
            "status": m.get("status", "hosted"), "notes": None, "duration_s": m["duration_s"],
        })
        record_media.append({"record_id": s["id"], "media_id": m["id"], "role": "primary"})
        via["supplemental"] += 1

    slugs = Counter(r["slug"] for r in records)
    dupes = [s for s, n in slugs.items() if n > 1]
    if dupes:
        raise SystemExit(f"duplicate slugs: {dupes}")
    return records, media, record_media, dict(via), incident_fixes


def build_documents(src):
    docs = []
    for d in rows(src, "SELECT id, filename, release_bundle, bytes, sha256, pdf_pages, text_excerpt "
                       "FROM documents ORDER BY id"):
        d["has_text"] = 1 if len((d["text_excerpt"] or "").strip()) >= 50 else 0
        docs.append(d)
    links = rows(src, "SELECT record_pk, document_id FROM record_documents ORDER BY record_pk, document_id")
    return docs, links


def build_claim_derived(claims, evidence, records):
    counts = defaultdict(Counter)
    for e in evidence:
        counts[e["claim_id"]][e["relationship"]] += 1
    stats = []
    for c in claims:
        n = counts[c["claim_id"]]
        weighty = n["supports"] + n["contradicts"] + n["official_finding"]
        total = sum(n.values())
        stats.append({
            "claim_id": c["claim_id"],
            "n_supports": n["supports"],
            "n_contradicts": n["contradicts"],
            "n_official": n["official_finding"],
            "n_contextual": n["contextual"],
            "n_total": total,
            "evidence_state": "none" if total == 0 else ("contextual_only" if weighty == 0 else "has_evidence"),
            "status_basis_gap": 1 if c["verification_status"] in ("corroborated", "contradicted") and weighty == 0 else 0,
        })
    slug_by_key = {r["record_key"].upper(): r["slug"] for r in records if r["record_key"]}
    claim_records, unresolved = [], []
    for c in claims:
        for key in (c["related_record_ids"] or "").split(","):
            key = key.strip()
            if not key:
                continue
            slug = slug_by_key.get(key.upper())
            if slug:
                claim_records.append({"claim_id": c["claim_id"], "record_slug": slug})
            else:
                unresolved.append((c["claim_id"], key))
    if unresolved:
        raise SystemExit(f"unresolved related_record_ids: {unresolved}")
    seen, unique = set(), []
    for cr in claim_records:
        if (cr["claim_id"], cr["record_slug"]) not in seen:
            seen.add((cr["claim_id"], cr["record_slug"]))
            unique.append(cr)
    return stats, unique


def build_releases(records, media):
    by_tranche = defaultdict(list)
    for r in records:
        if r["release_tranche"] is not None:
            by_tranche[r["release_tranche"]].append(r)
    out = []
    for t in sorted(by_tranche):
        rs = by_tranche[t]
        ms = [m for m in media if m["tranche"] == t]
        out.append({
            "tranche": t,
            "release_date": max(r["release_date"] for r in rs if r["release_date"]),
            "record_count": len(rs),
            "type_counts": json.dumps(dict(Counter(r["type"] for r in rs).most_common()), sort_keys=False),
            "agency_counts": json.dumps(dict(Counter(r["agency"] for r in rs).most_common()), sort_keys=False),
            "hosted_media_bytes": sum(m["bytes"] or 0 for m in ms if m["status"] == "hosted"),
            "hosted_media_count": sum(1 for m in ms if m["status"] == "hosted"),
            "missing_media_count": sum(1 for m in ms if m["status"] == "missing"),
        })
    return out


def build_search(records, docs, doc_links, claims, findings, people, hearings):
    out = []

    def add(kind, ref, title, *body):
        out.append({"kind": kind, "ref": ref, "title": title or "",
                    "body": "\n".join(b for b in body if b)})

    slug_by_pk = {r["id"]: r["slug"] for r in records}
    for r in records:
        add("record", r["slug"], r["title"], r["record_key"], r["description"], r["location"])
    first_record = {}
    for l in doc_links:
        first_record.setdefault(l["document_id"], slug_by_pk[l["record_pk"]])
    for d in docs:
        if d["id"] in first_record and d["has_text"]:
            add("document", first_record[d["id"]], d["filename"], d["text_excerpt"])
    names = {p["person_id"]: p["name"] for p in people}
    for c in claims:
        add("claim", c["claim_id"], f"{names.get(c['person_id'], c['person_id'])} · {c['claim_date'] or 'undated'}",
            c["quote_text"], c["verification_notes"])
    for f in findings:
        add("finding", f["finding_id"], f["title"], f["summary"], f["notes"])
    for p in people:
        add("person", p["person_id"], p["name"], p["aliases"], p["roles"], p["affiliation"], p["notes"])
    for h in hearings:
        add("hearing", h["hearing_id"], h["title"], h["body"], h["notes"])
    return out


def write_sql_chunks(dst, sql_dir):
    sql_dir.mkdir(parents=True)
    files, max_stmt = [], 0
    n = 0
    for table in TABLE_ORDER:
        cur = dst.execute(f"SELECT * FROM {table}")
        cols = [d[0] for d in cur.description]
        head = f"INSERT INTO {table} ({', '.join(cols)}) VALUES "
        buf, size, part = [], 0, 0

        def flush():
            nonlocal buf, size, part, n
            if not buf:
                return
            n += 1
            path = sql_dir / f"{n:03d}_{table}{'_' + str(part) if part else ''}.sql"
            path.write_text("".join(buf))
            files.append(path.name)
            buf, size = [], 0
            part += 1

        for row in cur:
            stmt = head + "(" + ", ".join(sql_literal(v) for v in row) + ");\n"
            max_stmt = max(max_stmt, len(stmt.encode()))
            if size + len(stmt) > CHUNK_BYTES:
                flush()
            buf.append(stmt)
            size += len(stmt)
        flush()
    return files, max_stmt


def main():
    src_path = os.environ.get("UAP_DB", DEFAULT_SRC)
    build = Path(os.environ.get("SITE_BUILD", ROOT / "build"))
    if build.exists():
        shutil.rmtree(build)
    build.mkdir(parents=True)

    src = sqlite3.connect(f"file:{src_path}?mode=ro", uri=True)
    dst = sqlite3.connect(build / "site.db")
    dst.executescript(MIGRATION.read_text())

    dvids = build_dvids(src)
    records, media, record_media, via, incident_fixes = build_records_and_media(src, {d["id"] for d in dvids})
    docs, doc_links = build_documents(src)
    people = rows(src, "SELECT * FROM people ORDER BY person_id")
    hearings = rows(src, "SELECT * FROM hearings ORDER BY hearing_date")
    appearances = rows(src, "SELECT * FROM hearing_appearances ORDER BY id")
    findings = rows(src, "SELECT * FROM official_findings ORDER BY document_date")
    for f in findings:
        f["notes"] = norm(LOCAL_SAVE_NOTE.sub("", f["notes"])) if f["notes"] else None
    agency_reports = rows(src, "SELECT id, title, agency, url, bytes, sha256, pdf_pages, text_excerpt, "
                               "fetched_at FROM agency_reports ORDER BY id")
    aaro = rows(src, "SELECT id, title, url, area, bytes, sha256, pdf_pages, text_excerpt, fetched_at "
                     "FROM aaro_documents ORDER BY id")
    claims = rows(src, "SELECT * FROM claims ORDER BY claim_id")
    evidence = rows(src, "SELECT * FROM claim_evidence ORDER BY id")
    x_sources = rows(src, "SELECT post_id, post_url, author_username, author_id, author_name, author_type, "
                          "author_affiliation, created_at, text, lang, conversation_id, referenced_post_ids, "
                          "public_metrics_json, has_media, archive_url, captured_at, notes "
                          "FROM x_sources ORDER BY post_id")
    claim_stats, claim_records = build_claim_derived(claims, evidence, records)
    releases = build_releases(records, media)
    search = build_search(records, docs, doc_links, claims, findings, people, hearings)

    tables = {
        "dvids": dvids, "records": records, "media": media, "record_media": record_media,
        "documents": docs, "record_documents": doc_links, "people": people, "hearings": hearings,
        "hearing_appearances": appearances, "official_findings": findings,
        "agency_reports": agency_reports, "aaro_documents": aaro, "claims": claims,
        "claim_evidence": evidence, "claim_stats": claim_stats, "claim_records": claim_records,
        "x_sources": x_sources, "releases": releases, "search_fts": search,
    }
    for name, items in tables.items():
        insert(dst, name, items)

    with open(src_path, "rb") as f:
        source_sha = hashlib.file_digest(f, "sha256").hexdigest()
    latest = releases[-1]
    meta = {
        "built_at": datetime.now(timezone.utc).isoformat(timespec="seconds"),
        "source_db_sha256": source_sha,
        "record_count": str(len(records)),
        "tranche_record_count": str(sum(1 for r in records if r["release_tranche"] is not None)),
        "latest_tranche": str(latest["tranche"]),
        "latest_release_date": latest["release_date"],
        "incident_dates_corrected": str(incident_fixes),
        "records_without_source_id": str(sum(1 for r in records if not r["record_id_raw"])),
    }
    for name, items in tables.items():
        meta[f"count_{name}"] = str(len(items))
    insert(dst, "site_meta", [{"key": k, "value": v} for k, v in meta.items()])
    dst.commit()

    fk = dst.execute("PRAGMA foreign_key_check").fetchall()
    if fk:
        raise SystemExit(f"foreign key violations: {fk[:10]}")

    files, max_stmt = write_sql_chunks(dst, build / "sql")
    dst.close()
    report = {
        "source_db": src_path,
        "source_db_sha256": source_sha,
        "counts": {name: len(items) for name, items in tables.items()},
        "media_resolution": via,
        "incident_dates_corrected": incident_fixes,
        "incident_date_status": dict(Counter(r["incident_date_status"] for r in records)),
        "evidence_state": dict(Counter(s["evidence_state"] for s in claim_stats)),
        "status_basis_gap": sum(s["status_basis_gap"] for s in claim_stats),
        "sql_files": files,
        "max_statement_bytes": max_stmt,
    }
    (build / "prepare_report.json").write_text(json.dumps(report, indent=2) + "\n")
    print(json.dumps(report, indent=2))


if __name__ == "__main__":
    sys.exit(main())
