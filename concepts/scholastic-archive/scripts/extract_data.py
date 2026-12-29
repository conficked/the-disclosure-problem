#!/usr/bin/env python3
"""Read-only data extractor for Concept 1: Dark Utopian Scholastic Archive.

Reads the derived site.db (building it into /tmp/tdp-scholastic-build via
site/scripts/prepare_site_data.py if absent) plus site/data/site/cases.json,
site/data/site/breakdowns.json, site/src/lib/peopleProfiles.generated.json,
and site/src/lib/recordNotes.tsx.

Never modifies data/uap.db or any file outside concepts/scholastic-archive/.
Emits concepts/scholastic-archive/src/data/tdpData.json.
"""
import html
import json
import os
import re
import sqlite3
import subprocess
import sys
from collections import Counter, defaultdict
from pathlib import Path

CONCEPT_ROOT = Path(__file__).resolve().parent.parent
REPO_ROOT = CONCEPT_ROOT.parent.parent
SITE_DIR = REPO_ROOT / "site"
TMP_BUILD = Path(os.environ.get("TDP_SCHOLASTIC_BUILD", "/tmp/tdp-scholastic-build"))
SITE_DB = TMP_BUILD / "site.db"
OUT_JSON = CONCEPT_ROOT / "src" / "data" / "tdpData.json"

COLLECTION_META = {
    "pursue": ("PURSUE Tranches T01–T09 (war.gov/UFO)", "pursue", "modern_us"),
    "aaro": ("AARO Reports, Case Resolutions & Videos", "aaro", "modern_us"),
    "navy-2020": ("2020 Navy Infrared Videos (DoD / NAVAIR)", "navy 2020", "modern_us"),
    "congress-hearings": ("U.S. Congressional UAP Hearing Transcripts", "hearings", "modern_us"),
    "congress-record": ("Congressional Record: UAP Floor & Bill Texts", "cong. record", "modern_us"),
    "congress-uap": ("U.S. Congress: Member Letters & Releases", "congress uap", "modern_us"),
    "us-law": ("U.S. Law: NDAA UAP Provisions", "us law", "modern_us"),
    "osd-js-foia": ("OSD/JS FOIA Reading Room (DoD)", "osd/js foia", "modern_us"),
    "foia": ("FOIA Releases (DoD & DoE)", "foia", "modern_us"),
    "official-reports": ("Official Studies (Condon, NAS, Roswell, DoD IG)", "reports", "modern_us"),
    "nasa-uap": ("NASA UAP Independent Study Team", "nasa uap", "modern_us"),
    "faa-uap": ("FAA Air Traffic & Reporting Notices", "faa uap", "modern_us"),
    "nrc-uas": ("U.S. NRC Nuclear Facility Drone Sightings", "nrc", "modern_us"),
    "outside-official": ("Unofficial Footage (Outside Government Release)", "unofficial", "modern_us"),
    "chile-sefaa": ("Chile: DGAC SEFAA Case Files (Spanish)", "chile sefaa", "foreign_parliaments"),
    "uk-mod": ("UK National Archives MoD UFO Files (Catalogue)", "uk mod", "foreign_parliaments"),
    "uk-hansard": ("UK Parliament: Hansard Debates & Questions", "uk hansard", "foreign_parliaments"),
    "japan-diet": ("Japan: National Diet Minutes (Japanese)", "japan diet", "foreign_parliaments"),
    "italy-am": ("Italy: Air Force UFO Reports (Italian)", "italy am", "foreign_parliaments"),
    "ca-lac": ("Canada: Library & Archives Canada Exhibit", "canada lac", "foreign_parliaments"),
    "eu-parliament": ("European Parliament: Written Questions", "eu parliament", "foreign_parliaments"),
    "spain-ea": ("Spain: Air Force Expedientes OVNI (Spanish)", "spain ea", "foreign_parliaments"),
    "argentina-ciae": ("Argentina: Air Force CIAE Annual Reports", "argentina ciae", "foreign_parliaments"),
    "archives-nz": ("Archives New Zealand: Government UFO Files", "archives nz", "foreign_parliaments"),
    "nzdf-ufo": ("New Zealand Defence Force 2010 Release", "nzdf ufo", "foreign_parliaments"),
    "other-gov-uap": ("Other Governments: Canada, UK, Australia, Denmark", "other govts", "foreign_parliaments"),
    "germany-bundestag": ("Germany: Bundestag Questions & Reports", "bundestag", "foreign_parliaments"),
    "ca-committees": ("Canada: House Committees (Feb 2023 Objects)", "canada committees", "foreign_parliaments"),
    "ireland-oireachtas": ("Ireland: Dáil Éireann Written Answers", "oireachtas", "foreign_parliaments"),
    "denmark-flyvevaabnet": ("Denmark: Air Force UFO Archive (2009)", "denmark", "foreign_parliaments"),
    "ca-hansard": ("Canada: House of Commons Hansard", "canada hansard", "foreign_parliaments"),
    "usaf-bluebook": ("Project Blue Book (USAF, 1947–1969, NARA RG 341)", "blue book", "bluebook"),
    "nara-uap": ("National Archives: Other UFO Catalogue Entries", "nara ufo", "cold_war_us"),
    "nara-rg615": ("National Archives UAP Records Collection (RG 615)", "nara rg 615", "cold_war_us"),
    "cia-ufo": ("CIA FOIA Reading Room: UFOs: Fact or Fiction?", "cia ufo", "cold_war_us"),
    "dia-aawsap": ("DIA FOIA Reading Room: AAWSAP & AATIP", "dia aawsap", "cold_war_us"),
    "fbi-vault": ("FBI Vault: UFO & Project Blue Book Files", "fbi vault", "cold_war_us"),
    "nsa-ufo": ("NSA Declassified UFO Documents", "nsa ufo", "cold_war_us"),
}

STRATUM_LABELS = {
    "modern_us": "Modern U.S. Disclosure & Oversight",
    "foreign_parliaments": "Foreign Parliaments & Ministries (13+ Nations)",
    "cold_war_us": "Declassified U.S. Historical & Agency Archives",
    "bluebook": "Project Blue Book Microfilm Stacks (1947–1969)",
}


def ensure_site_db(force_rebuild=False):
    if force_rebuild or not SITE_DB.exists():
        TMP_BUILD.mkdir(parents=True, exist_ok=True)
        env = dict(os.environ)
        env["SITE_BUILD"] = str(TMP_BUILD)
        print(f"Building read-only site.db into {TMP_BUILD} ...", file=sys.stderr)
        subprocess.run(
            ["python3", "-I", str(SITE_DIR / "scripts" / "prepare_site_data.py")],
            cwd=str(REPO_ROOT),
            env=env,
            check=True,
        )


def parse_record_notes(tsx_path):
    """Parse real editorial notes from site/src/lib/recordNotes.tsx."""
    src = tsx_path.read_text(encoding="utf-8")
    notes = []
    # Match entries like "nara-uap-d001": { date: "2026-12-16", body: ( <> ... </> ), }
    entry_re = re.compile(
        r'"([a-z0-9-]+)"\s*:\s*\{\s*date\s*:\s*"([^"]+)"\s*,\s*body\s*:\s*\(\s*<>(.*?)</>\s*\)\s*,?\s*\}',
        re.DOTALL,
    )
    for m in entry_re.finditer(src):
        slug, date_str, body_jsx = m.group(1), m.group(2), m.group(3)
        paragraphs = []
        for pm in re.finditer(r"<p([^>]*)>(.*?)</p>", body_jsx, re.DOTALL):
            attrs, inner = pm.group(1), pm.group(2)
            is_dim = 'className="dim"' in attrs
            heading = None
            hm = re.match(r"\s*<strong>(.*?)</strong>\s*(.*)", inner, re.DOTALL)
            if hm:
                heading = clean_jsx_text(hm.group(1))
                rest_jsx = hm.group(2)
            else:
                rest_jsx = inner
            links = []
            for am in re.finditer(r'<a\s+href="([^"]+)"[^>]*>(.*?)</a>', rest_jsx, re.DOTALL):
                links.append({
                    "href": am.group(1),
                    "label": clean_jsx_text(am.group(2)),
                })
            text = clean_jsx_text(rest_jsx)
            paragraphs.append({
                "heading": heading,
                "text": text,
                "dim": is_dim,
                "links": links,
            })
        notes.append({
            "slug": slug,
            "date": date_str,
            "paragraphs": paragraphs,
        })
    return notes


def clean_jsx_text(fragment):
    s = re.sub(r"\{\" \"\}", " ", fragment)
    s = re.sub(r"<[^>]+>", "", s)
    s = html.unescape(s)
    s = re.sub(r"\s+", " ", s).strip()
    s = re.sub(r"\(\s+", "(", s)
    s = re.sub(r"\s+([,.;:)])", r"\1", s)
    return s


def get_stratum(collection):
    col = collection or "pursue"
    meta = COLLECTION_META.get(col)
    if meta:
        return meta[2]
    return "modern_us"


def fetch_record_card(conn, slug):
    row = conn.execute(
        """
        SELECT r.id, r.slug, r.record_id_raw, r.title, r.type, r.agency,
               r.collection, r.release_tranche, r.release_date,
               r.incident_date, r.incident_date_published, r.incident_year,
               r.incident_date_status, r.location, r.redacted, r.featured,
               r.description, r.official_url,
               m.id AS media_id, m.sha256, m.bytes, m.kind AS media_kind,
               m.status AS media_status, m.filename, m.duration_s
        FROM records r
        LEFT JOIN record_media rm ON rm.record_id = r.id AND rm.role = 'primary'
        LEFT JOIN media m ON m.id = rm.media_id
        WHERE r.slug = ?
        """,
        (slug,),
    ).fetchone()
    if not row:
        return None
    col = row["collection"] or "pursue"
    col_label, col_short, stratum = COLLECTION_META.get(col, (col, col, "modern_us"))

    page_count = None
    doc_row = conn.execute(
        """
        SELECT d.pdf_pages, d.text_excerpt
        FROM record_documents rd
        JOIN documents d ON d.id = rd.document_id
        WHERE rd.record_pk = ?
        LIMIT 1
        """,
        (row["id"],),
    ).fetchone()
    text_excerpt = None
    if doc_row:
        page_count = doc_row["pdf_pages"]
        if doc_row["text_excerpt"]:
            cleaned = re.sub(r"\s+", " ", doc_row["text_excerpt"]).strip()
            text_excerpt = cleaned[:420] + ("…" if len(cleaned) > 420 else "")
    if page_count is None and row["media_id"] is not None:
        mp = conn.execute(
            "SELECT count(*) AS n FROM media_pages WHERE media_id = ?",
            (row["media_id"],),
        ).fetchone()
        if mp and mp["n"] > 0:
            page_count = mp["n"]

    links = conn.execute(
        """
        SELECT rl.to_slug, rl.relation, rl.assessment, r2.title AS to_title
        FROM record_links rl
        LEFT JOIN records r2 ON r2.slug = rl.to_slug
        WHERE rl.from_slug = ?
        LIMIT 8
        """,
        (slug,),
    ).fetchall()

    claim_count = conn.execute(
        "SELECT count(*) FROM claim_records WHERE record_slug = ?",
        (slug,),
    ).fetchone()[0]

    return {
        "slug": row["slug"],
        "recordIdRaw": row["record_id_raw"],
        "title": row["title"],
        "type": row["type"],
        "agency": row["agency"],
        "collection": col,
        "collectionLabel": col_label,
        "collectionShort": col_short,
        "stratum": stratum,
        "releaseTranche": row["release_tranche"],
        "releaseDate": row["release_date"],
        "incidentDate": row["incident_date"],
        "incidentDatePublished": row["incident_date_published"],
        "incidentYear": row["incident_year"],
        "incidentDateStatus": row["incident_date_status"],
        "location": row["location"],
        "redacted": bool(row["redacted"]),
        "featured": bool(row["featured"]),
        "description": row["description"],
        "officialUrl": row["official_url"],
        "sha256": row["sha256"],
        "bytes": row["bytes"],
        "mediaKind": row["media_kind"],
        "mediaStatus": row["media_status"],
        "filename": row["filename"],
        "durationS": row["duration_s"],
        "pageCount": page_count,
        "textExcerpt": text_excerpt,
        "linkedClaimCount": claim_count,
        "links": [
            {
                "toSlug": lk["to_slug"],
                "toTitle": lk["to_title"],
                "relation": lk["relation"],
                "assessment": lk["assessment"],
            }
            for lk in links
        ],
    }


def main():
    force = "--rebuild" in sys.argv
    ensure_site_db(force_rebuild=force)

    conn = sqlite3.connect(f"file:{SITE_DB}?mode=ro", uri=True)
    conn.row_factory = sqlite3.Row

    # 1. Exact corpus overview stats
    total_records = conn.execute("SELECT count(*) FROM records").fetchone()[0]
    hosted_row = conn.execute(
        "SELECT count(*), coalesce(sum(bytes), 0) FROM media WHERE status = 'hosted'"
    ).fetchone()
    total_media_pages = conn.execute("SELECT count(*) FROM media_pages").fetchone()[0]
    total_record_links = conn.execute("SELECT count(*) FROM record_links").fetchone()[0]
    distinct_agencies = conn.execute(
        "SELECT count(DISTINCT agency) FROM records WHERE agency IS NOT NULL AND agency != ''"
    ).fetchone()[0]
    redacted_count = conn.execute("SELECT count(*) FROM records WHERE redacted = 1").fetchone()[0]
    featured_count = conn.execute("SELECT count(*) FROM records WHERE featured = 1").fetchone()[0]
    total_claims = conn.execute("SELECT count(*) FROM claims").fetchone()[0]
    total_claim_evidence = conn.execute("SELECT count(*) FROM claim_evidence").fetchone()[0]
    total_claim_records = conn.execute("SELECT count(*) FROM claim_records").fetchone()[0]
    distinct_cited_records = conn.execute(
        "SELECT count(DISTINCT record_slug) FROM claim_records"
    ).fetchone()[0]
    claims_with_records = conn.execute(
        "SELECT count(DISTINCT claim_id) FROM claim_records"
    ).fetchone()[0]
    total_people = conn.execute("SELECT count(*) FROM people").fetchone()[0]
    total_hearings = conn.execute("SELECT count(*) FROM hearings").fetchone()[0]
    total_appearances = conn.execute("SELECT count(*) FROM hearing_appearances").fetchone()[0]
    total_findings = conn.execute("SELECT count(*) FROM official_findings").fetchone()[0]
    total_x_sources = conn.execute("SELECT count(*) FROM x_sources").fetchone()[0]

    verdict_counts = {
        r["verification_status"]: r["n"]
        for r in conn.execute(
            "SELECT verification_status, count(*) AS n FROM claims GROUP BY verification_status"
        )
    }
    evidence_state_counts = {
        r["evidence_state"]: r["n"]
        for r in conn.execute(
            "SELECT evidence_state, count(*) AS n FROM claim_stats GROUP BY evidence_state"
        )
    }
    status_basis_gap = conn.execute(
        "SELECT count(*) FROM claim_stats WHERE status_basis_gap = 1"
    ).fetchone()[0]
    evidence_rel_counts = {
        r["relationship"]: r["n"]
        for r in conn.execute(
            "SELECT relationship, count(*) AS n FROM claim_evidence GROUP BY relationship"
        )
    }
    venue_counts = [
        {"venue": r["venue"], "count": r["n"]}
        for r in conn.execute(
            "SELECT venue, count(*) AS n FROM claims GROUP BY venue ORDER BY n DESC"
        )
    ]
    type_counts = [
        {"type": r["type"] or "UNKNOWN", "count": r["n"]}
        for r in conn.execute(
            "SELECT type, count(*) AS n FROM records GROUP BY type ORDER BY n DESC"
        )
    ]
    date_hygiene = {
        r["incident_date_status"]: r["n"]
        for r in conn.execute(
            "SELECT incident_date_status, count(*) AS n FROM records GROUP BY incident_date_status"
        )
    }

    # 2. Stratified decade distribution (separating Blue Book vs Cold War vs Modern US vs Foreign!)
    decade_rows = conn.execute(
        """
        SELECT
            CASE WHEN incident_year IS NULL THEN NULL ELSE (incident_year / 10) * 10 END AS decade,
            coalesce(collection, 'pursue') AS col,
            count(*) AS n
        FROM records
        GROUP BY decade, col
        """
    ).fetchall()
    decade_map = defaultdict(lambda: {"modern_us": 0, "foreign_parliaments": 0, "cold_war_us": 0, "bluebook": 0, "total": 0})
    undated_by_stratum = {"modern_us": 0, "foreign_parliaments": 0, "cold_war_us": 0, "bluebook": 0, "total": 0}
    for dr in decade_rows:
        st = get_stratum(dr["col"])
        if dr["decade"] is None:
            undated_by_stratum[st] += dr["n"]
            undated_by_stratum["total"] += dr["n"]
        elif 1940 <= dr["decade"] <= 2020:
            decade_map[dr["decade"]][st] += dr["n"]
            decade_map[dr["decade"]]["total"] += dr["n"]
    decades_stratified = [
        {"decade": d, **decade_map[d]} for d in range(1940, 2030, 10)
    ]

    # 3. Collection stratification
    col_rows = conn.execute(
        """
        SELECT coalesce(r.collection, 'pursue') AS col,
               count(*) AS n,
               sum(CASE WHEN m.status = 'hosted' THEN 1 ELSE 0 END) AS hosted_n,
               coalesce(sum(CASE WHEN m.status = 'hosted' THEN m.bytes ELSE 0 END), 0) AS hosted_bytes
        FROM records r
        LEFT JOIN record_media rm ON rm.record_id = r.id AND rm.role = 'primary'
        LEFT JOIN media m ON m.id = rm.media_id
        GROUP BY col
        ORDER BY n DESC
        """
    ).fetchall()
    collections = []
    stratum_totals = {
        k: {"id": k, "label": v, "recordCount": 0, "hostedCount": 0, "hostedBytes": 0, "collectionCount": 0}
        for k, v in STRATUM_LABELS.items()
    }
    for cr in col_rows:
        col = cr["col"]
        label, short, st = COLLECTION_META.get(col, (col, col, "modern_us"))
        collections.append({
            "id": col,
            "label": label,
            "short": short,
            "stratum": st,
            "recordCount": cr["n"],
            "hostedCount": cr["hosted_n"],
            "hostedBytes": cr["hosted_bytes"],
        })
        stratum_totals[st]["recordCount"] += cr["n"]
        stratum_totals[st]["hostedCount"] += cr["hosted_n"]
        stratum_totals[st]["hostedBytes"] += cr["hosted_bytes"]
        stratum_totals[st]["collectionCount"] += 1

    # 4. PURSUE releases (T01..T09)
    releases = [
        {
            "tranche": r["tranche"],
            "releaseDate": r["release_date"],
            "recordCount": r["record_count"],
            "hostedMediaBytes": r["hosted_media_bytes"],
            "hostedMediaCount": r["hosted_media_count"],
            "missingMediaCount": r["missing_media_count"],
            "typeCounts": json.loads(r["type_counts"]),
        }
        for r in conn.execute("SELECT * FROM releases ORDER BY tranche ASC")
    ]

    # 5. Official findings (all 33)
    findings_by_id = {}
    findings = []
    for f in conn.execute("SELECT * FROM official_findings ORDER BY document_date DESC, finding_id ASC"):
        item = {
            "findingId": f["finding_id"],
            "title": f["title"],
            "issuingBody": f["issuing_body"],
            "documentDate": f["document_date"],
            "sourceUrl": f["source_url"],
            "documentType": f["document_type"],
            "summary": f["summary"],
            "recordSlug": f["record_slug"],
        }
        findings.append(item)
        findings_by_id[f["finding_id"]] = item

    # 6. Cases (all 10) + Breakdowns (all 3)
    raw_cases = json.loads((SITE_DIR / "data" / "site" / "cases.json").read_text(encoding="utf-8"))
    raw_breakdowns = json.loads((SITE_DIR / "data" / "site" / "breakdowns.json").read_text(encoding="utf-8"))

    breakdown_by_case = {b["case"]: b["id"] for b in raw_breakdowns}

    cases = []
    case_record_slugs = set()
    for c_item in raw_cases:
        rec_cards = []
        for slug in c_item.get("records", []):
            case_record_slugs.add(slug)
            card = fetch_record_card(conn, slug)
            if card:
                rec_cards.append({
                    "slug": card["slug"],
                    "title": card["title"],
                    "type": card["type"],
                    "agency": card["agency"],
                    "sha256": card["sha256"],
                    "bytes": card["bytes"],
                    "mediaKind": card["mediaKind"],
                    "mediaStatus": card["mediaStatus"],
                    "officialUrl": card["officialUrl"],
                    "links": card["links"],
                })
        linked_findings = [
            findings_by_id[fid] for fid in c_item.get("findings", []) if fid in findings_by_id
        ]
        cases.append({
            **c_item,
            "breakdownId": breakdown_by_case.get(c_item["id"]),
            "recordDetails": rec_cards,
            "findingDetails": linked_findings,
        })

    # 7. Hearings (all 6) & appearances (all 19)
    people_names = {
        r["person_id"]: r["name"]
        for r in conn.execute("SELECT person_id, name FROM people")
    }
    appearances_by_hearing = defaultdict(list)
    appearances_by_person = defaultdict(list)
    for ap in conn.execute(
        """
        SELECT ha.*, h.hearing_date, h.title AS hearing_title, h.body AS hearing_body
        FROM hearing_appearances ha
        JOIN hearings h ON h.hearing_id = ha.hearing_id
        ORDER BY h.hearing_date ASC, ha.id ASC
        """
    ):
        a_obj = {
            "personId": ap["person_id"],
            "personName": people_names.get(ap["person_id"], ap["person_id"]),
            "sworn": None if ap["sworn"] is None else bool(ap["sworn"]),
            "role": ap["role"],
            "openingStatementUrl": ap["opening_statement_url"],
            "truthInTestimonyUrl": ap["truth_in_testimony_url"],
            "notes": ap["notes"],
        }
        appearances_by_hearing[ap["hearing_id"]].append(a_obj)
        appearances_by_person[ap["person_id"]].append({
            "hearingId": ap["hearing_id"],
            "hearingDate": ap["hearing_date"],
            "hearingTitle": ap["hearing_title"],
            "sworn": a_obj["sworn"],
            "role": ap["role"],
        })

    hearings = []
    for h in conn.execute("SELECT * FROM hearings ORDER BY hearing_date ASC"):
        hearings.append({
            "hearingId": h["hearing_id"],
            "hearingDate": h["hearing_date"],
            "body": h["body"],
            "title": h["title"],
            "hearingType": h["hearing_type"],
            "officialPageUrl": h["official_page_url"],
            "transcriptUrl": h["transcript_url"],
            "videoUrl": h["video_url"],
            "notes": h["notes"],
            "appearances": appearances_by_hearing[h["hearing_id"]],
        })

    # 8. Claims (all 392) + claim_evidence (all 816) + claim_records
    evidence_by_claim = defaultdict(list)
    for ev in conn.execute("SELECT * FROM claim_evidence ORDER BY id ASC"):
        evidence_by_claim[ev["claim_id"]].append({
            "id": ev["id"],
            "relationship": ev["relationship"],
            "sourceKind": ev["source_kind"],
            "sourceTitle": ev["source_title"],
            "sourceUrl": ev["source_url"],
            "sourceDate": ev["source_date"],
            "excerpt": ev["excerpt"],
            "notes": ev["notes"],
        })

    records_by_claim = defaultdict(list)
    for cr in conn.execute(
        """
        SELECT cr.claim_id, cr.record_slug, r.title
        FROM claim_records cr
        JOIN records r ON r.slug = cr.record_slug
        ORDER BY cr.record_slug ASC
        """
    ):
        records_by_claim[cr["claim_id"]].append({
            "slug": cr["record_slug"],
            "title": cr["title"],
        })

    verdicts_by_person = defaultdict(lambda: {"corroborated": 0, "contradicted": 0, "unverified": 0, "unfalsifiable": 0, "total": 0})
    claims = []
    for cl in conn.execute(
        """
        SELECT c.*, cs.n_supports, cs.n_contradicts, cs.n_official, cs.n_contextual,
               cs.n_total, cs.evidence_state, cs.status_basis_gap
        FROM claims c
        JOIN claim_stats cs ON cs.claim_id = c.claim_id
        ORDER BY coalesce(c.claim_date, '0000') DESC, c.claim_id ASC
        """
    ):
        pid = cl["person_id"]
        st = cl["verification_status"]
        verdicts_by_person[pid][st] = verdicts_by_person[pid].get(st, 0) + 1
        verdicts_by_person[pid]["total"] += 1
        claims.append({
            "claimId": cl["claim_id"],
            "personId": pid,
            "personName": people_names.get(pid, pid),
            "claimDate": cl["claim_date"],
            "venue": cl["venue"],
            "venueDetail": cl["venue_detail"],
            "quoteText": cl["quote_text"],
            "quoteType": cl["quote_type"],
            "primarySourceUrl": cl["primary_source_url"],
            "primarySourceTitle": cl["primary_source_title"],
            "claimType": cl["claim_type"],
            "verificationStatus": st,
            "verificationNotes": cl["verification_notes"],
            "evidenceState": cl["evidence_state"],
            "statusBasisGap": bool(cl["status_basis_gap"]),
            "evidenceCounts": {
                "supports": cl["n_supports"],
                "contradicts": cl["n_contradicts"],
                "official": cl["n_official"],
                "contextual": cl["n_contextual"],
                "total": cl["n_total"],
            },
            "evidence": evidence_by_claim[cl["claim_id"]],
            "linkedRecords": records_by_claim[cl["claim_id"]],
        })

    # Enrich breakdowns with linked claim snippets
    claim_lookup = {c["claimId"]: c for c in claims}
    breakdowns = []
    for b in raw_breakdowns:
        linked_cl = []
        for cid in b.get("claims", []):
            if cid in claim_lookup:
                cl = claim_lookup[cid]
                linked_cl.append({
                    "claimId": cl["claimId"],
                    "personId": cl["personId"],
                    "personName": cl["personName"],
                    "claimDate": cl["claimDate"],
                    "verificationStatus": cl["verificationStatus"],
                    "quoteText": cl["quoteText"],
                })
        breakdowns.append({
            **b,
            "linkedClaims": linked_cl,
        })

    # 9. People (all 59) merged with peopleProfiles.generated.json
    profiles = json.loads(
        (SITE_DIR / "src" / "lib" / "peopleProfiles.generated.json").read_text(encoding="utf-8")
    )
    monetization_counts = Counter()
    filings_people_count = 0
    controversies_people_count = 0
    legal_people_count = 0
    portrait_count = 0

    people = []
    for p in conn.execute("SELECT * FROM people ORDER BY name ASC"):
        pid = p["person_id"]
        prof = profiles.get(pid, {})
        mon = prof.get("monetization") or {}
        m_status = mon.get("status") or "none_found"
        monetization_counts[m_status] += 1
        filings = mon.get("publicFilings") or []
        channels = mon.get("revenueChannels") or []
        controversies = prof.get("controversies") or []
        legal = prof.get("legal") or []
        if filings:
            filings_people_count += 1
        if controversies:
            controversies_people_count += 1
        if legal:
            legal_people_count += 1
        portrait = prof.get("portrait")
        sprite_index = portrait.get("spriteIndex") if isinstance(portrait, dict) else None
        if sprite_index is not None:
            portrait_count += 1
        v_counts = verdicts_by_person[pid]

        people.append({
            "personId": pid,
            "name": p["name"],
            "affiliation": prof.get("affiliation") or p["affiliation"],
            "roles": [r.strip() for r in (p["roles"] or "").split(",") if r.strip()],
            "xHandle": prof.get("xHandle") or p["x_handle"],
            "website": prof.get("website"),
            "primarySourceUrl": p["primary_source_url"],
            "inAgeOfDisclosure": bool(p["in_age_of_disclosure"]),
            "summary": prof.get("summary") or p["notes"],
            "lastResearched": prof.get("lastResearched"),
            "spriteIndex": sprite_index,
            "verdicts": v_counts,
            "appearances": appearances_by_person[pid],
            "career": (prof.get("career") or [])[:6],
            "keyWorks": (prof.get("keyWorks") or [])[:5],
            "monetization": {
                "status": m_status,
                "summary": mon.get("summary"),
                "notes": mon.get("notes"),
                "publicFilings": filings,
                "revenueChannels": channels,
            },
            "controversies": controversies,
            "legal": legal,
        })

    # Sort people by total claims desc, then name asc
    people.sort(key=lambda x: (-x["verdicts"]["total"], x["name"]))

    # 10. Real Scholia / Editorial Notes from recordNotes.tsx
    scholia = parse_record_notes(SITE_DIR / "src" / "lib" / "recordNotes.tsx")
    for s in scholia:
        s["record"] = fetch_record_card(conn, s["slug"])

    # 11. Curated Specimen Subset of real records across all strata (~96 records)
    chosen_slugs = []
    seen = set()

    def add_slug(sl):
        if sl and sl not in seen:
            seen.add(sl)
            chosen_slugs.append(sl)

    # Always include scholia records and their cited companions
    for sl in ["nara-uap-d001", "nara-uap-d002", "bluebook-302554913"]:
        add_slug(sl)

    # All records referenced by the 10 cases
    for sl in sorted(case_record_slugs):
        add_slug(sl)

    # All featured records (19)
    for r in conn.execute("SELECT slug FROM records WHERE featured = 1 ORDER BY release_tranche DESC, slug ASC"):
        add_slug(r["slug"])

    # Additional representative PURSUE records across tranches T01..T09 with rich descriptions & hosted media
    for tr in range(1, 10):
        for r in conn.execute(
            """
            SELECT r.slug FROM records r
            JOIN record_media rm ON rm.record_id = r.id AND rm.role = 'primary'
            JOIN media m ON m.id = rm.media_id AND m.status = 'hosted'
            WHERE r.release_tranche = ? AND r.description IS NOT NULL AND length(r.description) > 60
            ORDER BY r.redacted DESC, m.bytes DESC
            LIMIT 2
            """,
            (tr,),
        ):
            add_slug(r["slug"])

    # Representative records from modern US, foreign parliaments, and Cold War US archives
    target_collections = [
        ("aaro", 5),
        ("congress-hearings", 4),
        ("us-law", 3),
        ("official-reports", 4),
        ("nasa-uap", 2),
        ("faa-uap", 2),
        ("uk-hansard", 3),
        ("japan-diet", 2),
        ("chile-sefaa", 3),
        ("eu-parliament", 2),
        ("germany-bundestag", 2),
        ("archives-nz", 2),
        ("ca-committees", 2),
        ("italy-am", 2),
        ("spain-ea", 2),
        ("ireland-oireachtas", 1),
        ("argentina-ciae", 1),
        ("denmark-flyvevaabnet", 1),
        ("cia-ufo", 3),
        ("dia-aawsap", 3),
        ("fbi-vault", 2),
        ("nsa-ufo", 2),
        ("nara-rg615", 3),
        ("nara-uap", 2),
    ]
    for col, lim in target_collections:
        for r in conn.execute(
            """
            SELECT r.slug FROM records r
            LEFT JOIN record_media rm ON rm.record_id = r.id AND rm.role = 'primary'
            LEFT JOIN media m ON m.id = rm.media_id
            WHERE r.collection = ?
            ORDER BY (m.status = 'hosted') DESC, length(coalesce(r.description, '')) DESC, r.slug ASC
            LIMIT ?
            """,
            (col, lim),
        ):
            add_slug(r["slug"])

    # Project Blue Book specimens: notable multi-page cases + pivot_fixed date-corrected specimens
    for r in conn.execute(
        """
        SELECT r.slug FROM records r
        JOIN record_media rm ON rm.record_id = r.id AND rm.role = 'primary'
        JOIN media m ON m.id = rm.media_id AND m.status = 'hosted'
        WHERE r.collection = 'usaf-bluebook' AND r.incident_date_status = 'pivot_fixed'
        ORDER BY m.bytes DESC
        LIMIT 3
        """
    ):
        add_slug(r["slug"])

    for r in conn.execute(
        """
        SELECT r.slug FROM records r
        JOIN record_media rm ON rm.record_id = r.id AND rm.role = 'primary'
        JOIN media m ON m.id = rm.media_id AND m.status = 'hosted'
        WHERE r.collection = 'usaf-bluebook'
        ORDER BY m.bytes DESC
        LIMIT 9
        """
    ):
        add_slug(r["slug"])

    specimen_records = []
    for sl in chosen_slugs:
        card = fetch_record_card(conn, sl)
        if card:
            specimen_records.append(card)

    payload = {
        "meta": {
            "sourceDbSha256": conn.execute("SELECT value FROM site_meta WHERE key = 'source_db_sha256'").fetchone()[0],
            "builtAt": conn.execute("SELECT value FROM site_meta WHERE key = 'built_at'").fetchone()[0],
            "latestReleaseDate": conn.execute("SELECT value FROM site_meta WHERE key = 'latest_release_date'").fetchone()[0],
            "totalRecords": total_records,
            "specimenRecordCount": len(specimen_records),
            "specimenNote": f"Curated specimen subset of {len(specimen_records)} verified records drawn from all {total_records:,} archived records across {len(collections)} collections.",
            "hostedFiles": hosted_row[0],
            "hostedBytes": hosted_row[1],
            "mediaPages": total_media_pages,
            "recordLinks": total_record_links,
            "distinctAgencies": distinct_agencies,
            "collectionCount": len(collections),
            "redactedCount": redacted_count,
            "featuredCount": featured_count,
            "totalClaims": total_claims,
            "totalClaimEvidence": total_claim_evidence,
            "totalClaimRecords": total_claim_records,
            "distinctCitedRecords": distinct_cited_records,
            "claimsWithRecords": claims_with_records,
            "totalPeople": total_people,
            "portraitCount": portrait_count,
            "totalHearings": total_hearings,
            "totalAppearances": total_appearances,
            "totalFindings": total_findings,
            "totalXSources": total_x_sources,
            "verdictCounts": verdict_counts,
            "evidenceStateCounts": evidence_state_counts,
            "statusBasisGap": status_basis_gap,
            "evidenceRelationshipCounts": evidence_rel_counts,
            "venueCounts": venue_counts,
            "typeCounts": type_counts,
            "dateHygiene": date_hygiene,
            "monetizationCounts": dict(monetization_counts),
            "peopleWithFilings": filings_people_count,
            "peopleWithControversies": controversies_people_count,
            "peopleWithLegal": legal_people_count,
        },
        "decades": decades_stratified,
        "undatedByStratum": undated_by_stratum,
        "strata": list(stratum_totals.values()),
        "collections": collections,
        "releases": releases,
        "cases": cases,
        "breakdowns": breakdowns,
        "people": people,
        "claims": claims,
        "hearings": hearings,
        "findings": findings,
        "scholia": scholia,
        "specimenRecords": specimen_records,
    }

    OUT_JSON.parent.mkdir(parents=True, exist_ok=True)
    OUT_JSON.write_text(json.dumps(payload, ensure_ascii=False, separators=(",", ":")), encoding="utf-8")
    size_kb = OUT_JSON.stat().st_size / 1024.0
    print(
        f"Wrote {OUT_JSON} ({size_kb:.1f} KB): "
        f"{total_records} total records ({len(specimen_records)} specimens), "
        f"{len(cases)} cases, {len(breakdowns)} breakdowns, "
        f"{len(people)} people, {len(claims)} claims, {len(hearings)} hearings, "
        f"{len(findings)} findings, {len(scholia)} scholia.",
        file=sys.stderr,
    )


if __name__ == "__main__":
    main()
