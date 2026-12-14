#!/usr/bin/env python3
"""Export the UAP database to CSV/JSONL and compute statistics."""
import os, sqlite3, csv, json, re, gzip
from datetime import datetime, timezone

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
DB = os.path.join(ROOT, "data", "uap.db")
OUT = os.path.join(ROOT, "exports")

# Some records were published with two-digit years pivoted into the future (2057 for 1957); the site
# build corrects them the same way (site/scripts/prepare_site_data.py, parse_incident).
def year_of(s):
    if not s:
        return None
    m = re.search(r"(19|20)\d{2}", s)
    if not m:
        return None
    y = int(m.group(0))
    return y - 100 if y >= 2027 else y

def dump(con, table, path, cols=None):
    cur = con.execute(f"SELECT * FROM {table}")
    names = [d[0] for d in cur.description]
    rows = cur.fetchall()
    with open(path, "w", newline="", encoding="utf-8") as f:
        w = csv.writer(f)
        w.writerow(names)
        w.writerows(rows)
    print(f"{table}: {len(rows)} rows -> {path}")

def main():
    os.makedirs(OUT, exist_ok=True)
    con = sqlite3.connect(DB)
    con.row_factory = sqlite3.Row

    # add a normalized incident year for faceting
    try:
        con.execute("ALTER TABLE records ADD COLUMN incident_year INTEGER")
    except sqlite3.OperationalError:
        pass
    for r in con.execute("SELECT id, incident_date FROM records").fetchall():
        con.execute("UPDATE records SET incident_year=? WHERE id=?", (year_of(r["incident_date"]), r["id"]))
    con.commit()

    for t in ["records", "documents", "dvids_assets", "dvids_search", "aaro_documents",
              "aaro_media", "agency_reports", "fbi_documents", "nara_items", "nara_documents",
              "nara_references", "record_documents", "sources",
              "people", "claims", "claim_evidence", "hearings", "hearing_appearances",
              "official_findings", "x_sources"]:
        dump(con, t, os.path.join(OUT, t + ".csv"))

    # combined JSONL: one record with its documents and video asset
    with open(os.path.join(OUT, "uap_records.jsonl"), "w", encoding="utf-8") as f:
        for r in con.execute("SELECT * FROM records ORDER BY release_tranche, title"):
            d = dict(r)
            d["documents"] = [dict(x) for x in con.execute(
                """SELECT d.filename,d.ext,d.bytes,d.sha256,d.pdf_pages,d.path
                   FROM record_documents rd JOIN documents d ON d.id=rd.document_id
                   WHERE rd.record_pk=?""", (r["id"],))]
            if r["dvids_video_id"]:
                v = con.execute("SELECT * FROM dvids_assets WHERE id LIKE ?",
                                (f"%{r['dvids_video_id']}",)).fetchone()
                d["video"] = dict(v) if v else None
            f.write(json.dumps(d, ensure_ascii=False) + "\n")

    # document text corpus (gzip)
    with gzip.open(os.path.join(OUT, "documents_text.jsonl.gz"), "wt", encoding="utf-8") as f:
        for d in con.execute("SELECT record_id,filename,sha256,pdf_pages,text_excerpt FROM documents WHERE text_excerpt IS NOT NULL"):
            f.write(json.dumps(dict(d), ensure_ascii=False) + "\n")

    stats = {
        "generated_at": datetime.now(timezone.utc).isoformat(timespec="seconds"),
        "records": con.execute("SELECT COUNT(*) FROM records").fetchone()[0],
        "records_with_local_document": con.execute("SELECT COUNT(DISTINCT record_pk) FROM record_documents").fetchone()[0],
        "documents": con.execute("SELECT COUNT(*) FROM documents").fetchone()[0],
        "document_bytes": con.execute("SELECT SUM(bytes) FROM documents").fetchone()[0],
        "document_pages": con.execute("SELECT SUM(pdf_pages) FROM documents").fetchone()[0],
        "documents_with_text": con.execute("SELECT COUNT(*) FROM documents WHERE LENGTH(COALESCE(text_excerpt,''))>200").fetchone()[0],
        "dvids_assets": con.execute("SELECT COUNT(*) FROM dvids_assets").fetchone()[0],
        "dvids_mp4_bytes": con.execute("SELECT SUM(mp4_bytes) FROM dvids_assets").fetchone()[0],
        "aaro_documents": con.execute("SELECT COUNT(*) FROM aaro_documents").fetchone()[0],
        "aaro_media": con.execute("SELECT COUNT(*) FROM aaro_media").fetchone()[0],
        "fbi_documents": con.execute("SELECT COUNT(*) FROM fbi_documents").fetchone()[0],
        "fbi_pages": con.execute("SELECT SUM(pdf_pages) FROM fbi_documents").fetchone()[0],
        "dvids_search": con.execute("SELECT COUNT(*) FROM dvids_search").fetchone()[0],
        "nara_items": con.execute("SELECT COUNT(*) FROM nara_items").fetchone()[0],
        "nara_documents": con.execute("SELECT COUNT(*) FROM nara_documents").fetchone()[0],
        "nara_pages": con.execute("SELECT SUM(pdf_pages) FROM nara_documents").fetchone()[0],
        "nara_bytes": con.execute("SELECT SUM(bytes) FROM nara_documents").fetchone()[0],
        "nara_references": con.execute("SELECT COUNT(*) FROM nara_references").fetchone()[0],
        "agency_reports": con.execute("SELECT COUNT(*) FROM agency_reports").fetchone()[0],
        "people": con.execute("SELECT COUNT(*) FROM people").fetchone()[0],
        "claims": con.execute("SELECT COUNT(*) FROM claims").fetchone()[0],
        "hearings": con.execute("SELECT COUNT(*) FROM hearings").fetchone()[0],
        "hearing_appearances": con.execute("SELECT COUNT(*) FROM hearing_appearances").fetchone()[0],
        "official_findings": con.execute("SELECT COUNT(*) FROM official_findings").fetchone()[0],
        "x_sources": con.execute("SELECT COUNT(*) FROM x_sources").fetchone()[0],
        "by_tranche": {str(k): v for k, v in con.execute(
            "SELECT release_tranche, COUNT(*) FROM records GROUP BY 1 ORDER BY 1")},
        "by_agency": {k: v for k, v in con.execute(
            "SELECT agency, COUNT(*) FROM records GROUP BY 1 ORDER BY 2 DESC")},
        "by_type": {k: v for k, v in con.execute(
            "SELECT type, COUNT(*) FROM records GROUP BY 1 ORDER BY 2 DESC")},
        "incident_years": {str(k): v for k, v in con.execute(
            "SELECT incident_year, COUNT(*) FROM records WHERE incident_year IS NOT NULL GROUP BY 1 ORDER BY 1")},
    }
    json.dump(stats, open(os.path.join(OUT, "stats.json"), "w"), indent=1)
    print(json.dumps(stats, indent=1)[:1500])
    con.close()

if __name__ == "__main__":
    main()
