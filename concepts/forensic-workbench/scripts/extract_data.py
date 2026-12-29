#!/usr/bin/env python3
"""Read-only data extractor for The Disclosure Problem Forensic Workbench.

Reads:
  - /tmp/tdp-workbench-build/site.db (built read-only via site/scripts/prepare_site_data.py)
  - site/data/site/cases.json
  - site/data/site/breakdowns.json
  - site/data/site/ocr_text.jsonl
  - site/src/lib/peopleProfiles.generated.json
  - site/src/lib/recordNotes.tsx

Writes:
  - concepts/forensic-workbench/src/data/tdpData.json

Never modifies data/uap.db, site/, or any upstream file.
"""

import html
import json
import os
import re
import sqlite3
import subprocess
import sys
from collections import Counter

REPO_ROOT = os.path.abspath(os.path.join(os.path.dirname(__file__), "..", "..", ".."))
BUILD_DIR = os.environ.get("TDP_WORKBENCH_BUILD", "/tmp/tdp-workbench-build")
SITE_DB = os.path.join(BUILD_DIR, "site.db")
REPORT_JSON = os.path.join(BUILD_DIR, "prepare_report.json")
OUT_PATH = os.path.join(
    REPO_ROOT, "concepts", "forensic-workbench", "src", "data", "tdpData.json"
)


def ensure_site_db():
    if os.path.exists(SITE_DB) and os.path.exists(REPORT_JSON):
        return
    env = os.environ.copy()
    env["SITE_BUILD"] = BUILD_DIR
    subprocess.run(
        [sys.executable, "-I", os.path.join(REPO_ROOT, "site", "scripts", "prepare_site_data.py")],
        cwd=REPO_ROOT,
        env=env,
        check=True,
    )


def parse_record_notes():
    notes_path = os.path.join(REPO_ROOT, "site", "src", "lib", "recordNotes.tsx")
    with open(notes_path, "r", encoding="utf-8") as fh:
        src = fh.read()
    notes = {}
    entry_re = re.compile(
        r'"([a-z0-9-]+)"\s*:\s*\{\s*date:\s*"([^"]+)"\s*,\s*body:\s*\(\s*<>\s*(.*?)\s*</>\s*\)\s*,?\s*\}',
        re.DOTALL,
    )
    p_re = re.compile(r"<p(?:\s+className=\"([^\"]+)\")?>(.*?)</p>", re.DOTALL)
    a_re = re.compile(r'<a\s+href="([^"]+)"[^>]*>(.*?)</a>', re.DOTALL)
    strong_re = re.compile(r"<strong>(.*?)</strong>", re.DOTALL)

    def clean_jsx_text(raw):
        text = raw.replace('{" "}', " ")
        text = re.sub(r"\s+", " ", text).strip()
        text = html.unescape(text)
        return text

    for m in entry_re.finditer(src):
        slug, date, body = m.group(1), m.group(2), m.group(3)
        paragraphs = []
        for pm in p_re.finditer(body):
            cls = pm.group(1) or ""
            inner = pm.group(2)
            heading = None
            hm = strong_re.search(inner)
            if hm:
                heading = clean_jsx_text(hm.group(1))
                inner_wo_heading = inner[: hm.start()] + inner[hm.end() :]
            else:
                inner_wo_heading = inner
            links = []
            for am in a_re.finditer(inner_wo_heading):
                links.append({"href": am.group(1), "label": clean_jsx_text(am.group(2))})
            plain = re.sub(r"<[^>]+>", "", inner_wo_heading)
            paragraphs.append(
                {
                    "heading": heading,
                    "text": clean_jsx_text(plain),
                    "dim": cls == "dim",
                    "links": links,
                }
            )
        notes[slug] = {"slug": slug, "date": date, "paragraphs": paragraphs}
    return notes


def classify_stratum(row):
    col = row["collection"]
    tranche = row["release_tranche"]
    if col == "usaf-bluebook":
        return "cold-war-bluebook"
    if tranche is not None or col in (
        "aaro",
        "congress-hearings",
        "congress-record",
        "congress-uap",
        "us-law",
        "official-reports",
        "outside-official",
    ):
        return "modern-pursue"
    if col in (
        "chile-sefaa",
        "uk-mod",
        "uk-hansard",
        "japan-diet",
        "italy-am",
        "ca-lac",
        "ca-hansard",
        "ca-committees",
        "archives-nz",
        "nzdf-ufo",
        "argentina-ciae",
        "spain-ea",
        "eu-parliament",
        "germany-bundestag",
        "ireland-oireachtas",
        "denmark-flyvevaabnet",
        "other-gov-uap",
    ):
        return "foreign-gov"
    return "us-agency-nara"


def compute_ocr_noise(text):
    if not text:
        return None
    sample = text[:2500]
    total = len(sample)
    if total == 0:
        return None
    words = sample.split()
    weird_chars = sum(
        1
        for ch in sample
        if ord(ch) > 126 or ch in ("~", "|", "^", "\\", "`", "")
    )
    garbled_tokens = sum(
        1
        for w in words
        if len(w) >= 3
        and not re.match(r"^[A-Za-z0-9.,;:'\"()\-/?$%#&]+$", w)
    )
    pct_weird = round((weird_chars / total) * 100.0, 2)
    pct_garbled = round((garbled_tokens / max(len(words), 1)) * 100.0, 1)
    if pct_garbled >= 8.0 or pct_weird >= 1.5:
        grade = "high_noise"
    elif pct_garbled >= 2.5 or pct_weird >= 0.4:
        grade = "moderate_noise"
    else:
        grade = "clean_text"
    return {
        "weirdCharPct": pct_weird,
        "garbledTokenPct": pct_garbled,
        "grade": grade,
        "sampleChars": total,
    }


def main():
    ensure_site_db()

    with open(REPORT_JSON, "r", encoding="utf-8") as fh:
        prep_report = json.load(fh)
    with open(os.path.join(REPO_ROOT, "site", "data", "site", "cases.json"), "r", encoding="utf-8") as fh:
        cases = json.load(fh)
    with open(os.path.join(REPO_ROOT, "site", "data", "site", "breakdowns.json"), "r", encoding="utf-8") as fh:
        breakdowns = json.load(fh)
    with open(
        os.path.join(REPO_ROOT, "site", "src", "lib", "peopleProfiles.generated.json"),
        "r",
        encoding="utf-8",
    ) as fh:
        people_profiles = json.load(fh)

    record_notes = parse_record_notes()

    db = sqlite3.connect("file:" + SITE_DB + "?mode=ro", uri=True)
    db.row_factory = sqlite3.Row

    # 1. Exact global counts & strata totals
    strata_totals = Counter()
    collection_totals = Counter()
    decade_totals = Counter()
    type_totals = Counter()
    for r in db.execute(
        "SELECT collection, release_tranche, incident_year, type FROM records"
    ):
        strata_totals[classify_stratum(r)] += 1
        col_key = r["collection"] or ("pursue-t%02d" % r["release_tranche"])
        collection_totals[col_key] += 1
        type_totals[r["type"] or "UNKNOWN"] += 1
        yr = r["incident_year"]
        if yr is None:
            decade_totals["undated"] += 1
        else:
            decade_totals["%ds" % ((yr // 10) * 10)] += 1

    hosted_stats = dict(
        db.execute(
            "SELECT COUNT(*) hosted_files, COALESCE(SUM(bytes), 0) hosted_bytes FROM media WHERE status='hosted'"
        ).fetchone()
    )
    multi_scan_pdfs = db.execute(
        "SELECT COUNT(DISTINCT media_id) FROM media_pages"
    ).fetchone()[0]
    releases = [
        dict(r)
        for r in db.execute(
            "SELECT tranche, release_date, record_count, hosted_media_bytes, hosted_media_count, missing_media_count FROM releases ORDER BY tranche ASC"
        )
    ]

    # 2. Load ALL hearings + appearances
    appearances_by_hearing = {}
    appearances_by_person = Counter()
    for a in db.execute(
        "SELECT ha.hearing_id, ha.person_id, p.name, ha.sworn, ha.role, ha.opening_statement_url FROM hearing_appearances ha JOIN people p ON p.person_id = ha.person_id ORDER BY ha.id"
    ):
        item = dict(a)
        appearances_by_hearing.setdefault(a["hearing_id"], []).append(item)
        appearances_by_person[a["person_id"]] += 1

    hearings = []
    for h in db.execute(
        "SELECT hearing_id, hearing_date, body, title, hearing_type, official_page_url, transcript_url, video_url, notes FROM hearings ORDER BY hearing_date DESC"
    ):
        hd = dict(h)
        hd["appearances"] = appearances_by_hearing.get(h["hearing_id"], [])
        hearings.append(hd)

    # 3. Load ALL official findings
    findings = [
        dict(f)
        for f in db.execute(
            "SELECT finding_id, title, issuing_body, document_date, source_url, document_type, summary, record_slug, notes FROM official_findings ORDER BY document_date DESC"
        )
    ]

    # 4. Load ALL claims + claim_stats + claim_evidence + claim_records
    evidence_by_claim = {}
    for ev in db.execute(
        "SELECT id, claim_id, relationship, source_kind, source_title, source_url, source_date, excerpt, notes FROM claim_evidence ORDER BY id"
    ):
        evidence_by_claim.setdefault(ev["claim_id"], []).append(dict(ev))

    records_by_claim = {}
    claims_by_record = {}
    for cr in db.execute("SELECT claim_id, record_slug FROM claim_records ORDER BY claim_id, record_slug"):
        records_by_claim.setdefault(cr["claim_id"], []).append(cr["record_slug"])
        claims_by_record.setdefault(cr["record_slug"], []).append(cr["claim_id"])

    breakdown_by_claim = {}
    for bd in breakdowns:
        for cid in bd.get("claims", []):
            breakdown_by_claim[cid] = bd["id"]

    claims = []
    claim_counts_by_person = {}
    for c in db.execute(
        """
        SELECT c.claim_id, c.person_id, p.name AS person_name, c.claim_date, c.venue, c.venue_detail,
               c.quote_text, c.quote_type, c.primary_source_url, c.primary_source_title, c.claim_type,
               c.verification_status, c.verification_notes,
               cs.n_supports, cs.n_contradicts, cs.n_official, cs.n_contextual, cs.n_total,
               cs.evidence_state, cs.status_basis_gap
        FROM claims c
        JOIN people p ON p.person_id = c.person_id
        JOIN claim_stats cs ON cs.claim_id = c.claim_id
        ORDER BY
          CASE WHEN c.claim_id = 'tim-gallaudet-2024-gofast-unlike-arsenal' THEN 0
               WHEN c.claim_id = 'luis-elizondo-2017-ran-aatip' THEN 1
               WHEN c.claim_id = 'david-grusch-2023-dopsr-cleared-statements' THEN 2
               WHEN c.claim_id = 'david-grusch-2023-us-possesses-uaps' THEN 3
               WHEN c.claim_id = 'george-knapp-2021-aawsap-existed-reid-bigelow' THEN 4
               WHEN c.claim_id = 'hearing-2024-11-19-sasc-aaro-gofast-resolved' THEN 5
               ELSE 10 END,
          (SELECT COUNT(*) FROM claim_records cr WHERE cr.claim_id = c.claim_id) DESC,
          cs.n_total DESC,
          c.claim_date DESC
        """
    ):
        cd = dict(c)
        cd["status_basis_gap"] = bool(cd["status_basis_gap"])
        cd["evidence"] = evidence_by_claim.get(c["claim_id"], [])
        cd["record_slugs"] = records_by_claim.get(c["claim_id"], [])
        cd["breakdown_id"] = breakdown_by_claim.get(c["claim_id"])
        claims.append(cd)

        pc = claim_counts_by_person.setdefault(
            c["person_id"],
            {"corroborated": 0, "contradicted": 0, "unverified": 0, "unfalsifiable": 0, "total": 0},
        )
        st = c["verification_status"]
        if st in pc:
            pc[st] += 1
        pc["total"] += 1

    # 5. Load ALL 59 people merged with peopleProfiles.generated.json
    people = []
    for p in db.execute(
        "SELECT person_id, name, aliases, roles, affiliation, x_handle, primary_source_url, in_age_of_disclosure, notes FROM people ORDER BY name ASC"
    ):
        pid = p["person_id"]
        prof = people_profiles.get(pid, {})
        mon = prof.get("monetization") or {}
        portrait = prof.get("portrait") or {}
        portrait_src = portrait.get("src") if isinstance(portrait, dict) else None
        if portrait_src and not os.path.exists(
            os.path.join(REPO_ROOT, "concepts", "forensic-workbench", "public", portrait_src.lstrip("/"))
        ):
            portrait_src = None
        cc = claim_counts_by_person.get(
            pid,
            {"corroborated": 0, "contradicted": 0, "unverified": 0, "unfalsifiable": 0, "total": 0},
        )
        people.append(
            {
                "person_id": pid,
                "name": p["name"],
                "roles": p["roles"],
                "affiliation": p["affiliation"] or prof.get("affiliation"),
                "x_handle": p["x_handle"],
                "primary_source_url": p["primary_source_url"],
                "in_age_of_disclosure": bool(p["in_age_of_disclosure"]),
                "portrait": portrait_src,
                "summary": prof.get("summary") or p["notes"] or "",
                "lastResearched": prof.get("lastResearched"),
                "career": (prof.get("career") or [])[:8],
                "education": (prof.get("education") or [])[:5],
                "monetization": {
                    "status": mon.get("status") or "none_found",
                    "summary": mon.get("summary") or "",
                    "publicFilings": mon.get("publicFilings") or [],
                    "revenueChannels": mon.get("revenueChannels") or [],
                    "notes": mon.get("notes") or "",
                },
                "controversies": prof.get("controversies") or [],
                "legal": prof.get("legal") or [],
                "claimCounts": cc,
                "hearingCount": appearances_by_person.get(pid, 0),
            }
        )

    # 6. Build Stratified Record Vault (all referenced records + curated high-signal strata)
    must_include = set()
    # All claim-linked records (53)
    must_include.update(claims_by_record.keys())
    # All case & breakdown records
    for cs in cases:
        must_include.update(cs.get("records", []))
    for bd in breakdowns:
        must_include.update(bd.get("records", []))
    # All finding-linked records
    for f in findings:
        if f.get("record_slug"):
            must_include.add(f["record_slug"])
    # All records with AARO assessments in record_links
    for rl in db.execute(
        "SELECT from_slug, to_slug FROM record_links WHERE assessment IS NOT NULL"
    ):
        must_include.add(rl["from_slug"])
        must_include.add(rl["to_slug"])
    # Editorial note record + its internal references
    must_include.update(["nara-uap-d001", "nara-uap-d002", "bluebook-302554913"])

    # Add curated samples from each stratum so Document & OCR Table is rich and stratified
    # Modern PURSUE documents with rich text excerpts
    for r in db.execute(
        """
        SELECT r.slug FROM records r
        JOIN record_documents rd ON rd.record_pk = r.id
        JOIN documents d ON d.id = rd.document_id
        WHERE r.release_tranche IS NOT NULL AND d.text_excerpt IS NOT NULL AND length(d.text_excerpt) > 400
        ORDER BY r.release_tranche DESC, d.pdf_pages DESC
        LIMIT 24
        """
    ):
        must_include.add(r["slug"])

    # Records with pivot_fixed date hygiene across collections
    for r in db.execute(
        """
        SELECT r.slug FROM records r
        JOIN record_media rm ON rm.record_id = r.id
        WHERE r.incident_date_status = 'pivot_fixed'
        ORDER BY r.collection IS NULL DESC, r.id ASC
        LIMIT 16
        """
    ):
        must_include.add(r["slug"])

    # U.S. agency / CIA / DIA / FBI / NSA / NARA records with hosted media
    for col, lim in [
        ("cia-ufo", 12),
        ("dia-aawsap", 8),
        ("fbi-vault", 6),
        ("nsa-ufo", 5),
        ("nara-rg615", 8),
        ("aaro", 10),
    ]:
        for r in db.execute(
            """
            SELECT r.slug FROM records r
            JOIN record_media rm ON rm.record_id = r.id
            JOIN media m ON m.id = rm.media_id
            WHERE r.collection = ? AND m.status = 'hosted'
            ORDER BY m.bytes DESC
            LIMIT ?
            """,
            (col, lim),
        ):
            must_include.add(r["slug"])

    # Foreign government & parliament records
    for col, lim in [
        ("chile-sefaa", 8),
        ("uk-hansard", 8),
        ("japan-diet", 5),
        ("italy-am", 5),
        ("archives-nz", 3),
        ("nzdf-ufo", 4),
        ("argentina-ciae", 4),
        ("spain-ea", 4),
        ("ca-committees", 4),
    ]:
        for r in db.execute(
            """
            SELECT r.slug FROM records r
            JOIN record_media rm ON rm.record_id = r.id
            JOIN media m ON m.id = rm.media_id
            WHERE r.collection = ? AND m.status = 'hosted'
            ORDER BY m.bytes DESC
            LIMIT ?
            """,
            (col, lim),
        ):
            must_include.add(r["slug"])

    # Project Blue Book stratified sample (rich multi-page media_pages + pivot_fixed + notable cases)
    for r in db.execute(
        """
        SELECT r.slug, COUNT(mp.page) pg
        FROM records r
        JOIN record_media rm ON rm.record_id = r.id
        JOIN media m ON m.id = rm.media_id
        JOIN media_pages mp ON mp.media_id = m.id
        WHERE r.collection = 'usaf-bluebook' AND r.incident_date IS NOT NULL
        GROUP BY r.id
        ORDER BY (r.incident_date_status = 'pivot_fixed') DESC, pg DESC
        LIMIT 26
        """
    ):
        must_include.add(r["slug"])

    # Fetch selected records
    placeholders = ",".join("?" for _ in must_include)
    rec_rows = db.execute(
        f"""
        SELECT r.id, r.slug, r.record_key, r.title, r.type, r.agency,
               r.release_tranche, r.release_date,
               r.incident_date_published, r.incident_date, r.incident_year, r.incident_date_status,
               r.location, r.redacted, r.featured, r.description, r.official_url,
               r.thumbnail_url, r.image_alt, r.collection,
               m.id AS media_id, m.kind AS media_kind, m.mime, m.bytes, m.sha256,
               m.path AS media_path, m.status AS media_status, m.duration_s
        FROM records r
        LEFT JOIN record_media rm ON rm.record_id = r.id AND rm.role = 'primary'
        LEFT JOIN media m ON m.id = rm.media_id
        WHERE r.slug IN ({placeholders})
        """,
        tuple(must_include),
    ).fetchall()

    # Load document excerpts for selected records
    doc_by_rec_id = {}
    for d in db.execute(
        """
        SELECT rd.record_pk, d.pdf_pages, d.has_text, d.text_excerpt, d.sha256 AS doc_sha256, d.filename
        FROM record_documents rd
        JOIN documents d ON d.id = rd.document_id
        """
    ):
        if d["record_pk"] not in doc_by_rec_id:
            doc_by_rec_id[d["record_pk"]] = dict(d)

    # Index needed sha256 values to read matching entries from ocr_text.jsonl in one streaming pass
    needed_shas = set()
    for r in rec_rows:
        if r["sha256"]:
            needed_shas.add(r["sha256"])

    ocr_by_sha = {}
    ocr_path = os.path.join(REPO_ROOT, "site", "data", "site", "ocr_text.jsonl")
    with open(ocr_path, "r", encoding="utf-8") as fh:
        for line in fh:
            obj = json.loads(line)
            sha = obj.get("sha256")
            if sha in needed_shas and sha not in ocr_by_sha:
                text = (obj.get("text") or "").strip()
                ocr_by_sha[sha] = {
                    "source": obj.get("source"),
                    "pages": obj.get("pages"),
                    "engine": obj.get("engine") or "tesseract OCR",
                    "excerpt": text[:3600],
                    "fullChars": len(text),
                }

    # Load record_links for selected records
    links_by_slug = {}
    for rl in db.execute(
        f"""
        SELECT rl.from_slug, rl.to_slug, rl.relation, rl.assessment,
               r2.title AS to_title, r2.type AS to_type, r2.agency AS to_agency
        FROM record_links rl
        JOIN records r2 ON r2.slug = rl.to_slug
        WHERE rl.from_slug IN ({placeholders})
        """,
        tuple(must_include),
    ):
        links_by_slug.setdefault(rl["from_slug"], []).append(dict(rl))

    # Load media_pages summary + sample pages for selected records
    selected_media_ids = [r["media_id"] for r in rec_rows if r["media_id"] is not None]
    media_page_counts = {}
    media_page_samples = {}
    if selected_media_ids:
        mp_ph = ",".join("?" for _ in selected_media_ids)
        for row in db.execute(
            f"SELECT media_id, COUNT(*) n FROM media_pages WHERE media_id IN ({mp_ph}) GROUP BY media_id",
            tuple(selected_media_ids),
        ):
            media_page_counts[row["media_id"]] = row["n"]
        for row in db.execute(
            f"""
            SELECT media_id, page, url, bytes, sha256, note
            FROM media_pages
            WHERE media_id IN ({mp_ph}) AND page <= 10
            ORDER BY media_id, page ASC
            """,
            tuple(selected_media_ids),
        ):
            media_page_samples.setdefault(row["media_id"], []).append(dict(row))

    records = []
    for r in rec_rows:
        slug = r["slug"]
        doc = doc_by_rec_id.get(r["id"])
        ocr = ocr_by_sha.get(r["sha256"]) if r["sha256"] else None
        text_excerpt = None
        text_source = None
        text_engine = None
        pdf_pages = None
        if doc and doc.get("text_excerpt"):
            text_excerpt = doc["text_excerpt"][:3600]
            text_source = "site.db documents.text_excerpt"
            text_engine = "PDF text layer / embedded OCR"
            pdf_pages = doc.get("pdf_pages")
        if ocr and ocr.get("excerpt"):
            if not text_excerpt or len(ocr["excerpt"]) > len(text_excerpt):
                text_excerpt = ocr["excerpt"]
                text_source = "site/data/site/ocr_text.jsonl (%s)" % (ocr["source"] or "ocr")
                text_engine = ocr["engine"]
                pdf_pages = pdf_pages or ocr.get("pages")
        mp_count = media_page_counts.get(r["media_id"], 0) if r["media_id"] else 0
        if not pdf_pages and mp_count:
            pdf_pages = mp_count
        stratum = classify_stratum(r)
        records.append(
            {
                "slug": slug,
                "record_key": r["record_key"],
                "title": r["title"],
                "type": r["type"],
                "agency": r["agency"],
                "collection": r["collection"],
                "release_tranche": r["release_tranche"],
                "release_date": r["release_date"],
                "incident_date": r["incident_date"],
                "incident_date_published": r["incident_date_published"],
                "incident_year": r["incident_year"],
                "incident_date_status": r["incident_date_status"],
                "location": r["location"],
                "redacted": bool(r["redacted"]),
                "featured": bool(r["featured"]),
                "description": (r["description"] or "")[:1600],
                "official_url": r["official_url"],
                "thumbnail_url": r["thumbnail_url"],
                "stratum": stratum,
                "media": (
                    {
                        "kind": r["media_kind"],
                        "mime": r["mime"],
                        "bytes": r["bytes"],
                        "sha256": r["sha256"],
                        "path": r["media_path"],
                        "status": r["media_status"],
                        "duration_s": r["duration_s"],
                    }
                    if r["media_id"]
                    else None
                ),
                "pdf_pages": pdf_pages,
                "text_excerpt": text_excerpt,
                "text_source": text_source,
                "text_engine": text_engine,
                "ocr_noise": compute_ocr_noise(text_excerpt),
                "media_pages_count": mp_count,
                "media_pages_sample": media_page_samples.get(r["media_id"], []),
                "links": links_by_slug.get(slug, []),
                "claim_ids": claims_by_record.get(slug, []),
                "has_editorial_note": slug in record_notes,
            }
        )

    # Sort records deterministically: editorial note first, then claim-linked / AARO-assessed, then by stratum & slug
    def rec_sort_key(rec):
        if rec["slug"] == "nara-uap-d001":
            return (0, 0, rec["slug"])
        if rec["slug"] == "aaro-gofast-case-resolution-card-methodology-final":
            return (0, 1, rec["slug"])
        if rec["slug"] == "bluebook-302554913":
            return (0, 2, rec["slug"])
        has_assessment = any(l.get("assessment") for l in rec["links"])
        stratum_rank = {
            "modern-pursue": 1,
            "us-agency-nara": 2,
            "foreign-gov": 3,
            "cold-war-bluebook": 4,
        }.get(rec["stratum"], 5)
        return (
            1 if rec["claim_ids"] or has_assessment else 2,
            stratum_rank,
            -(len(rec["claim_ids"])),
            rec["slug"],
        )

    records.sort(key=rec_sort_key)

    # Enrich cases with breakdownId
    bd_by_case = {bd["case"]: bd["id"] for bd in breakdowns}
    enriched_cases = []
    for cs in cases:
        item = dict(cs)
        item["breakdown_id"] = bd_by_case.get(cs["id"])
        enriched_cases.append(item)

    sampled_strata_counts = Counter(rec["stratum"] for rec in records)

    payload = {
        "meta": {
            "mediaBaseUrl": "https://media.thedisclosureproblem.com",
            "siteUrl": "https://thedisclosureproblem.com",
            "sourceDbSha256": prep_report["source_db_sha256"],
            "counts": {
                "records": prep_report["counts"]["records"],
                "recordsSampled": len(records),
                "media": prep_report["counts"]["media"],
                "hostedMedia": hosted_stats["hosted_files"],
                "hostedMediaBytes": hosted_stats["hosted_bytes"],
                "mediaPages": prep_report["counts"]["media_pages"],
                "multiScanPdfs": multi_scan_pdfs,
                "recordLinks": prep_report["counts"]["record_links"],
                "recordLinkPairs": prep_report["counts"]["record_links"] // 2,
                "claims": prep_report["counts"]["claims"],
                "claimEvidence": prep_report["counts"]["claim_evidence"],
                "claimRecords": prep_report["counts"]["claim_records"],
                "people": prep_report["counts"]["people"],
                "cases": len(enriched_cases),
                "breakdowns": len(breakdowns),
                "hearings": prep_report["counts"]["hearings"],
                "hearingAppearances": prep_report["counts"]["hearing_appearances"],
                "officialFindings": prep_report["counts"]["official_findings"],
                "releases": prep_report["counts"]["releases"],
                "statusBasisGap": prep_report["status_basis_gap"],
            },
            "dateHygiene": prep_report["incident_date_status"],
            "evidenceState": prep_report["evidence_state"],
            "strataTotals": dict(strata_totals),
            "strataSampled": dict(sampled_strata_counts),
            "decades": dict(decade_totals),
            "types": dict(type_totals),
            "topCollections": collection_totals.most_common(20),
            "releases": releases,
        },
        "claims": claims,
        "people": people,
        "cases": enriched_cases,
        "breakdowns": breakdowns,
        "findings": findings,
        "hearings": hearings,
        "records": records,
        "recordNotes": record_notes,
    }

    os.makedirs(os.path.dirname(OUT_PATH), exist_ok=True)
    with open(OUT_PATH, "w", encoding="utf-8") as fh:
        json.dump(payload, fh, ensure_ascii=False, separators=(",", ":"))

    size_mb = os.path.getsize(OUT_PATH) / (1024 * 1024)
    print(
        f"Wrote {OUT_PATH} ({size_mb:.2f} MB) | "
        f"claims={len(claims)} people={len(people)} cases={len(enriched_cases)} "
        f"breakdowns={len(breakdowns)} records={len(records)}/{prep_report['counts']['records']} "
        f"notes={list(record_notes.keys())}"
    )


if __name__ == "__main__":
    main()
