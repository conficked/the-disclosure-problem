#!/usr/bin/env python3
"""Normalize X posts captured from the public syndication endpoint into x_sources.

The phase-1 loader (ingest_x.py) reads api.twitter.com v2 payloads. This one
reads per-post JSON from cdn.syndication.twimg.com, which needs no credentials,
so posts can be added when no X API key is available.

Payloads live in data/raw/x/syndication/<post_id>.json and are written by
scripts/fetch_x_syndication.py.
"""
import glob, json, os, re, sqlite3
from datetime import datetime, timezone

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
DB = os.path.join(ROOT, "data", "uap.db")
RAW = os.path.join(ROOT, "data", "raw", "x", "syndication")

# Same allowlist as ingest_x.py; see data/raw/x/ACCOUNT_POLICY.md.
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
    "LueElizondo": ("principal", "former DoD official / AATIP claimant"),
    "JeremyCorbell": ("principal", "filmmaker / journalist"),
    "uncertainvector": ("principal", "Ryan Graves, former Navy pilot"),
    "jaystratton": ("principal", "former UAPTF director"),
    "ChrisKMellon": ("principal", "former DASD Intelligence"),
}

UAP_RE = re.compile(
    r"\b(UAP|UAPs|UFO|UFOs|AARO|AATIP|unidentified anomal|anomalous phenomen|"
    r"non-?human|NHI|Grusch|disclosure|sighting|sightings|whistleblower|"
    r"craft|orb|orbs|tic[- ]?tac|drone|drones|interstellar|extraterrestrial)\b",
    re.I,
)
# Posts that matched a keyword but are about something else.
OFFTOPIC = {"drone strike", "drone attack", "drone strike", "drone war"}


def norm_id(d):
    return str(d.get("id_str") or d.get("id") or "")


def main():
    con = sqlite3.connect(DB)
    now = datetime.now(timezone.utc).isoformat(timespec="seconds")
    seen = {r[0] for r in con.execute("SELECT post_id FROM x_sources")}
    inserted = skipped = rejected = 0
    per_author = {}
    for path in sorted(glob.glob(os.path.join(RAW, "*.json"))):
        try:
            d = json.load(open(path, encoding="utf-8"))
        except Exception:
            continue
        pid = norm_id(d)
        if not pid:
            continue
        user = d.get("user") or {}
        username = user.get("screen_name") or ""
        text = (d.get("text") or "").strip()
        if username not in AUTHOR_TYPE or not text:
            rejected += 1
            continue
        if not UAP_RE.search(text) or any(t in text.lower() for t in OFFTOPIC):
            rejected += 1
            continue
        if pid in seen:
            skipped += 1
            continue
        atype, aff = AUTHOR_TYPE[username]
        post_url = f"https://x.com/{username}/status/{pid}"
        con.execute(
            """INSERT OR IGNORE INTO x_sources (
                post_id, post_url, author_username, author_id, author_name,
                author_type, author_affiliation, created_at, text, lang,
                conversation_id, referenced_post_ids, public_metrics_json,
                has_media, archive_url, archive_path, captured_at, capture_query, notes
            ) VALUES (?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?)""",
            (
                pid, post_url, username, user.get("id_str"), user.get("name"),
                atype, aff, d.get("created_at"), text, d.get("lang"),
                d.get("conversation_id_str"), None, None,
                1 if d.get("mediaDetails") else 0,
                f"https://web.archive.org/web/{post_url}",
                os.path.relpath(path, ROOT), now,
                "syndication capture (cdn.syndication.twimg.com/tweet-result); post id discovered via web search of the author's timeline",
                "Captured without X API credentials. archive_url is a Wayback lookup template; create the snapshot before citing.",
            ),
        )
        if con.total_changes:
            inserted += 1
            per_author[username] = per_author.get(username, 0) + 1
    con.commit()
    n = con.execute("SELECT COUNT(*) FROM x_sources").fetchone()[0]
    print(f"inserted {inserted}, skipped existing {skipped}, rejected off-topic {rejected}, table now {n}")
    for k in sorted(per_author):
        print(f"  {k}: +{per_author[k]}")
    con.close()


if __name__ == "__main__":
    main()
