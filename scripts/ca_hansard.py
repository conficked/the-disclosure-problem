"""Canadian House of Commons written questions on UAP, from the official Hansard, as text files for the site.

Usage: python3 -I scripts/ca_hansard.py <ca_dir> <out_dir>

<ca_dir>/xml holds the sittings ca_hansard_scan.py saved. Each written question (and its answer, where Hansard prints
one) that mentions UFOs or UAP becomes one text file. The scan's other matches are figures of speech and jokes, and
are left out. Writes site/data/site/ca_hansard_media.json and replaces the "ca-hansard" entries in ocr_text.jsonl.
"""
import hashlib, json, re, sys, xml.etree.ElementTree as ET
from datetime import datetime
from pathlib import Path

SITE = Path(__file__).resolve().parent.parent / "site"
MANIFEST = SITE / "data" / "site" / "ca_hansard_media.json"
TEXT = SITE / "data" / "site" / "ocr_text.jsonl"
TERM = re.compile(r"\bUFOs?\b|unidentified (flying|aerial|anomalous)|flying saucers?|\bUAPs?\b", re.I)
NOTICE = ("Reproduced from the House of Commons Debates under the Speaker's permission for accurate, non-commercial "
          "reproduction; this is not the official version.")


def text(e):
    return " ".join("".join(e.itertext()).split()) if e is not None else ""


def paras(e):
    return "\n\n".join(text(p) for p in e.iter("ParaText")) if e is not None else ""


def main(src, out_dir):
    src, out_dir = Path(src), Path(out_dir)
    out_dir.mkdir(parents=True, exist_ok=True)
    items = []
    for f in sorted((src / "xml").glob("*.xml")):
        root = ET.parse(f).getroot()
        info = {e.get("Name"): text(e) for e in root.iter("ExtractedItem")}
        date = datetime.strptime(info["Date"], "%A, %B %d, %Y").strftime("%Y-%m-%d")
        parl, sess, sitting = info["ParliamentNumber"], info["SessionNumber"], int(info["MetaNumberNumber"])
        url = f"https://www.ourcommons.ca/DocumentViewer/en/{parl}-{sess}/house/sitting-{sitting}/hansard"
        for w in root.iter("WrittenQuestionResponse"):
            if not TERM.search(text(w)):
                continue
            qno = re.search(r"\d+", text(w.find("QuestionID"))).group(0)
            asker = text(w.find("Questioner")).rstrip(": ")
            responder = text(w.find("Responder")).rstrip(": ")
            answer = paras(w.find("ResponseContent"))
            if answer.strip("() ").lower() == "return tabled":
                answer = ""
            body = f"Question No. {qno}, asked by {asker}:\n\n{paras(w.find('QuestionContent'))}\n\n"
            body += (f"Answered by {responder}:\n\n{answer}\n" if answer else
                     "Made an order for return: the government's answer (Return tabled) went to the House as a "
                     "sessional paper and is not printed in Hansard.\n")
            head = (f"House of Commons of Canada, {parl}th Parliament, {sess}{'st' if sess == '1' else 'nd'} session, "
                    f"sitting {sitting}, {date}: written question {qno}\nHansard: {url}\n{NOTICE}\n")
            data = (head + "\n" + body).encode("utf-8")
            name = f"cahq-{date}-q{qno}.txt"
            (out_dir / name).write_bytes(data)
            topic = re.search(r"With regard to (.+?)(?::|,)", paras(w.find("QuestionContent")))
            items.append({"kind": "written question", "house": "Commons", "date": date, "uin": f"Q-{qno}",
                          "title": f"Written question {qno}" + (f": {topic.group(1)}" if topic else ""),
                          "excerpt": False, "speakers": [s for s in (asker, responder) if s], "slug": name[:-4],
                          "file": name, "path": f"ca-hansard/{name}", "bytes": len(data),
                          "sha256": hashlib.sha256(data).hexdigest(), "url": url, "answered": date if answer else None,
                          "parliament": f"{parl}-{sess}", "sitting": sitting})
    items.sort(key=lambda i: (i["date"], i["slug"]))
    MANIFEST.write_text(json.dumps(items, indent=1, ensure_ascii=False) + "\n")
    kept = [l for l in TEXT.read_text().splitlines() if json.loads(l)["source"] != "ca-hansard"]
    texts = [json.dumps({"source": "ca-hansard", "name": i["file"], "sha256": i["sha256"], "pages": 1,
                         "text": (out_dir / i["file"]).read_text(), "engine": "hansard text from ourcommons.ca"},
                        ensure_ascii=False) for i in items]
    TEXT.write_text("\n".join(kept + texts) + "\n")
    print(f"{len(items)} items, {sum(i['bytes'] for i in items)} bytes")


if __name__ == "__main__":
    main(*sys.argv[1:3])
