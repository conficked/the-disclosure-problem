#!/usr/bin/env python3
"""Read-only data extractor for Concept 3: Living Investigative Monograph.

Reads the derived read-only site.db (building it into /tmp/tdp-dossier-build if
needed via site/scripts/prepare_site_data.py) plus curated repo files and emits
concepts/living-dossier/src/data/tdpData.json.

Never modifies data/uap.db, site/, release-watch/, or mcp/.
"""
import ast
import json
import os
import re
import sqlite3
import subprocess
import sys

SCRIPT_DIR = os.path.dirname(os.path.abspath(__file__))
CONCEPT_DIR = os.path.dirname(SCRIPT_DIR)
REPO_ROOT = os.path.dirname(os.path.dirname(CONCEPT_DIR))
BUILD_DIR = os.environ.get("TDP_DOSSIER_BUILD", "/tmp/tdp-dossier-build")
SITE_DB = os.path.join(BUILD_DIR, "site.db")
OUT_PATH = os.path.join(CONCEPT_DIR, "src", "data", "tdpData.json")

SITE_URL = "https://thedisclosureproblem.com"
MEDIA_BASE = "https://media.thedisclosureproblem.com"

COLLECTION_LABELS = {
    "pursue-tranche": ("PURSUE war.gov Tranches (T01–T09)", "modern_us"),
    "usaf-bluebook": ("Project Blue Book (USAF, 1947–1969)", "cold_war"),
    "nara-uap": ("National Archives: Other UFO Catalog Entries", "cold_war"),
    "nara-rg615": ("National Archives UAP Collection (RG 615)", "modern_us"),
    "cia-ufo": ("CIA FOIA Reading Room: UFOs: Fact or Fiction?", "cold_war"),
    "dia-aawsap": ("DIA FOIA Reading Room: AAWSAP & AATIP", "modern_us"),
    "fbi-vault": ("FBI Vault: UFO & Project Blue Book Files", "cold_war"),
    "nsa-ufo": ("NSA Declassified UFO Documents", "cold_war"),
    "aaro": ("AARO: Documents, Case Resolutions & Videos", "modern_us"),
    "navy-2020": ("2020 Navy Videos (DoD Formal Release)", "modern_us"),
    "foia": ("FOIA Releases (DoD & DoE)", "modern_us"),
    "osd-js-foia": ("OSD/JS FOIA Reading Room: DoD UAP Records", "modern_us"),
    "faa-uap": ("FAA: UAP Reporting Notices & Air Traffic Orders", "modern_us"),
    "nasa-uap": ("NASA: UAP Independent Study Team Records", "modern_us"),
    "nrc-uas": ("U.S. Nuclear Regulatory Commission: UAS Sightings", "modern_us"),
    "official-reports": ("Official Reports (Condon, NAS, Roswell, DoD IG)", "cold_war"),
    "outside-official": ("Unofficial Footage (Outside Government Channels)", "modern_us"),
    "congress-hearings": ("U.S. Congressional UAP Hearing Transcripts", "congress"),
    "congress-record": ("Congressional Record: Floor Statements & Amendments", "congress"),
    "congress-uap": ("U.S. Congress: Member Letters & Released Files", "congress"),
    "us-law": ("U.S. Law: NDAA UAP Provisions", "congress"),
    "chile-sefaa": ("Chile: DGAC SEFAA Case Files", "foreign"),
    "uk-mod": ("UK National Archives: MoD & Air Ministry UFO Files", "foreign"),
    "uk-hansard": ("UK Parliament: Hansard Debates & Written Questions", "foreign"),
    "japan-diet": ("Japan: National Diet Official Minutes", "foreign"),
    "italy-am": ("Italy: Aeronautica Militare UFO Reports", "foreign"),
    "ca-lac": ("Canada: Library & Archives Canada UFO Exhibit", "foreign"),
    "ca-committees": ("Canada: House of Commons Committee Evidence", "foreign"),
    "ca-hansard": ("Canada: House of Commons Written Questions", "foreign"),
    "eu-parliament": ("European Parliament: Written Questions & Answers", "foreign"),
    "spain-ea": ("Spain: Air Force Expedientes OVNI", "foreign"),
    "argentina-ciae": ("Argentina: Air Force CIAE Yearly Reports", "foreign"),
    "archives-nz": ("Archives New Zealand: Government UFO Files", "foreign"),
    "nzdf-ufo": ("New Zealand Defence Force: 2010 UFO Releases", "foreign"),
    "germany-bundestag": ("Germany: Bundestag Questions & Reports", "foreign"),
    "other-gov-uap": ("Other Governments (Canada, UK, Australia, Denmark)", "foreign"),
    "ireland-oireachtas": ("Ireland: Dáil Éireann Written Answers", "foreign"),
    "denmark-flyvevaabnet": ("Denmark: Air Force UFO Archive (2009)", "foreign"),
}


def ensure_site_db():
    if os.path.exists(SITE_DB):
        return
    env = dict(os.environ)
    env["SITE_BUILD"] = BUILD_DIR
    script = os.path.join(REPO_ROOT, "site", "scripts", "prepare_site_data.py")
    subprocess.run([sys.executable, "-I", script], cwd=REPO_ROOT, env=env, check=True)


def open_ro(path):
    conn = sqlite3.connect("file:" + path + "?mode=ro", uri=True)
    conn.row_factory = sqlite3.Row
    return conn


def read_json(rel_path):
    with open(os.path.join(REPO_ROOT, rel_path), "r", encoding="utf-8") as f:
        return json.load(f)


def parse_record_note_d001():
    path = os.path.join(REPO_ROOT, "site", "src", "lib", "recordNotes.tsx")
    with open(path, "r", encoding="utf-8") as f:
        src = f.read()
    m_date = re.search(r'date:\s*"([^"]+)"', src)
    note_date = m_date.group(1) if m_date else "2026-12-16"
    paragraphs = []
    for pm in re.finditer(r"<p(?:\s+className=\"([^\"]+)\")?>(.*?)</p>", src, re.S):
        cls = pm.group(1) or ""
        raw = pm.group(2)
        m_head = re.search(r"<strong>(.*?)</strong>", raw, re.S)
        heading = None
        body = raw
        if m_head:
            heading = re.sub(r"\s+", " ", m_head.group(1)).strip()
            body = raw[m_head.end():]
        # Strip JSX tags and entities cleanly
        body = re.sub(r"<a\s+[^>]*>(.*?)</a>", r"\1", body, flags=re.S)
        body = re.sub(r"<[^>]+>", "", body)
        body = body.replace('{" "}', " ")
        body = body.replace("&quot;", '"').replace("&apos;", "'")
        body = re.sub(r"\s+", " ", body).strip()
        paragraphs.append({
            "heading": heading,
            "text": body,
            "dim": cls == "dim",
        })
    return {"slug": "nara-uap-d001", "date": note_date, "paragraphs": paragraphs}


def parse_llms_txt():
    path = os.path.join(REPO_ROOT, "site", "src", "app", "llms.txt", "route.ts")
    with open(path, "r", encoding="utf-8") as f:
        src = f.read()
    m = re.search(r"const LLMS_TXT = `(.*?)`;", src, re.S)
    if not m:
        return ""
    txt = m.group(1)
    txt = txt.replace("${SITE_NAME}", "the disclosure problem")
    txt = txt.replace(
        "${SITE_DESCRIPTION}",
        "A searchable archive of official UFO and UAP records from the Pentagon, AARO, the National Archives, Project Blue Book, the CIA, the FBI and foreign governments, with a board that checks whistleblower and official claims against the evidence.",
    )
    txt = txt.replace("${SITE_URL}", SITE_URL)
    return txt.strip()


def parse_mcp_tools():
    path = os.path.join(REPO_ROOT, "mcp", "tdp_mcp.py")
    with open(path, "r", encoding="utf-8") as f:
        tree = ast.parse(f.read(), filename=path)
    for node in tree.body:
        if isinstance(node, ast.Assign):
            for target in node.targets:
                if isinstance(target, ast.Name) and target.id == "TOOLS":
                    return ast.literal_eval(node.value)
    return []


def parse_release_watch_sources():
    path = os.path.join(REPO_ROOT, "release-watch", "src", "index.ts")
    with open(path, "r", encoding="utf-8") as f:
        src = f.read()
    sources = []
    block_m = re.search(r"const sources:.*?=\s*\[(.*?)\];", src, re.S)
    if block_m:
        for m in re.finditer(r'\["([^"]+)",\s*"([^"]+)"', block_m.group(1)):
            sources.append({"id": m.group(1), "name": m.group(2)})
    return sources


def strip_outer_quotes(s):
    if not s:
        return ""
    s = s.strip()
    if len(s) >= 2 and ((s[0] == '"' and s[-1] == '"') or (s[0] == "“" and s[-1] == "”")):
        return s[1:-1].strip()
    return s


def fmt_gb(n_bytes):
    return round(n_bytes / (1000 ** 3), 2)


def main():
    ensure_site_db()
    conn = open_ro(SITE_DB)
    cur = conn.cursor()

    site_meta = {}
    for row in cur.execute("SELECT key, value FROM site_meta"):
        site_meta[row["key"]] = row["value"]

    profiles = read_json("site/src/lib/peopleProfiles.generated.json")
    cases_raw = read_json("site/data/site/cases.json")
    breakdowns_raw = read_json("site/data/site/breakdowns.json")

    # Corpus-level metrics
    hosted_row = cur.execute(
        "SELECT COUNT(*) AS cnt, COALESCE(SUM(bytes), 0) AS total_bytes FROM media WHERE status = 'hosted'"
    ).fetchone()
    external_media_count = cur.execute(
        "SELECT COUNT(*) FROM media WHERE status = 'external'"
    ).fetchone()[0]
    missing_media_count = cur.execute(
        "SELECT COUNT(*) FROM media WHERE status = 'missing'"
    ).fetchone()[0]

    distinct_agencies = cur.execute(
        "SELECT COUNT(DISTINCT agency) FROM records WHERE agency IS NOT NULL AND agency != ''"
    ).fetchone()[0]
    redacted_count = cur.execute(
        "SELECT COUNT(*) FROM records WHERE redacted = 1"
    ).fetchone()[0]
    featured_count = cur.execute(
        "SELECT COUNT(*) FROM records WHERE featured = 1"
    ).fetchone()[0]

    type_counts = {}
    for r in cur.execute("SELECT type, COUNT(*) AS n FROM records GROUP BY type ORDER BY n DESC"):
        type_counts[r["type"]] = r["n"]

    date_status_counts = {}
    for r in cur.execute(
        "SELECT COALESCE(incident_date_status, 'none') AS st, COUNT(*) AS n FROM records GROUP BY st ORDER BY n DESC"
    ):
        date_status_counts[r["st"]] = r["n"]

    claim_link_stats = cur.execute(
        "SELECT COUNT(DISTINCT claim_id) AS claims_linked, COUNT(DISTINCT record_slug) AS records_linked, COUNT(*) AS joins FROM claim_records"
    ).fetchone()

    people_with_claims = cur.execute(
        "SELECT COUNT(DISTINCT person_id) FROM claims"
    ).fetchone()[0]

    # Claims summary & full compact claims list
    verdict_counts = {"corroborated": 0, "contradicted": 0, "unverified": 0, "unfalsifiable": 0}
    for r in cur.execute("SELECT verification_status, COUNT(*) AS n FROM claims GROUP BY verification_status"):
        if r["verification_status"] in verdict_counts:
            verdict_counts[r["verification_status"]] = r["n"]

    evidence_state_counts = {"has_evidence": 0, "contextual_only": 0, "none": 0}
    for r in cur.execute("SELECT evidence_state, COUNT(*) AS n FROM claim_stats GROUP BY evidence_state"):
        if r["evidence_state"] in evidence_state_counts:
            evidence_state_counts[r["evidence_state"]] = r["n"]

    status_basis_gap_count = cur.execute(
        "SELECT COUNT(*) FROM claim_stats WHERE status_basis_gap = 1"
    ).fetchone()[0]

    venue_counts = []
    for r in cur.execute("SELECT venue, COUNT(*) AS n FROM claims GROUP BY venue ORDER BY n DESC"):
        venue_counts.append({"venue": r["venue"], "count": r["n"]})

    ev_rel_counts = {}
    for r in cur.execute("SELECT relationship, COUNT(*) AS n FROM claim_evidence GROUP BY relationship ORDER BY n DESC"):
        ev_rel_counts[r["relationship"]] = r["n"]

    # Map claim_id -> evidence rows and linked record slugs
    ev_by_claim = {}
    for r in cur.execute(
        "SELECT claim_id, relationship, source_kind, source_title, source_url, source_date, excerpt, notes FROM claim_evidence ORDER BY id"
    ):
        ev_by_claim.setdefault(r["claim_id"], []).append({
            "relationship": r["relationship"],
            "sourceKind": r["source_kind"],
            "sourceTitle": r["source_title"],
            "sourceUrl": r["source_url"],
            "sourceDate": r["source_date"],
            "excerpt": (r["excerpt"] or "")[:420],
            "notes": (r["notes"] or "")[:240],
        })

    records_by_claim = {}
    for r in cur.execute("SELECT claim_id, record_slug FROM claim_records ORDER BY claim_id, record_slug"):
        records_by_claim.setdefault(r["claim_id"], []).append(r["record_slug"])

    all_claims = []
    claims_by_id = {}
    for r in cur.execute("""
        SELECT c.claim_id, c.person_id, p.name AS person_name, c.claim_date, c.venue, c.venue_detail,
               c.quote_text, c.primary_source_title, c.primary_source_url, c.claim_type,
               c.verification_status, c.verification_notes,
               cs.n_supports, cs.n_contradicts, cs.n_official, cs.n_contextual, cs.n_total,
               cs.evidence_state, cs.status_basis_gap
        FROM claims c
        JOIN people p ON p.person_id = c.person_id
        JOIN claim_stats cs ON cs.claim_id = c.claim_id
        ORDER BY c.claim_date DESC, c.claim_id ASC
    """):
        c_obj = {
            "claimId": r["claim_id"],
            "personId": r["person_id"],
            "personName": r["person_name"],
            "claimDate": r["claim_date"],
            "venue": r["venue"],
            "venueDetail": r["venue_detail"],
            "quoteText": strip_outer_quotes(r["quote_text"]),
            "primarySourceTitle": r["primary_source_title"],
            "primarySourceUrl": r["primary_source_url"],
            "claimType": r["claim_type"],
            "status": r["verification_status"],
            "verificationNotes": (r["verification_notes"] or "")[:420],
            "stats": {
                "supports": r["n_supports"],
                "contradicts": r["n_contradicts"],
                "official": r["n_official"],
                "contextual": r["n_contextual"],
                "total": r["n_total"],
                "evidenceState": r["evidence_state"],
                "statusBasisGap": bool(r["status_basis_gap"]),
            },
            "linkedRecords": records_by_claim.get(r["claim_id"], []),
            "evidence": ev_by_claim.get(r["claim_id"], [])[:4],
        }
        all_claims.append(c_obj)
        claims_by_id[r["claim_id"]] = c_obj

    # Curated claim footnotes (including the 1 real status_basis_gap + high-signal claims across verdicts)
    footnote_ids = [
        "david-grusch-2023-dopsr-cleared-statements",
    ]
    # Add representative contradicted, corroborated, unverified, unfalsifiable claims with rich evidence
    for target_status, target_count in [("contradicted", 3), ("corroborated", 2), ("unverified", 2), ("unfalsifiable", 2)]:
        candidates = [
            c for c in all_claims
            if c["status"] == target_status and c["claimId"] not in footnote_ids and len(c["evidence"]) > 0
        ]
        candidates.sort(key=lambda x: (len(x["linkedRecords"]), x["stats"]["total"]), reverse=True)
        for cand in candidates[:target_count]:
            footnote_ids.append(cand["claimId"])

    claim_footnotes = [claims_by_id[cid] for cid in footnote_ids if cid in claims_by_id]

    # People & Prosopography (all 59 principals)
    appearances_by_person = {}
    for r in cur.execute("""
        SELECT ha.person_id, h.hearing_id, h.hearing_date, h.title, ha.sworn
        FROM hearing_appearances ha
        JOIN hearings h ON h.hearing_id = ha.hearing_id
        ORDER BY h.hearing_date DESC
    """):
        appearances_by_person.setdefault(r["person_id"], []).append({
            "hearingId": r["hearing_id"],
            "date": r["hearing_date"],
            "title": r["title"],
            "sworn": bool(r["sworn"]),
        })

    mix_by_person = {}
    claims_by_person = {}
    for c in all_claims:
        pid = c["personId"]
        m = mix_by_person.setdefault(pid, {"corroborated": 0, "contradicted": 0, "unverified": 0, "unfalsifiable": 0})
        if c["status"] in m:
            m[c["status"]] += 1
        claims_by_person.setdefault(pid, []).append(c["claimId"])

    people_list = []
    monetization_counts = {"active_commercial": 0, "nonprofit_salaried": 0, "partial_media": 0, "none_found": 0}
    filings_people_count = 0
    controversies_people_count = 0
    legal_people_count = 0

    for r in cur.execute("SELECT * FROM people ORDER BY name ASC"):
        pid = r["person_id"]
        prof = profiles.get(pid, {})
        mon = prof.get("monetization") or {}
        m_status = mon.get("status") or "none_found"
        if m_status in monetization_counts:
            monetization_counts[m_status] += 1
        pub_filings = mon.get("publicFilings") or []
        rev_channels = mon.get("revenueChannels") or []
        controversies = prof.get("controversies") or []
        legal = prof.get("legal") or []
        if len(pub_filings) > 0:
            filings_people_count += 1
        if len(controversies) > 0:
            controversies_people_count += 1
        if len(legal) > 0:
            legal_people_count += 1

        mix = mix_by_person.get(pid, {"corroborated": 0, "contradicted": 0, "unverified": 0, "unfalsifiable": 0})
        c_total = sum(mix.values())

        def clean_prose_items(items, limit=3):
            out = []
            for it in items[:limit]:
                if isinstance(it, dict):
                    out.append({
                        "title": it.get("title") or it.get("topic") or it.get("case") or it.get("matter") or "",
                        "summary": (it.get("summary") or it.get("detail") or it.get("description") or "")[:320],
                        "period": it.get("period") or it.get("date") or it.get("year") or "",
                        "source": it.get("source") or it.get("sourceUrl") or "",
                    })
                elif isinstance(it, str):
                    out.append({"title": "", "summary": it[:320], "period": "", "source": ""})
            return out

        people_list.append({
            "personId": pid,
            "name": r["name"],
            "affiliation": r["affiliation"] or prof.get("affiliation") or "",
            "roles": [x.strip() for x in (r["roles"] or "").split(",") if x.strip()],
            "inAgeOfDisclosure": bool(r["in_age_of_disclosure"]),
            "summary": (prof.get("summary") or r["notes"] or "")[:360],
            "lastResearched": prof.get("lastResearched") or "",
            "monetizationStatus": m_status,
            "monetizationSummary": (mon.get("summary") or "")[:360],
            "publicFilingsCount": len(pub_filings),
            "publicFilings": [
                {
                    "filing": f.get("filing") or "",
                    "entity": f.get("entity") or "",
                    "period": f.get("period") or "",
                    "amount": f.get("amount") or "",
                    "detail": (f.get("detail") or "")[:280],
                    "source": f.get("source") or "",
                }
                for f in pub_filings[:4]
            ],
            "revenueChannels": [
                {
                    "category": ch.get("category") or "",
                    "item": ch.get("item") or "",
                    "period": ch.get("period") or "",
                    "detail": (ch.get("detail") or "")[:220],
                }
                for ch in rev_channels[:5]
            ],
            "controversiesCount": len(controversies),
            "controversies": clean_prose_items(controversies, 3),
            "legalCount": len(legal),
            "legal": clean_prose_items(legal, 3),
            "claimsCount": c_total,
            "mix": mix,
            "hearingsCount": len(appearances_by_person.get(pid, [])),
            "appearances": appearances_by_person.get(pid, []),
        })

    # Sort default people list by claimsCount desc, then name asc
    people_list.sort(key=lambda p: (-p["claimsCount"], p["name"]))

    # Official findings map for enriching cases
    findings_list = []
    findings_by_id = {}
    for r in cur.execute("SELECT * FROM official_findings ORDER BY document_date DESC, finding_id ASC"):
        f_obj = {
            "findingId": r["finding_id"],
            "title": r["title"],
            "issuingBody": r["issuing_body"],
            "documentDate": r["document_date"],
            "documentType": r["document_type"],
            "summary": (r["summary"] or "")[:360],
            "recordSlug": r["record_slug"],
            "sourceUrl": r["source_url"],
        }
        findings_list.append(f_obj)
        findings_by_id[r["finding_id"]] = f_obj

    breakdown_by_case = {b["case"]: b["id"] for b in breakdowns_raw}
    cases_enriched = []
    for c in cases_raw:
        f_details = [findings_by_id[fid] for fid in (c.get("findings") or []) if fid in findings_by_id]
        cases_enriched.append({
            "id": c["id"],
            "title": c["title"],
            "date": c["date"],
            "place": c["place"],
            "summary": c["summary"],
            "records": c.get("records") or [],
            "findings": [
                {"findingId": fd["findingId"], "title": fd["title"], "issuingBody": fd["issuingBody"], "documentDate": fd["documentDate"]}
                for fd in f_details
            ],
            "hearings": c.get("hearings") or [],
            "breakdownId": breakdown_by_case.get(c["id"]),
        })

    breakdowns_enriched = []
    for b in breakdowns_raw:
        linked_claims = [
            {
                "claimId": claims_by_id[cid]["claimId"],
                "personName": claims_by_id[cid]["personName"],
                "status": claims_by_id[cid]["status"],
                "quoteText": claims_by_id[cid]["quoteText"][:240],
            }
            for cid in (b.get("claims") or [])
            if cid in claims_by_id
        ]
        b_copy = dict(b)
        b_copy["linkedClaims"] = linked_claims
        breakdowns_enriched.append(b_copy)

    # Corpus decades & collections & strata
    decades_blob = json.loads(site_meta.get("records_per_decade", "{}"))
    decades = decades_blob.get("decades") or []
    undated = decades_blob.get("undated", 0)

    collections = []
    strata_totals = {
        "cold_war": {"id": "cold_war", "label": "Cold War Microfilm & Archival Stacks", "note": "Project Blue Book (1947–1969), NARA catalog, CIA/FBI/NSA historical releases", "count": 0, "collections": []},
        "foreign": {"id": "foreign", "label": "Foreign Governments & Parliaments (13+ Nations)", "note": "Chile SEFAA, UK MoD & Hansard, Japan Diet, Italy, Canada, EU, Spain, Argentina, NZ, Germany, Ireland, Denmark", "count": 0, "collections": []},
        "modern_us": {"id": "modern_us", "label": "Modern U.S. Disclosures (PURSUE, AARO, NARA RG 615)", "note": "9 war.gov PURSUE tranches (28.30 GB), AARO resolutions/videos, DIA AAWSAP, NASA, FAA, OSD/JS FOIA", "count": 0, "collections": []},
        "congress": {"id": "congress", "label": "U.S. Congress & Statutory Record", "note": "6 public hearings, Congressional Record floor statements, member letters, NDAA UAP provisions", "count": 0, "collections": []},
    }
    for r in cur.execute(
        "SELECT COALESCE(collection, 'pursue-tranche') AS col, COUNT(*) AS n FROM records GROUP BY col ORDER BY n DESC"
    ):
        col = r["col"]
        n = r["n"]
        label, stratum = COLLECTION_LABELS.get(col, (col, "modern_us"))
        entry = {"slug": col, "label": label, "count": n, "stratum": stratum}
        collections.append(entry)
        strata_totals[stratum]["count"] += n
        strata_totals[stratum]["collections"].append(entry)

    strata = [
        strata_totals["cold_war"],
        strata_totals["foreign"],
        strata_totals["modern_us"],
        strata_totals["congress"],
    ]

    # PURSUE releases
    releases = []
    pursue_total_bytes = 0
    for r in cur.execute("SELECT * FROM releases ORDER BY tranche DESC"):
        pursue_total_bytes += r["hosted_media_bytes"]
        releases.append({
            "tranche": r["tranche"],
            "releaseDate": r["release_date"],
            "recordCount": r["record_count"],
            "typeCounts": json.loads(r["type_counts"]),
            "agencyCounts": json.loads(r["agency_counts"]),
            "hostedBytes": r["hosted_media_bytes"],
            "hostedGb": round(r["hosted_media_bytes"] / (1000 ** 3), 2),
            "hostedMb": round(r["hosted_media_bytes"] / (1000 ** 2), 1),
            "hostedMediaCount": r["hosted_media_count"],
            "missingMediaCount": r["missing_media_count"],
        })

    # Hearings
    witnesses_by_hearing = {}
    for r in cur.execute("""
        SELECT ha.hearing_id, p.name, ha.sworn
        FROM hearing_appearances ha
        JOIN people p ON p.person_id = ha.person_id
        ORDER BY p.name ASC
    """):
        witnesses_by_hearing.setdefault(r["hearing_id"], []).append({
            "name": r["name"],
            "sworn": bool(r["sworn"]),
        })

    hearings = []
    for r in cur.execute("SELECT * FROM hearings ORDER BY hearing_date DESC"):
        hearings.append({
            "hearingId": r["hearing_id"],
            "date": r["hearing_date"],
            "body": r["body"],
            "title": r["title"],
            "officialPageUrl": r["official_page_url"],
            "transcriptUrl": r["transcript_url"],
            "witnesses": witnesses_by_hearing.get(r["hearing_id"], []),
        })

    # Build curated searchable Appendix Records index (100% real records from site.db)
    selected_slugs = []
    seen_slugs = set()

    def add_slugs(rows):
        for r in rows:
            sl = r[0]
            if sl and sl not in seen_slugs:
                seen_slugs.add(sl)
                selected_slugs.append(sl)

    # Priority slugs
    add_slugs([("nara-uap-d001",), ("nara-uap-d002",), ("bluebook-302554913",)])
    # Case records
    for c in cases_raw:
        add_slugs([(sl,) for sl in (c.get("records") or [])])
    # All featured records
    add_slugs(cur.execute("SELECT slug FROM records WHERE featured = 1 ORDER BY id"))
    # All 53 records linked to claims
    add_slugs(cur.execute("SELECT DISTINCT record_slug FROM claim_records ORDER BY record_slug"))
    # Recent PURSUE Tranches 09, 08, 07 highlights
    add_slugs(cur.execute("SELECT slug FROM records WHERE release_tranche = 9 ORDER BY id LIMIT 22"))
    add_slugs(cur.execute("SELECT slug FROM records WHERE release_tranche = 8 ORDER BY id LIMIT 14"))
    add_slugs(cur.execute("SELECT slug FROM records WHERE release_tranche = 7 ORDER BY id LIMIT 10"))
    # Representative samples across major collections
    sample_cols = [
        ("aaro", 12), ("congress-hearings", 7), ("us-law", 6), ("nara-rg615", 8),
        ("dia-aawsap", 8), ("cia-ufo", 8), ("fbi-vault", 6), ("nsa-ufo", 5),
        ("nasa-uap", 5), ("faa-uap", 5), ("official-reports", 6),
        ("chile-sefaa", 8), ("uk-mod", 8), ("uk-hansard", 8), ("japan-diet", 6),
        ("italy-am", 5), ("argentina-ciae", 5), ("spain-ea", 5), ("eu-parliament", 5),
        ("ca-committees", 5), ("archives-nz", 5), ("nzdf-ufo", 4), ("germany-bundestag", 4),
        ("ireland-oireachtas", 3), ("denmark-flyvevaabnet", 3), ("usaf-bluebook", 16),
    ]
    for col, lim in sample_cols:
        add_slugs(cur.execute(
            "SELECT slug FROM records WHERE collection = ? ORDER BY (description IS NOT NULL AND description != '') DESC, id ASC LIMIT ?",
            (col, lim),
        ))

    appendix_records = []
    for sl in selected_slugs:
        r = cur.execute("""
            SELECT r.slug, r.record_key, r.title, r.type, r.agency, r.collection,
                   r.release_tranche, r.release_date, r.incident_date, r.incident_date_published,
                   r.incident_date_status, r.location, r.redacted, r.featured,
                   r.description, r.official_url,
                   m.sha256, m.path AS media_path, m.bytes AS media_bytes, m.status AS media_status
            FROM records r
            LEFT JOIN record_media rm ON rm.record_id = r.id AND rm.role = 'primary'
            LEFT JOIN media m ON m.id = rm.media_id
            WHERE r.slug = ?
            LIMIT 1
        """, (sl,)).fetchone()
        if not r:
            continue
        col_key = r["collection"] or "pursue-tranche"
        col_label, stratum = COLLECTION_LABELS.get(col_key, (col_key, "modern_us"))
        appendix_records.append({
            "slug": r["slug"],
            "recordKey": r["record_key"],
            "title": r["title"],
            "type": r["type"],
            "agency": r["agency"] or "",
            "collection": col_key,
            "collectionLabel": col_label,
            "stratum": stratum,
            "releaseTranche": r["release_tranche"],
            "releaseDate": r["release_date"],
            "incidentDate": r["incident_date"],
            "incidentDatePublished": r["incident_date_published"],
            "incidentDateStatus": r["incident_date_status"],
            "location": r["location"] or "",
            "redacted": bool(r["redacted"]),
            "featured": bool(r["featured"]),
            "description": (r["description"] or "")[:480],
            "officialUrl": r["official_url"] or "",
            "sha256": r["sha256"] or "",
            "hostedUrl": (MEDIA_BASE + "/" + r["media_path"].lstrip("/")) if r["media_path"] else "",
            "mediaBytes": r["media_bytes"] or 0,
            "mediaStatus": r["media_status"] or "catalogue_only",
        })

    # Authentic /api/v1 sample payloads
    d001 = next((x for x in appendix_records if x["slug"] == "nara-uap-d001"), None)
    gap_claim = claims_by_id.get("david-grusch-2023-dopsr-cleared-statements")
    elizondo = next((p for p in people_list if p["personId"] == "luis-elizondo"), None)
    elizondo_claims = [c for c in all_claims if c["personId"] == "luis-elizondo"][:3]

    gofast_hits = [
        {"kind": "record", "slug": r["slug"], "title": r["title"], "agency": r["agency"], "incidentDate": r["incidentDate"]}
        for r in appendix_records if "gofast" in (r["slug"] + " " + r["title"]).lower()
    ][:4]
    gofast_claim_hits = [
        {"kind": "claim", "claimId": c["claimId"], "personName": c["personName"], "status": c["status"], "quote": c["quoteText"][:120]}
        for c in all_claims if "gofast" in (c["claimId"] + " " + c["quoteText"]).lower()
    ][:3]

    api_samples = {
        "index": {
            "endpoint": "GET /api/v1",
            "status": "live",
            "payload": {
                "name": "the disclosure problem",
                "version": "v1",
                "url": SITE_URL,
                "docs": SITE_URL + "/about/api",
                "feed": SITE_URL + "/rss.xml",
                "license": "CC0-1.0",
                "builtAt": site_meta.get("built_at"),
                "counts": {
                    "records": int(site_meta.get("record_count", 16555)),
                    "trancheRecords": int(site_meta.get("tranche_record_count", 600)),
                    "collections": 37,
                },
                "endpoints": {
                    "records": SITE_URL + "/api/v1/records",
                    "recordDetail": SITE_URL + "/api/v1/records/{slug}",
                    "recordText": SITE_URL + "/api/v1/records/{slug}/text",
                    "claims": SITE_URL + "/api/v1/claims",
                    "claimDetail": SITE_URL + "/api/v1/claims/{claimId}",
                    "people": SITE_URL + "/api/v1/people",
                    "personDetail": SITE_URL + "/api/v1/people/{personId}",
                    "search": SITE_URL + "/api/v1/search?q={query}",
                },
            },
        },
        "record": {
            "endpoint": "GET /api/v1/records/nara-uap-d001",
            "status": "live",
            "payload": {
                "url": SITE_URL + "/records/nara-uap-d001",
                "record": {
                    "slug": d001["slug"],
                    "recordKey": d001["recordKey"],
                    "title": d001["title"],
                    "type": d001["type"],
                    "agency": d001["agency"],
                    "releaseTranche": d001["releaseTranche"],
                    "releaseDate": d001["releaseDate"],
                    "incidentDate": d001["incidentDate"],
                    "incidentDateStatus": d001["incidentDateStatus"],
                    "redacted": d001["redacted"],
                    "officialUrl": d001["officialUrl"],
                },
                "media": [
                    {
                        "role": "primary",
                        "status": d001["mediaStatus"],
                        "bytes": d001["mediaBytes"],
                        "sha256": d001["sha256"],
                        "url": d001["hostedUrl"],
                    }
                ],
                "editorialNote": "2026-12-16 research note attached in site/src/lib/recordNotes.tsx",
            } if d001 else {},
        },
        "claim": {
            "endpoint": "GET /api/v1/claims/david-grusch-2023-dopsr-cleared-statements",
            "status": "live",
            "payload": {
                "url": SITE_URL + "/claims/david-grusch-2023-dopsr-cleared-statements",
                "claim": {
                    "claimId": gap_claim["claimId"],
                    "personId": gap_claim["personId"],
                    "claimDate": gap_claim["claimDate"],
                    "venue": gap_claim["venue"],
                    "verificationStatus": gap_claim["status"],
                    "quoteText": gap_claim["quoteText"],
                },
                "stats": gap_claim["stats"],
                "evidence": gap_claim["evidence"],
            } if gap_claim else {},
        },
        "person": {
            "endpoint": "GET /api/v1/people/luis-elizondo",
            "status": "live",
            "payload": {
                "url": SITE_URL + "/people/luis-elizondo",
                "person": {
                    "personId": elizondo["personId"],
                    "name": elizondo["name"],
                    "affiliation": elizondo["affiliation"],
                    "roles": elizondo["roles"],
                },
                "mix": elizondo["mix"],
                "claims": {
                    "total": elizondo["claimsCount"],
                    "sample": [
                        {"claimId": c["claimId"], "date": c["claimDate"], "status": c["status"], "quote": c["quoteText"][:110]}
                        for c in elizondo_claims
                    ],
                },
            } if elizondo else {},
        },
        "search": {
            "endpoint": "GET /api/v1/search?q=gofast&limit=10",
            "status": "live",
            "payload": {
                "query": "gofast",
                "countsByKind": {"record": len(gofast_hits), "claim": len(gofast_claim_hits)},
                "hits": gofast_hits + gofast_claim_hits,
            },
        },
        "proposed_breakdowns": {
            "endpoint": "GET /api/v1/breakdowns  [PROPOSED v1.1]",
            "status": "proposed",
            "payload": {
                "note": "Proposed API addition: site_meta.breakdowns & site_meta.cases exist in site.db today but are not yet mounted under /api/v1.",
                "count": len(breakdowns_raw),
                "breakdowns": [
                    {
                        "id": b["id"],
                        "case": b["case"],
                        "title": b["title"],
                        "analysed": b["analysed"],
                        "verdict": b["verdict"],
                        "verdictLine": b["verdict_line"],
                        "script": b["script"],
                        "official": b["official"],
                    }
                    for b in breakdowns_raw
                ],
            },
        },
        "proposed_cases": {
            "endpoint": "GET /api/v1/cases  [PROPOSED v1.1]",
            "status": "proposed",
            "payload": {
                "note": "Proposed API addition: exposes all 10 curated sensor cases with linked findings, records, and breakdownId.",
                "count": len(cases_enriched),
                "cases": [
                    {
                        "id": c["id"],
                        "title": c["title"],
                        "date": c["date"],
                        "place": c["place"],
                        "records": c["records"],
                        "breakdownId": c["breakdownId"],
                    }
                    for c in cases_enriched[:5]
                ],
            },
        },
    }

    # RSS sample items (exact format from site/src/app/rss.xml/route.ts)
    rss_items = []
    for rel in releases[:3]:
        mix_str = ", ".join(f"{v} {k}" for k, v in rel["typeCounts"].items())
        rss_items.append({
            "title": f"PURSUE Release {rel['tranche']:02d}: {rel['recordCount']} records ({mix_str})",
            "link": f"{SITE_URL}/releases/{rel['tranche']}",
            "guid": f"tdp:release:{rel['tranche']}",
            "category": "release",
            "pubDate": rel["releaseDate"],
            "description": f"Official war.gov PURSUE tranche {rel['tranche']} archived on the disclosure problem: {rel['recordCount']} records ({mix_str}).",
        })
    for f in findings_list[:3]:
        rss_items.append({
            "title": f"Official finding: {f['title']}" + (f" ({f['issuingBody']})" if f["issuingBody"] else ""),
            "link": f"{SITE_URL}/findings/{f['findingId']}",
            "guid": f"tdp:finding:{f['findingId']}",
            "category": "finding",
            "pubDate": f["documentDate"] or "",
            "description": f"{f['issuingBody']}: {f['title']}",
        })
    for c in all_claims[:4]:
        q = c["quoteText"]
        ev_label = "1 evidence row" if c["stats"]["total"] == 1 else f"{c['stats']['total']} evidence rows"
        rss_items.append({
            "title": f"Claim [{c['status']}]: {c['personName']}: {q[:100]}{'...' if len(q) > 100 else ''}",
            "link": f"{SITE_URL}/claims/{c['claimId']}",
            "guid": f"tdp:claim:{c['claimId']}",
            "category": "claim",
            "pubDate": c["claimDate"] or "",
            "description": f"{c['personName']} ({c['status']}, {ev_label}): \"{q[:160]}\"",
        })
    rss_items.sort(key=lambda x: x["pubDate"] or "", reverse=True)

    output = {
        "meta": {
            "builtAt": site_meta.get("built_at"),
            "sourceDbSha256": site_meta.get("source_db_sha256"),
            "latestTranche": int(site_meta.get("latest_tranche", 9)),
            "latestReleaseDate": site_meta.get("latest_release_date", "2026-12-11"),
            "recordsCount": int(site_meta.get("record_count", 16555)),
            "pursueRecordsCount": int(site_meta.get("tranche_record_count", 600)),
            "pursueHostedGb": fmt_gb(pursue_total_bytes),
            "hostedMediaCount": hosted_row["cnt"],
            "hostedMediaBytes": hosted_row["total_bytes"],
            "hostedMediaGb": fmt_gb(hosted_row["total_bytes"]),
            "externalMediaCount": external_media_count,
            "missingMediaCount": missing_media_count,
            "mediaPagesCount": int(site_meta.get("count_media_pages", 126986)),
            "recordLinksCount": int(site_meta.get("count_record_links", 1100)),
            "claimsCount": int(site_meta.get("count_claims", 392)),
            "claimEvidenceCount": int(site_meta.get("count_claim_evidence", 816)),
            "claimsLinkedToRecords": claim_link_stats["claims_linked"],
            "recordsLinkedToClaims": claim_link_stats["records_linked"],
            "claimRecordJoins": claim_link_stats["joins"],
            "peopleCount": int(site_meta.get("count_people", 59)),
            "peopleWithClaimsCount": people_with_claims,
            "casesCount": len(cases_enriched),
            "breakdownsCount": len(breakdowns_enriched),
            "hearingsCount": int(site_meta.get("count_hearings", 6)),
            "hearingAppearancesCount": int(site_meta.get("count_hearing_appearances", 19)),
            "officialFindingsCount": int(site_meta.get("count_official_findings", 33)),
            "releasesCount": int(site_meta.get("count_releases", 9)),
            "collectionsCount": 37,
            "distinctAgenciesCount": distinct_agencies,
            "xSourcesCount": int(site_meta.get("count_x_sources", 254)),
            "redactedCount": redacted_count,
            "featuredCount": featured_count,
            "pivotFixedCount": int(site_meta.get("incident_dates_corrected", 135)),
            "searchFtsCount": int(site_meta.get("count_search_fts", 22279)),
            "typeCounts": type_counts,
            "dateStatusCounts": date_status_counts,
        },
        "claimsSummary": {
            "verdictCounts": verdict_counts,
            "evidenceStateCounts": evidence_state_counts,
            "statusBasisGapCount": status_basis_gap_count,
            "venueCounts": venue_counts,
            "evidenceRelationshipCounts": ev_rel_counts,
            "statusBasisGapClaim": gap_claim,
            "footnotes": claim_footnotes,
        },
        "claims": all_claims,
        "cases": cases_enriched,
        "breakdowns": breakdowns_enriched,
        "prosopography": {
            "monetizationCounts": monetization_counts,
            "filingsPeopleCount": filings_people_count,
            "controversiesPeopleCount": controversies_people_count,
            "legalPeopleCount": legal_people_count,
            "people": people_list,
        },
        "corpus": {
            "decades": decades,
            "undated": undated,
            "collections": collections,
            "strata": strata,
            "releases": releases,
            "hearings": hearings,
            "findings": findings_list,
        },
        "appendixRecords": appendix_records,
        "recordNoteD001": parse_record_note_d001(),
        "releaseWatchSources": parse_release_watch_sources(),
        "protocol": {
            "apiSamples": api_samples,
            "rssSampleItems": rss_items[:8],
            "llmsTxt": parse_llms_txt(),
            "mcpTools": parse_mcp_tools(),
        },
    }

    os.makedirs(os.path.dirname(OUT_PATH), exist_ok=True)
    with open(OUT_PATH, "w", encoding="utf-8") as f:
        json.dump(output, f, separators=(",", ":"), ensure_ascii=False)

    size_kb = os.path.getsize(OUT_PATH) / 1024.0
    print(f"Wrote {OUT_PATH} ({size_kb:.1f} KB)")
    print("Verified counts:", json.dumps({
        "records": output["meta"]["recordsCount"],
        "hostedGb": output["meta"]["hostedMediaGb"],
        "claims": output["meta"]["claimsCount"],
        "people": output["meta"]["peopleCount"],
        "cases": output["meta"]["casesCount"],
        "breakdowns": output["meta"]["breakdownsCount"],
        "appendixRecords": len(appendix_records),
        "monetization": monetization_counts,
        "filingsPeople": filings_people_count,
        "controversiesPeople": controversies_people_count,
        "legalPeople": legal_people_count,
        "releaseWatchSources": len(output["releaseWatchSources"]),
        "mcpTools": len(output["protocol"]["mcpTools"]),
    }, indent=2))


if __name__ == "__main__":
    main()
