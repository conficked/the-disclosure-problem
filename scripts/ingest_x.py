#!/usr/bin/env python3
"""Normalize saved X API payloads in data/raw/x/ into the x_sources table."""
import json, os, sqlite3, glob
from datetime import datetime, timezone

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
DB = os.path.join(ROOT, "data", "uap.db")
RAW = os.path.join(ROOT, "data", "raw", "x")

# Verified 2026-11-22. See data/raw/x/ACCOUNT_POLICY.md.
AUTHOR_TYPE = {
    "DeptofWar": ("government_agency", "U.S. Department of War"),
    "DoW_AARO": ("official_account", "All-domain Anomaly Resolution Office"),
    "NASA": ("government_agency", "NASA"),
    "ODNIgov": ("government_agency", "Office of the Director of National Intelligence"),
    "GOPoversight": ("official_account", "House Oversight Committee (majority)"),
    "OversightDems": ("official_account", "House Oversight Committee (minority)"),
    "HouseIntel": ("official_account", "House Permanent Select Committee on Intelligence (majority)"),
    "marcorubio": ("member_of_congress", "U.S. Senate / later administration official"),
    "SenGillibrand": ("member_of_congress", "U.S. Senate"),
    "SenatorRounds": ("member_of_congress", "U.S. Senate"),
    "SenSchumer": ("member_of_congress", "U.S. Senate"),
    "RepTimBurchett": ("member_of_congress", "U.S. House (press office)"),
    "RepLuna": ("member_of_congress", "U.S. House"),
    "RepEricBurlison": ("member_of_congress", "U.S. House"),
    "RepDanCrenshaw": ("member_of_congress", "U.S. House"),
    "RepAndreCarson": ("member_of_congress", "U.S. House"),
    "RepJamesComer": ("member_of_congress", "U.S. House"),
    "RepRobertGarcia": ("member_of_congress", "U.S. House"),
    "rosscoulthart": ("named_journalist", "NewsNation"),
    "lesliekean": ("named_journalist", "independent journalist; NYT and other outlets"),
    "shellenberger": ("named_journalist", "Public"),
    "helenecooper": ("named_journalist", "The New York Times"),
    "HouseIntel": ("official_account", "House Permanent Select Committee on Intelligence (majority)"),
    "LueElizondo": ("principal", "former DoD official / AATIP claimant"),
    "JeremyCorbell": ("principal", "filmmaker / journalist"),
    "uncertainvector": ("principal", "Ryan Graves, former Navy pilot"),
    "jaystratton": ("principal", "former UAPTF director"),
    "ChrisKMellon": ("principal", "former DASD Intelligence"),
}
# Hard rejects even if they appear in a payload.
OFFTOPIC_POST_IDS = {
    # Honor Flight / keyword-collision posts, not UAP content
    "2115090114514649101", "2115090060852748567",
    "1548740478098628610", "1308778755868053506",
    "1891508048780509208",
    "2037460257669054898", "1975975459650523196", "1743432481120944629",
    "1592918598900940800", "1347613404387823616", "1336810741417058304", "1309460642907201537",
    "2106899035919471103", "2105342175990956183", "2103225757690458190",
    "2098485189911425081", "2098462239808172373",
}
REJECT = {"DoD_AARO", "HouseOversight", "gknapp", "GKnapp", "GeorgeKnapp",
          "ChrisMellon", "MellonChris", "BobLazar", "Tim_Gallaudet", "TheWarZone"}

def load_payload(path):
    raw = open(path, encoding="utf-8").read()
    if path.endswith(".txt"):
        start = raw.find("{")
        for marker in ["\nmax_results", "\nX reads left", "\n</cursor"]:
            i = raw.find(marker, start)
            if i != -1:
                raw = raw[:i]
                break
        end = raw.rfind("}")
        raw = raw[start:end+1]
    return json.loads(raw, strict=False)

def main():
    con = sqlite3.connect(DB)
    now = datetime.now(timezone.utc).isoformat(timespec="seconds")
    inserted = skipped = rejected = 0
    files = sorted(glob.glob(os.path.join(RAW, "*.json")))
    for path in files:
        if os.path.basename(path) in {"ACCOUNT_POLICY.md"}:
            continue
        try:
            payload = load_payload(path)
        except Exception as e:
            print(f"skip unreadable {path}: {e}")
            continue
        if "users-lookup" in os.path.basename(path):
            continue
        if not isinstance(payload, dict) or not payload.get("data"):
            continue
        # user-lookup payloads have profile fields (username, public_metrics) but no post text
        sample = payload["data"][0] if payload["data"] else {}
        if isinstance(sample, dict) and "username" in sample and "text" not in sample:
            continue
        users = {u["id"]: u for u in (payload.get("includes") or {}).get("users") or []}
        query = payload.get("_capture_query") or os.path.basename(path)
        for t in payload["data"]:
            if not isinstance(t, dict) or not t.get("id") or not (t.get("text") or "").strip():
                continue
            author = users.get(t.get("author_id") or "", {})
            username = author.get("username") or t.get("username") or ""
            if username in REJECT or username not in AUTHOR_TYPE:
                rejected += 1
                continue
            if str(t.get("id")) in OFFTOPIC_POST_IDS:
                rejected += 1
                continue
            atype, aff = AUTHOR_TYPE[username]
            refs = t.get("referenced_tweets") or t.get("referenced_posts") or []
            ref_ids = ",".join(str(r.get("id")) for r in refs if isinstance(r, dict) and r.get("id"))
            metrics = t.get("public_metrics")
            has_media = 1 if (t.get("attachments") or {}).get("media_keys") else 0
            post_url = t.get("url") or f"https://x.com/{username}/status/{t['id']}"
            archive_url = f"https://web.archive.org/web/{post_url}"
            row = (
                str(t["id"]), post_url, username, t.get("author_id"),
                author.get("name"), atype, aff, t.get("created_at"), t.get("text"),
                t.get("lang"), t.get("conversation_id"), ref_ids or None,
                json.dumps(metrics, ensure_ascii=False) if metrics else None,
                has_media, archive_url, os.path.relpath(path, ROOT), now, query,
                "archive_url is a Wayback lookup template; a capture was not requested in phase 1." if atype else None,
            )
            cur = con.execute(
                """INSERT OR IGNORE INTO x_sources (
                    post_id, post_url, author_username, author_id, author_name,
                    author_type, author_affiliation, created_at, text, lang,
                    conversation_id, referenced_post_ids, public_metrics_json,
                    has_media, archive_url, archive_path, captured_at, capture_query, notes
                ) VALUES (?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?)""", row)
            if cur.rowcount:
                inserted += 1
            else:
                skipped += 1
    con.commit()
    n = con.execute("SELECT COUNT(*) FROM x_sources").fetchone()[0]
    print(f"inserted {inserted}, skipped existing {skipped}, rejected {rejected}, table now {n}")
    for r in con.execute("SELECT author_username, author_type, COUNT(*) FROM x_sources GROUP BY 1,2 ORDER BY 3 DESC"):
        print(" ", r)
    con.close()

if __name__ == "__main__":
    main()
