"""UK Parliament (Hansard) debates, questions and written answers on UFOs and UAP, as text files for the site.

Usage: python3 -I scripts/uk_hansard.py <hansard_dir> <out_dir>

Writes site/data/site/uk_hansard_media.json and replaces the "uk-hansard" entries in ocr_text.jsonl.

<hansard_dir> holds search_hits.json (Hansard API contribution and written-answer searches for the UFO terms),
sections/<ExtId>.json (each matching debate section from the Hansard API) and written_questions.json (the
written questions API, 2014 on). Sections titled as UFO business are kept whole. CURATED lists the few others
that are real UFO business under another title; they keep the contributions that mention UFOs with one before
and one after, "[…]" marking what is left out. Everything else the search found is a figure of speech or a pub
name and is left out. Contains Parliamentary information licensed under the Open Parliament Licence v3.0.
"""
import hashlib, html, json, re, sys
from pathlib import Path

SITE = Path(__file__).resolve().parent.parent / "site"
MANIFEST = SITE / "data" / "site" / "uk_hansard_media.json"
TEXT = SITE / "data" / "site" / "ocr_text.jsonl"

TERM = re.compile(r"unidentified (flying|aerial|anomalous)|\bUFOs?\b|flying saucers?|unexplained aerial|\bUAPs?\b", re.I)

CURATED = {
    "1953-11-24 Meteorological Balloons (Radar Reports)", "1957-03-20 Airborne Object, Wardle",
    "1966-05-27 Outer Space (Man-Made Objects)", "1967-11-09 Phantom Aircraft", "1968-11-28 Flying Objects, Eastern England",
    "1994-02-07 European Parliament Expenditure", "1996-07-24 Unidentified Craft", "1998-03-30 Low Flying Training",
    "2001-10-16 Rendlesham Forest Incident", "2001-10-24 Radar Data: Retention", "2006-04-18 Mr. Nick Pope",
    "2006-04-26 Mr. Nick Pope", "2021-05-27 Business of the House",
}
LICENCE = "Contains Parliamentary information licensed under the Open Parliament Licence v3.0."


def plain(value):
    t = re.sub(r"(?i)<br\s*/?>|</p>\s*<p[^>]*>", "\n", value or "")
    t = html.unescape(re.sub(r"<[^>]+>", "", t))
    return re.sub(r"[ \t]+", " ", re.sub(r"\n\s*\n+", "\n", t)).strip()


def slugify(s):
    return re.sub(r"[^a-z0-9]+", "-", s.lower()).strip("-")


def section_text(d, whole):
    items = [i for i in d["Items"] if i["ItemType"] == "Contribution" and plain(i["Value"])]
    lines = [(f"{i['AttributedTo']}: " if i.get("AttributedTo") else "") + plain(i["Value"]) for i in items]
    if whole:
        keep = range(len(lines))
    else:
        hits = [n for n, l in enumerate(lines) if TERM.search(l)]
        keep = sorted({j for n in hits for j in range(max(0, n - 1), min(len(lines), n + 2))})
    parts, last = [], None
    for j in keep:
        if (last is None and j > 0) or (last is not None and j != last + 1):
            parts.append("[…]")
        parts.append(lines[j])
        last = j
    if keep and keep[-1] < len(lines) - 1:
        parts.append("[…]")
    speakers = []
    for j in keep:
        who = items[j].get("AttributedTo")
        if who and who not in speakers:
            speakers.append(who)
    return "\n\n".join(parts), speakers


def main(src, out_dir):
    src, out_dir = Path(src), Path(out_dir)
    out_dir.mkdir(parents=True, exist_ok=True)
    hits = json.loads((src / "search_hits.json").read_text())
    items = []
    for ext, h in hits.items():
        d = json.loads((src / "sections" / f"{ext}.json").read_text())
        o = d["Overview"]
        title, date, house = o["Title"].strip(), o["Date"][:10], o["House"]
        whole = bool(TERM.search(title))
        if not whole and f"{date} {title}" not in CURATED:
            continue
        body, speakers = section_text(d, whole)
        if not body:
            continue
        written = o.get("Location") == "Written Answers" or h["kind"] == "Written"
        # Hansard serves written answers under /debates/ too; a /writtenanswers/ path is a 404.
        url = f"https://hansard.parliament.uk/{house}/{date}/debates/{ext}/{re.sub(r'[^A-Za-z0-9]', '', title.title())}"
        head = f"UK Parliament, House of {house}, {'written answers' if written else 'debate'}: {title}, {date}\nHansard: {url}\n{LICENCE}\n"
        data = (head + "\n" + body + "\n").encode("utf-8")
        name = f"hansard-{date}-{house[0].lower()}-{slugify(title)[:50]}-{ext[:6].lower()}.txt"
        (out_dir / name).write_bytes(data)
        items.append({"kind": "written answer" if written else "debate", "house": house, "date": date, "title": title,
                      "excerpt": not whole, "speakers": speakers, "slug": name[:-4], "file": name,
                      "path": f"uk-hansard/{name}", "bytes": len(data), "sha256": hashlib.sha256(data).hexdigest(),
                      "url": url, "ext_id": ext, "volume": o.get("VolumeNo")})
    for q in json.loads((src / "written_questions.json").read_text()).values():
        date, uin = q["dateTabled"][:10], q["uin"]
        asker = (q.get("askingMember") or {}).get("name")
        answerer = (q.get("answeringMember") or {}).get("name")
        url = f"https://questions-statements.parliament.uk/written-questions/detail/{date}/{uin}"
        body = (f"Asked by {asker or 'a member'}, {q['house']}, tabled {date} ({uin}):\n{plain(q['questionText'])}\n\n"
                + (f"Answered by {answerer or 'the minister'} for the {q['answeringBodyName']}, {q['dateAnswered'][:10]}:\n"
                   f"{plain(q['answerText'])}\n" if q.get("answerText") else "Not yet answered.\n"))
        head = f"UK Parliament, House of {q['house']}, written question {uin}: {q['heading']}, {date}\n{url}\n{LICENCE}\n"
        data = (head + "\n" + body).encode("utf-8")
        name = f"ukwq-{date}-{slugify(uin)}.txt"
        (out_dir / name).write_bytes(data)
        items.append({"kind": "written question", "house": q["house"], "date": date, "title": q["heading"],
                      "excerpt": False, "speakers": [s for s in (asker, answerer) if s], "slug": name[:-4], "file": name,
                      "path": f"uk-hansard/{name}", "bytes": len(data), "sha256": hashlib.sha256(data).hexdigest(),
                      "url": url, "uin": uin, "answered": q.get("dateAnswered", "")[:10] or None,
                      "answering_body": q["answeringBodyName"]})
    items.sort(key=lambda i: (i["date"], i["slug"]))
    MANIFEST.write_text(json.dumps(items, indent=1, ensure_ascii=False) + "\n")
    kept = [l for l in TEXT.read_text().splitlines() if json.loads(l)["source"] != "uk-hansard"]
    texts = [json.dumps({"source": "uk-hansard", "name": i["file"], "sha256": i["sha256"], "pages": 1,
                         "text": (out_dir / i["file"]).read_text(), "engine": "hansard text from parliament.uk"},
                        ensure_ascii=False) for i in items]
    TEXT.write_text("\n".join(kept + texts) + "\n")
    print(f"{len(items)} items, {sum(i['bytes'] for i in items)} bytes, {sum(i['excerpt'] for i in items)} excerpts")


if __name__ == "__main__":
    main(*sys.argv[1:3])
