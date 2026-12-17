#!/usr/bin/env python3
"""Normalize Hermes people-profile JSONs and cleared portraits into site assets."""

import csv
import glob
import json
import os
import re
import shutil

SRC_DIR = "/home/jake/Documents/uap/the-disclosure-problem/docs/people-profiles"
SITE_DIR = "/home/jake/Documents/uap/uap-records-db/site"
OUT_JSON = os.path.join(SITE_DIR, "src", "lib", "peopleProfiles.generated.json")
OUT_PORTRAITS = os.path.join(SITE_DIR, "public", "portraits")


PROMO_SUBS = [
    (re.compile(r"\bthe\s+#1\s+New York Times\s+bestseller\s+", re.IGNORECASE), ""),
    (re.compile(r"\b#1\s+New York Times\s+bestseller\b", re.IGNORECASE), ""),
    (re.compile(r";\s*Wikipedia calls it a\s*[^;]*bestseller\b", re.IGNORECASE), ""),
    (re.compile(r";\s*listed as a New York Times bestseller[^;]*", re.IGNORECASE), ""),
    (re.compile(r"\ba\s+central\s+UAP\s+disclosure\s+figure\b", re.IGNORECASE), "a UAP media figure"),
    (re.compile(r"\ba\s+central\s+UAP\s+disclosure\s+advocate\b", re.IGNORECASE), "a UAP disclosure advocate"),
    (re.compile(r"\bprominent\s+(advocate|UAP|House\s+UAP)\b", re.IGNORECASE), r"\1"),
]


def clean_text(val):
    if val is None:
        return None
    s = str(val).strip()
    if not s:
        return None
    # Replace em-dashes and en-dashes used as separators with plain punctuation.
    s = re.sub(r"\s*\u2014\s*", " - ", s)
    s = re.sub(r"\s*\u2013\s*", "-", s)
    for pat, repl in PROMO_SUBS:
        s = pat.sub(repl, s)
    s = re.sub(r"\s{2,}", " ", s).strip()
    return s


def fmt_span(start, end):
    s = clean_text(start)
    e = clean_text(end)
    if s and e:
        return f"{s} to {e}"
    if s:
        return s
    if e:
        return f"to {e}"
    return ""


def normalize_education(items):
    out = []
    for it in items or []:
        if not isinstance(it, dict):
            continue
        inst = clean_text(it.get("institution"))
        cred = clean_text(it.get("credential"))
        field = clean_text(it.get("field"))
        parts = [p for p in [cred, field, inst] if p]
        if not parts:
            continue
        label = ", ".join(parts)
        span = fmt_span(it.get("start"), it.get("end"))
        if span and span not in label:
            label = f"{label} ({span})"
        out.append({
            "label": label,
            "confidence": clean_text(it.get("confidence")),
        })
    return out


def normalize_career(career, timeline):
    out = []
    for it in career or []:
        if not isinstance(it, dict):
            continue
        org = clean_text(it.get("org"))
        role = clean_text(it.get("role"))
        date = fmt_span(it.get("start"), it.get("end"))
        text = ", ".join([p for p in [role, org] if p])
        if not text:
            continue
        out.append({
            "date": date,
            "text": text,
            "notes": clean_text(it.get("notes")),
        })
    if out:
        return out
    for it in timeline or []:
        if not isinstance(it, dict):
            continue
        text = clean_text(it.get("item") or it.get("event"))
        if not text:
            continue
        out.append({
            "date": clean_text(it.get("date")) or "",
            "text": text,
            "notes": None,
        })
    return out


def normalize_works(items):
    out = []
    for it in items or []:
        if isinstance(it, str):
            t = clean_text(it)
            if t:
                out.append({"year": "", "title": t, "kind": None})
            continue
        if not isinstance(it, dict):
            continue
        title = clean_text(it.get("title"))
        if not title:
            continue
        out.append({
            "year": clean_text(it.get("year")) or "",
            "title": title,
            "kind": clean_text(it.get("type")),
        })
    return out


# Keep the archive strictly non-partisan: exclude political/election/culture-war
# controversies while retaining UAP-relevant disputes and credibility/grift records.
PARTISAN_EXCLUDE_RE = re.compile(
    r"\b("
    r"stolen|2020 presidential election|charlie kirk|bernice king|naranja|jfk|oswald|"
    r"electoral votes|capitol attack|covenant school|gun violence|loudermill|"
    r"george soros|thomas crooks|mkultra|tucker carlson|musgrave|burner social|"
    r"gubernatorial primary|marilyn thomas|covid market crash|shell company|"
    r"biden-family|impeachment|palantir|tiktok|primary to challenger|"
    r"secretary of everything|northern beef|eb-5|mamdani|global jihad|"
    r"long beach post|elon musk|snowden|nsa collects|ssci staff memo|rockefeller|"
    r"climate feedback|michael mann|twitter files|genspect|transgender|"
    r"registry of election finance|bowman|bryant|charleston county|fbi inquiry|"
    r"resigned from the house mid-term|harber v\."
    r")\b",
    re.IGNORECASE,
)


def is_in_scope(text):
    if not text:
        return False
    return not bool(PARTISAN_EXCLUDE_RE.search(text))


def normalize_controversies(items):
    out = []
    for it in items or []:
        if isinstance(it, str):
            t = clean_text(it)
            if t and is_in_scope(t):
                out.append({"title": None, "detail": t, "source": None})
            continue
        if not isinstance(it, dict):
            continue
        title = clean_text(it.get("issue") or it.get("title"))
        detail = clean_text(it.get("detail") or it.get("summary") or it.get("description"))
        if not detail and not title:
            continue
        combined = f"{title or ''} {detail or ''}"
        if not is_in_scope(combined):
            continue
        out.append({
            "title": title,
            "detail": detail or title,
            "source": clean_text(it.get("source")),
        })
    return out


def normalize_legal(items):
    out = []
    for it in items or []:
        if isinstance(it, str):
            t = clean_text(it)
            if t and is_in_scope(t):
                out.append({"case": "Public legal record", "detail": t, "source": None})
            continue
        if not isinstance(it, dict):
            continue
        case = clean_text(it.get("case") or it.get("title") or it.get("matter"))
        parts = [
            clean_text(it.get("court")),
            f"filed {clean_text(it.get('filed'))}" if clean_text(it.get("filed")) else None,
            clean_text(it.get("type")),
            clean_text(it.get("outcome")),
            clean_text(it.get("notes")),
        ]
        detail = ". ".join([p.rstrip(".") for p in parts if p])
        if detail and not detail.endswith("."):
            detail += "."
        if not case and not detail:
            continue
        combined = f"{case or ''} {detail or ''}"
        if not is_in_scope(combined):
            continue
        out.append({
            "case": case or "Public legal record",
            "detail": detail,
            "source": clean_text(it.get("source")),
        })
    return out


def normalize_sources(items):
    out = []
    seen = set()
    for it in items or []:
        if not isinstance(it, dict):
            continue
        title = clean_text(it.get("title"))
        url = clean_text(it.get("url"))
        if not title or not url or url in seen:
            continue
        seen.add(url)
        out.append({
            "title": title,
            "url": url,
            "kind": clean_text(it.get("kind")),
            "tier": it.get("tier") if isinstance(it.get("tier"), int) else None,
        })
    return out


def normalize_monetization(m):
    if not isinstance(m, dict):
        return None
    filings = []
    for f in m.get("public_filings") or []:
        if not isinstance(f, dict):
            continue
        filings.append({
            "filing": clean_text(f.get("filing")) or "",
            "entity": clean_text(f.get("entity")) or "",
            "period": clean_text(f.get("period")) or "",
            "amount": clean_text(f.get("amount")) or "undisclosed",
            "detail": clean_text(f.get("detail")) or "",
            "source": clean_text(f.get("source")),
        })
    channels = []
    for c in m.get("revenue_channels") or []:
        if not isinstance(c, dict):
            continue
        channels.append({
            "category": clean_text(c.get("category")) or "other",
            "item": clean_text(c.get("item")) or "",
            "period": clean_text(c.get("period")) or "",
            "detail": clean_text(c.get("detail")) or "",
            "source": clean_text(c.get("source")),
        })
    return {
        "status": clean_text(m.get("status")) or "none_found",
        "summary": clean_text(m.get("summary")),
        "publicFilings": filings,
        "revenueChannels": channels,
        "notes": clean_text(m.get("notes")),
    }


def build_portrait_sprite(portraits):
    """Build a single 8xN grayscale 72x72 sprite sheet so /people makes 1 image request."""
    from PIL import Image

    cols = 8
    tile = 72
    pids = sorted(portraits.keys())
    rows = (len(pids) + cols - 1) // cols
    sheet = Image.new("L", (cols * tile, rows * tile), 10)
    for idx, pid in enumerate(pids):
        src = os.path.join(OUT_PORTRAITS, f"{pid}.jpg")
        im = Image.open(src).convert("L").resize((tile, tile), Image.LANCZOS)
        x = (idx % cols) * tile
        y = (idx // cols) * tile
        sheet.paste(im, (x, y))
        portraits[pid]["spriteIndex"] = idx
    sprite_path = os.path.join(OUT_PORTRAITS, "sprite.jpg")
    sheet.save(sprite_path, format="JPEG", quality=82, optimize=True)
    print(f"Built {sprite_path} ({cols}x{rows} tiles, {os.path.getsize(sprite_path)} bytes)")


def load_portraits():
    os.makedirs(OUT_PORTRAITS, exist_ok=True)
    for existing in glob.glob(os.path.join(OUT_PORTRAITS, "*.jpg")):
        os.remove(existing)

    manifest_path = os.path.join(SRC_DIR, "people_portraits_manifest_2026-12-16.csv")
    portraits = {}
    with open(manifest_path, newline="", encoding="utf-8") as f:
        for row in csv.DictReader(f):
            if row.get("status") != "ok":
                continue
            lic = (row.get("license") or "").strip()
            pid = row["person_id"].strip()
            src_img = os.path.join(SRC_DIR, "portraits", f"{pid}.jpg")
            if not os.path.exists(src_img):
                continue
            dst_img = os.path.join(OUT_PORTRAITS, f"{pid}.jpg")
            shutil.copy2(src_img, dst_img)
            raw_attr = (row.get("attribution_or_note") or "").strip().splitlines()[0]
            credit = clean_text(raw_attr.split("|")[0].strip()) if raw_attr else None
            portraits[pid] = {
                "src": f"/portraits/{pid}.jpg",
                "license": clean_text(lic) if lic else None,
                "credit": credit,
                "sourceUrl": clean_text(row.get("source_page")),
            }
    if portraits:
        build_portrait_sprite(portraits)
    return portraits


def main():
    portraits = load_portraits()
    profiles = {}
    files = sorted(glob.glob(os.path.join(SRC_DIR, "profiles", "*.json")))

    for path in files:
        with open(path, encoding="utf-8") as f:
            d = json.load(f)
        pid = d["person_id"]
        contacts = d.get("public_contacts") or {}
        website = None
        x_handle = None
        if isinstance(contacts, dict):
            website = clean_text(contacts.get("website"))
            if not website and isinstance(contacts.get("websites"), list) and contacts["websites"]:
                website = clean_text(contacts["websites"][0])
            if website and not re.match(r"^https?://", website):
                website = f"https://{website}"
            x_handle = clean_text(contacts.get("x"))
            if x_handle:
                x_handle = x_handle.lstrip("@")
        born = clean_text(d.get("born"))
        birthplace = clean_text(d.get("birthplace"))
        born_display = ", ".join([p for p in [born, birthplace] if p]) or None
        sources = normalize_sources(d.get("sources"))
        affs = [clean_text(a) for a in (d.get("affiliations") or []) if clean_text(a)]
        career = normalize_career(d.get("career"), d.get("timeline"))
        primary_aff = affs[0] if affs else (career[0]["text"] if career else "")

        profiles[pid] = {
            "personId": pid,
            "name": clean_text(d.get("name")) or pid,
            "affiliation": primary_aff,
            "roles": "foia researcher, archivist, author" if pid == "john-greenewald" else None,
            "xHandle": x_handle,
            "primarySourceUrl": sources[0]["url"] if sources else None,
            "summary": clean_text(d.get("summary")),
            "lastResearched": clean_text(d.get("last_researched")),
            "born": born_display,
            "website": website,
            "portrait": portraits.get(pid),
            "education": normalize_education(d.get("education")),
            "career": career,
            "affiliations": affs,
            "keyWorks": normalize_works(d.get("key_works")),
            "controversies": normalize_controversies(d.get("controversies")),
            "legal": normalize_legal(d.get("legal")),
            "monetization": normalize_monetization(d.get("monetization")),
            "sources": sources,
            "openQuestions": [clean_text(q) for q in (d.get("open_questions") or []) if clean_text(q)],
            "nameCollisions": [clean_text(c) for c in (d.get("name_collisions") or []) if clean_text(c)],
        }

    with open(OUT_JSON, "w", encoding="utf-8") as f:
        json.dump(profiles, f, ensure_ascii=False, separators=(",", ":"))

    print(f"Wrote {len(profiles)} profiles to {OUT_JSON} ({os.path.getsize(OUT_JSON)} bytes)")
    print(f"Copied {len(portraits)} cleared free portraits to {OUT_PORTRAITS}")


if __name__ == "__main__":
    main()
