"""House of Commons committee evidence on UAP and the February 2023 high-altitude objects, as text files for the site.

Usage: python3 -I scripts/ca_committees.py <scan_dir> <out_dir> [--upload]

<scan_dir>/xml holds the evidence ca_committees_scan.py saved. KEEP lists the meetings kept after reading every match:
a meeting held on the objects is kept whole; for the others only the run of interventions on them is kept, and […]
marks what is left out. Passing mentions and figures of speech are left out. Writes
site/data/site/ca_committees_media.json and replaces the "ca-committees" entries in ocr_text.jsonl. --upload then puts
each text file in R2 under ca-committees/ (scripts/r2_put.py) and checks its size on the media host.
"""
import hashlib, json, re, sys, urllib.request, xml.etree.ElementTree as ET
from datetime import datetime
from pathlib import Path

SITE = Path(__file__).resolve().parent.parent / "site"
MANIFEST = SITE / "data" / "site" / "ca_committees_media.json"
TEXT = SITE / "data" / "site" / "ocr_text.jsonl"
NOTICE = ("Reproduced from the House of Commons committee evidence under the Speaker's permission for accurate, "
          "non-commercial reproduction; this is not the official version.")
BRIEFING = "Briefing on the Surveillance Balloon from the People's Republic of China"
UA = "UAP-records-archive/1.0 (research compilation)"
KEEP = {
    "441-CACN-012": ("Questions to the Minister of Public Safety and officials on the Chinese surveillance balloon",
                     [("12035030", "12035050"), ("12035321", "12035325")]),
    "441-NDDN-048": ("Questions to the Communications Security Establishment on the Chinese surveillance balloon",
                     [("12038227", "12038325")]),
    "441-NDDN-049": ("Committee business: the motion for a briefing on the high-altitude surveillance balloon",
                     [("12050206", "12053694")]),
    "441-NDDN-050": ("Questions on the cyber risk from the high-altitude objects",
                     [("12062781", "12062782"), ("12062837", "12062846")]),
    "441-NDDN-051": (BRIEFING, None),
    "441-NDDN-052": (BRIEFING, None),
    "441-CACN-015": ("Testimony on the balloons as a test of NORAD's response",
                     [("12100635", "12100640"), ("12100741", "12100747")]),
}


def text(e):
    return " ".join("".join(e.itertext()).split()) if e is not None else ""


def blocks(sob, ranges):
    items = list(sob)
    ids = [e.get("id") for e in items]
    if ranges is None:
        spans = [(0, len(items) - 1)]
    else:
        spans = [(ids.index(a), ids.index(b)) for a, b in ranges if a in ids]
        if not spans:
            return "", []
    out, speakers, seen = [], [], set()
    for n, (a, b) in enumerate(spans):
        if ranges is not None and (n or a):
            out.append("[…]")
        for e in items[a:b + 1]:
            if e.tag != "Intervention":
                out.append(text(e))
                continue
            who = text(e.find("PersonSpeaking"))
            node = e.find("PersonSpeaking/Affiliation")
            aff = text(node)
            aff = re.sub(r"\s*\(.*\)$", "", re.sub(r"^The (Vice-)?Chair \((.+)\)$", r"\2", aff))
            pid = node.get("DbId") or aff if node is not None else aff
            if aff and pid not in seen and not re.match(r"The (Vice-)?Chair$|(An|Some) hon\. members?$", aff):
                speakers.append(aff)
                seen.add(pid)
            first = True
            for c in e.find("Content"):
                t = text(c)
                if not t:
                    continue
                if first and c.tag == "ParaText":
                    out.append(f"{who} {t}" if who else t)
                    first = False
                else:
                    out.append(t)
    if ranges is not None and spans[-1][1] < len(items) - 1:
        out.append("[…]")
    return "\n\n".join(out) + "\n", speakers


def main(src, out_dir):
    src, out_dir = Path(src), Path(out_dir)
    out_dir.mkdir(parents=True, exist_ok=True)
    items = []
    for key, (study, ranges) in KEEP.items():
        root = ET.parse(src / "xml" / f"{key}.xml").getroot()
        info = {e.get("Name"): text(e) for e in root.iter("ExtractedItem")}
        date = datetime.strptime(info["Date"], "%A, %B %d, %Y").strftime("%Y-%m-%d")
        parl, sess, num = info["ParliamentNumber"], info["SessionNumber"], int(info["MetaNumberNumber"])
        comm, name = info["Acronyme"], info["InstitutionDebate"]
        url = f"https://www.ourcommons.ca/DocumentViewer/en/{parl}-{sess}/{comm}/meeting-{num}/evidence"
        body, speakers = "", []
        for sob in root.iter("SubjectOfBusinessContent"):
            b, s = blocks(sob, ranges)
            body += b
            speakers += [x for x in s if x not in speakers]
        head = (f"House of Commons of Canada, {name} ({comm}), {parl}th Parliament, {sess}"
                f"{'st' if sess == '1' else 'nd'} session, meeting {num}, {date}: evidence\n"
                f"Subject: {study}\nEvidence: {url}\n{NOTICE}\n")
        if ranges is not None:
            head += "Only the passages on the high-altitude objects are kept; […] marks what is left out.\n"
        data = (head + "\n" + body).encode("utf-8")
        name_ = f"cacom-{date}-{comm.lower()}-{num}.txt"
        (out_dir / name_).write_bytes(data)
        items.append({"kind": "committee evidence", "house": "Commons", "committee": comm, "committee_name": name,
                      "date": date, "uin": f"{comm} {parl}-{sess} meeting {num}", "title": study,
                      "excerpt": ranges is not None, "speakers": speakers, "slug": name_[:-4], "file": name_,
                      "path": f"ca-committees/{name_}", "bytes": len(data), "sha256": hashlib.sha256(data).hexdigest(),
                      "url": url, "parliament": f"{parl}-{sess}", "meeting": num})
    items.sort(key=lambda i: (i["date"], i["slug"]))
    MANIFEST.write_text(json.dumps(items, indent=1, ensure_ascii=False) + "\n")
    kept = [l for l in TEXT.read_text().splitlines() if json.loads(l)["source"] != "ca-committees"]
    texts = [json.dumps({"source": "ca-committees", "name": i["file"], "sha256": i["sha256"], "pages": 1,
                         "text": (out_dir / i["file"]).read_text(), "engine": "hansard text from ourcommons.ca"},
                        ensure_ascii=False) for i in items]
    TEXT.write_text("\n".join(kept + texts) + "\n")
    print(f"{len(items)} items, {sum(i['bytes'] for i in items)} bytes")
    if "--upload" in sys.argv:
        upload(items, out_dir)


def upload(items, out_dir):
    sys.path.insert(0, str(Path(__file__).resolve().parent))
    from r2_put import request
    for i in items:
        request("PUT", i["path"], body=(out_dir / i["file"]).read_bytes(),
                headers={"content-type": "text/plain; charset=utf-8", "cache-control": "public, max-age=31536000, immutable"})
        req = urllib.request.Request(f"https://media.thedisclosureproblem.com/{i['path']}", method="HEAD",
                                     headers={"User-Agent": UA})
        with urllib.request.urlopen(req, timeout=60) as resp:
            if int(resp.headers["Content-Length"]) != i["bytes"]:
                raise SystemExit(f"{i['path']} did not upload")
        print("uploaded", i["path"], flush=True)


if __name__ == "__main__":
    main(*sys.argv[1:3])
