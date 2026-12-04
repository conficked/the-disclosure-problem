#!/usr/bin/env python3
"""European Parliament questions, Bundestag papers and Oireachtas written answers on UFOs/UAP, for the site.

Hermes saved them in round 6 (uap-media-staging/hermes-drop/<source>/, manifest with URL, size, SHA-256 and the
reuse wording). Every file is checked against its manifest. European Parliament and Bundestag PDFs are kept byte for
byte; each EP question carries its answer as a second file. The Oireachtas publishes no PDF for these, so its
Akoma Ntoso XML is turned into plain text (the matching section only), as for UK and Canadian Hansard.
Writes site/data/site/parliaments_media.json and replaces these collections' entries in ocr_text.jsonl.
usage: parliaments.py [--upload]
"""
import hashlib, json, os, re, subprocess, sys
import xml.etree.ElementTree as ET
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
SITE = ROOT / "site"
DROP = ROOT.parent / "uap-media-staging" / "hermes-drop"
OUT = ROOT.parent / "uap-media-staging" / "parliaments"
MANIFEST = SITE / "data" / "site" / "parliaments_media.json"
TEXT = SITE / "data" / "site" / "ocr_text.jsonl"
UA = "UAP-records-archive/1.0 (research compilation)"
TERM = re.compile(r"unidentified (flying|aerial|anomalous)|\bUFOs?\b|\bUAPs?\b|flying saucer|unbekannte[nr]? Flugobjekt|"
                  r"unidentifizierte[nr]? (Flugobjekt|Luftraum)|A/33/426|unexplained atmospheric", re.I)

# Read in full: E-003311/2025 is about a Russian drone that fell in Poland, and Drucksache 13/7218 mentions
# "Nazi-UFO-Videos" only in a question about a far-right activist. Neither is UFO/UAP business.
SKIP = {"E-10-2025-003311_EN.pdf", "E-10-2025-003311-ASW_EN.pdf", "1307218.pdf"}

EP_LICENCE = ("European Parliament: reuse authorised provided the entire item is reproduced and the source is "
              "acknowledged (europarl.europa.eu legal notice).")
BT_LICENCE = ("Bundestag Drucksachen and Plenarprotokolle are official works without copyright (§ 5 UrhG); they may not "
              "be altered and the source must be cited.")
OIR_LICENCE = "Contains Oireachtas information licensed under the Oireachtas (Open Data) PSI Licence (CC BY 4.0)."

# Bundestag papers: English title and what the UFO passage is. Long papers cover many subjects; the page is found below.
BUNDESTAG = {
    "0502091.pdf": ("Bundestag question time, 6 September 1967: question 49 on unidentified flying objects",
                    "The list of oral questions for the 119th sitting of the 5th Bundestag. Question 49 asks which facts "
                    "about unidentified flying objects the Federal Government knows of."),
    "05120.pdf": ("Bundestag plenary record, 7 September 1967: the Government's answer on unidentified flying objects",
                  "The plenary record of the 120th sitting of the 5th Bundestag. Its annex carries State Secretary "
                  "Wittrock's written answer to question 49 (Drucksache V/2091): if facts about the objects were known, "
                  "they would not be unknown."),
    "1303474.pdf": ("Bundestag written questions, week of 8 January 1996: unidentified aircraft below radar cover",
                    "Written questions with the Federal Government's answers. Questions 53 to 55 (Thomas Krüger, SPD) ask "
                    "about reported flights at the closed former Soviet airfield at Sperenberg, radar cover on the eastern "
                    "border, and whether unidentified flying objects could cross uncontrolled airspace below 2,500 feet."),
    "1612178.pdf": ("Bundestag answer, 4 March 2009: unusual structures in weather radar images",
                    "The Federal Government's answer to a minor interpellation on unusual radar echoes of 19 July 2005, "
                    "which a meteorological society bulletin had called \"unidentified flying objects in the radar image\"."),
    "1808700.pdf": ("Bundestag freedom-of-information report 2014–2015: refused access to a paper on UN resolution A/33/426",
                    "The Federal Commissioner for Freedom of Information's activity report for 2014 and 2015. It records that "
                    "the Bundestag refused access to its research service's paper on the search for extraterrestrial life "
                    "and the implementation of UN resolution A/33/426 on the observation of unidentified flying objects."),
    "2108323.pdf": ("Bundestag minor interpellation, October 2026: unidentified aerial phenomena in air and space security",
                    "Kleine Anfrage of the AfD parliamentary group on unidentified aerial phenomena as a matter of air and "
                    "space security, and on federal reporting and coordination structures."),
    "2108662.pdf": ("Federal Government's answer, October 2026, to the minor interpellation on unidentified aerial phenomena",
                    "The Federal Government's answer to minor interpellation 21/8323. It states, among other things, that "
                    "there are no federal definitions of \"UAP\" or \"UFO\"."),
}

# Oireachtas: what each written-answer section is.
OIREACHTAS = {
    "main.xml": ("dbsect_77", "Dáil written answer, 10 March 1981: every UFO report made to the Department of Transport since 1962",
                 "A table of reported sightings from 1962 to 1976, with the area and the follow-up action taken."),
    "dbsect_85.xml": ("dbsect_85", "Dáil written answers, 1 June 2022: UAP and the Defence Forces",
                      "The Minister for Defence on UAP recorded by the Defence Forces since the Second World War, contact "
                      "with other governments, and the May 2022 U.S. House subcommittee hearing."),
    "dbsect_468.xml": ("dbsect_468", "Dáil written answers, 13 January 2026: unidentified aerial observations and airspace oversight",
                       "The Minister for Transport on non-cooperative and unidentified aerial observations, gaps in airspace "
                       "oversight, and reporting procedures for flight crews."),
    "dbsect_278.xml": ("dbsect_278", "Dáil written answer, 12 February 2026: reporting of unidentified aerial phenomena",
                       "The Minister for Transport on the escalation pathway for non-cooperative aerial observations, stating "
                       "that UAP are not, in general, subject to mandatory reporting."),
    "dbsect_241.xml": ("dbsect_241", "Dáil written answer, 19 February 2026: what UAP and UFO mean in Irish aviation reporting",
                       "The Minister for Transport on how unidentified aerial phenomena and unidentified flying objects are "
                       "defined and classified under Regulation (EU) No 376/2014."),
}


def manifest(src):
    d = DROP / src
    out = []
    for e in json.loads((d / "manifest.json").read_text()):
        if not e["saved_as"] or e["saved_as"] in SKIP:
            continue
        data = (d / e["saved_as"]).read_bytes()
        if hashlib.sha256(data).hexdigest() != e["sha256"] or len(data) != int(e["bytes"]):
            raise SystemExit(f"{d / e['saved_as']} does not match the manifest")
        out.append({**e, "local": os.path.relpath(d / e["saved_as"], ROOT), "data": data})
    return out


def pdf_pages(path):
    out = subprocess.run(["pdftotext", "-q", "-layout", path, "-"], capture_output=True, text=True).stdout
    return out.split("\f")[:-1] if out.endswith("\f") else out.split("\f")


def file_entry(e, name, collection, role="primary"):
    return {"file": name, "path": f"{collection}/{name}", "bytes": len(e["data"]),
            "sha256": hashlib.sha256(e["data"]).hexdigest(), "official_url": e["file_url"], "role": role,
            "local": e["local"], "original_name": e["saved_as"], "mime": "application/pdf", "kind": "pdf"}


def ep_items():
    entries = manifest("eu-parliament")
    by_q = {}
    for e in entries:
        by_q.setdefault(e["item_id"], []).append(e)
    items, texts = [], []
    for qid, group in by_q.items():
        q = next(e for e in group if "-ASW" not in e["saved_as"])
        a = next((e for e in group if "-ASW" in e["saved_as"]), None)
        qtext = "\f".join(pdf_pages(str(ROOT / q["local"])))
        title = re.sub(r"^.*?\|\s*(.+?)\s*\|.*$", r"\1", q["page_title"]).strip()
        member = re.sub(r"^by ", "", q["speakers"][0]) if q["speakers"] else None
        to = re.search(r"to the (Commission|Council|Vice-President[^\n]*)", qtext)
        kind = "priority question" if qid.startswith("P-") else "written question"
        stem = re.sub(r"_EN\.pdf$", "", q["saved_as"])
        slug = "ep-" + stem.lower()
        files = [file_entry(q, f"{slug}.pdf", "eu-parliament")]
        desc = (f"European Parliament {kind} {qid}" + (f" by {member}" if member else "")
                + (f" to the {to[1].strip()}" if to else "") + f", tabled {q['date_on_page']}.")
        if a:
            atext = "\f".join(pdf_pages(str(ROOT / a["local"])))
            who = re.search(r"Answer given by (.+?)\s+on behalf of the (European Commission|Council)", re.sub(r"\s+", " ", atext))
            when = re.search(r"\((\d{1,2})\.(\d{1,2})\.(\d{4})\)", atext)
            desc += (" With the " + (f"answer given by {who[1]} on behalf of the {who[2]}" if who else "answer")
                     + (f" ({when[3]}-{int(when[2]):02d}-{int(when[1]):02d})" if when else "") + ", as a second file.")
            files.append(file_entry(a, f"{slug}-answer.pdf", "eu-parliament", "variant"))
            texts.append(("eu-parliament", f"{slug}-answer.pdf", files[-1]["sha256"], atext))
        elif q["date_on_page"].startswith("1997"):
            desc += " The answer was published in the Official Journal (OJ C 373, 9 December 1997); the Parliament serves no separate answer file."
        desc += " " + EP_LICENCE
        texts.append(("eu-parliament", f"{slug}.pdf", files[0]["sha256"], qtext))
        items.append({"collection": "eu-parliament", "key": qid, "slug": slug, "date": q["date_on_page"],
                      "title": f"European Parliament on UFOs and UAP: {title} ({qid})", "description": desc,
                      "agency": "European Parliament", "page_url": q["page_url"], "language": "en", "files": files})
    return items, texts


def bt_items():
    items, texts = [], []
    for e in manifest("germany-bundestag"):
        title, what = BUNDESTAG[e["saved_as"]]
        pages = pdf_pages(str(ROOT / e["local"]))
        hits = [n + 1 for n, p in enumerate(pages) if TERM.search(re.sub(r"-\s*\n\s*", "", p))]
        num = e["item_id"].split(" ", 1)[1]
        where = (f" The UFO passage is on page {hits[0]} of {len(pages)}." if len(hits) == 1 and len(pages) > 4
                 else f" The UFO passages are on pages {', '.join(map(str, hits))} of {len(pages)}." if hits and len(pages) > 4 else "")
        slug = "bundestag-" + re.sub(r"[^a-z0-9]+", "-", e["item_id"].lower()).strip("-")
        f = file_entry(e, f"{slug}.pdf", "germany-bundestag")
        desc = (f"{what} {e['item_id']} (German title: {e['page_title']}), {e['date_on_page']}, in German.{where} {BT_LICENCE}")
        texts.append(("germany-bundestag", f["file"], f["sha256"], "\f".join(pages)))
        items.append({"collection": "germany-bundestag", "key": num, "slug": slug, "date": e["date_on_page"],
                      "title": f"{title} ({e['item_id']})", "description": desc, "agency": "Deutscher Bundestag",
                      "page_url": e["page_url"], "language": "de", "files": [f]})
    return items, texts


def akn_text(root, eid, ns):
    people = {p.get("eId"): p.get("showAs") for p in root.iter(f"{ns}TLCPerson")}
    roles = {p.get("eId"): p.get("showAs") for p in root.iter(f"{ns}TLCRole")}
    sect = next(s for s in root.iter(f"{ns}debateSection") if s.get("eId") == eid)

    def flat(el):
        return re.sub(r"\s+", " ", "".join(el.itertext())).strip()

    lines, speakers = [], []
    for el in sect:
        tag = el.tag.replace(ns, "")
        if tag == "heading":
            lines.append(flat(el).upper())
        elif tag == "summary":
            lines.append(flat(el))
        elif tag in ("question", "speech"):
            who = people.get((el.get("by") or "").lstrip("#"))
            if who and who not in speakers:
                speakers.append(who)
            label = flat(el.find(f"{ns}from")) if el.find(f"{ns}from") is not None else who
            if tag == "speech" and el.get("as"):
                label = f"{roles.get(el.get('as').lstrip('#'), label)} ({who})" if who else label
            body = []
            for child in el:
                ctag = child.tag.replace(ns, "")
                if ctag == "p":
                    body.append(flat(child))
                elif ctag == "table":
                    for tr in child.iter(f"{ns}tr"):
                        body.append(" | ".join(flat(td) for td in tr))
            lines.append((f"{label}: " if tag == "speech" and label else "") + "\n".join(b for b in body if b))
    return "\n\n".join(l for l in lines if l), speakers


def oir_items():
    OUT.mkdir(parents=True, exist_ok=True)
    items, texts = [], []
    for e in manifest("ireland-oireachtas"):
        eid, title, what = OIREACHTAS[e["saved_as"]]
        root = ET.fromstring(e["data"])
        ns = root.tag[:root.tag.index("}") + 1]
        body, speakers = akn_text(root, eid, ns)
        date = e["date_on_page"]
        head = (f"Dáil Éireann, written answers, {date} ({e['chamber_or_body']}), section {eid}\n"
                f"Official Report (Tuairisc Oifigiúil), from the Oireachtas open data: {e['file_url']}\n{OIR_LICENCE}\n")
        data = (head + "\n" + body + "\n").encode("utf-8")
        slug = f"oireachtas-{date}-{eid.replace('_', '-')}"
        name = f"{slug}.txt"
        (OUT / name).write_bytes(data)
        sha = hashlib.sha256(data).hexdigest()
        texts.append(("ireland-oireachtas", name, sha, data.decode()))
        items.append({"collection": "ireland-oireachtas", "key": e["item_id"], "slug": slug, "date": date,
                      "title": title, "description": f"{what} From the Official Report of Dáil Éireann ({e['chamber_or_body']}), "
                      f"taken from the Oireachtas open data XML and kept as plain text. Speakers: {', '.join(speakers)}. "
                      f"{OIR_LICENCE}", "agency": "Houses of the Oireachtas (Ireland)", "page_url": e["file_url"],
                      "language": "en", "speakers": speakers,
                      "files": [{"file": name, "path": f"ireland-oireachtas/{name}", "bytes": len(data), "sha256": sha,
                                 "official_url": e["file_url"], "role": "primary", "local": os.path.relpath(OUT / name, ROOT),
                                 "original_name": e["saved_as"], "source_sha256": e["sha256"],
                                 "mime": "text/plain; charset=utf-8", "kind": "text"}]})
    return items, texts


def main():
    items, texts = [], []
    for build in (ep_items, bt_items, oir_items):
        i, t = build()
        items += sorted(i, key=lambda x: (x["date"], x["slug"]))
        texts += t
    slugs = [i["slug"] for i in items]
    if len(set(slugs)) != len(slugs):
        raise SystemExit("duplicate slugs")
    MANIFEST.write_text(json.dumps(items, indent=1, ensure_ascii=False) + "\n")
    names = {i["collection"] for i in items}
    kept = [l for l in TEXT.read_text().splitlines() if json.loads(l)["source"] not in names]
    engine = {"eu-parliament": "text layer in the official PDF", "germany-bundestag": "text layer in the official PDF",
              "ireland-oireachtas": "Oireachtas Official Report text"}
    new = [json.dumps({"source": s, "name": n, "sha256": h, "pages": max(1, t.count("\f")), "text": t, "engine": engine[s]},
                      ensure_ascii=False) for s, n, h, t in texts]
    TEXT.write_text("\n".join(kept + new) + "\n")
    for c in sorted(names):
        sub = [i for i in items if i["collection"] == c]
        print(c, len(sub), "records", sum(len(i["files"]) for i in sub), "files",
              sum(f["bytes"] for i in sub for f in i["files"]), "bytes")

    if "--upload" in sys.argv:
        import urllib.request
        sys.path.insert(0, str(Path(__file__).resolve().parent))
        from r2_put import request
        for f in (f for i in items for f in i["files"]):
            request("PUT", f["path"], body=(ROOT / f["local"]).read_bytes(),
                    headers={"content-type": f["mime"], "cache-control": "public, max-age=31536000, immutable"})
            req = urllib.request.Request(f"https://media.thedisclosureproblem.com/{f['path']}", method="HEAD",
                                         headers={"User-Agent": UA})
            with urllib.request.urlopen(req, timeout=60) as resp:
                if int(resp.headers["Content-Length"]) != f["bytes"]:
                    raise SystemExit(f"{f['path']} did not upload")
            print("uploaded", f["path"], flush=True)


if __name__ == "__main__":
    main()
