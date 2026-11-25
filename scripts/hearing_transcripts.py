#!/usr/bin/env python3
"""Stage the congressional UAP hearing transcripts and copy them to R2.

GPO's printed hearing (govinfo.gov, CHRG-*) is used where one exists, since it is the final official
record; the 2022 House Intelligence and November 2024 Senate Armed Services hearings were never
printed by GPO, so those use the committee's own posted transcript from data/raw/congress.

Writes site/data/site/hearings_media.json and replaces the "hearing" entries in ocr_text.jsonl with
each PDF's own text layer. usage: hearing_transcripts.py [--upload]
"""
import hashlib, json, subprocess, sys, urllib.request
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
SITE = ROOT / "site"
STAGE = ROOT.parent / "uap-media-staging" / "congress"
MANIFEST = SITE / "data" / "site" / "hearings_media.json"
TEXT = SITE / "data" / "site" / "ocr_text.jsonl"
UA = "UAP-records-archive/1.0 (research compilation)"
GPO = "https://www.govinfo.gov/content/pkg/{p}/pdf/{p}.pdf"

HEARINGS = [
    {"hearing_id": "house-intel-2022-05-17", "source_kind": "committee-transcript",
     "local": "data/raw/congress/hearing-transcript-2022-05-17.pdf",
     "file_url": "https://www.congress.gov/117/meeting/house/114761/documents/HHRG-117-IG05-Transcript-20220517.pdf",
     "publisher": "House Permanent Select Committee on Intelligence, as posted on congress.gov"},
    {"hearing_id": "sasc-etc-2023-04-19", "source_kind": "govinfo-hearing", "package": "CHRG-118shrg60390"},
    {"hearing_id": "house-oversight-2023-07-26", "source_kind": "govinfo-hearing", "package": "CHRG-118hhrg53022"},
    {"hearing_id": "house-oversight-2024-11-13", "source_kind": "govinfo-hearing", "package": "CHRG-118hhrg57440"},
    {"hearing_id": "sasc-etc-2024-11-19", "source_kind": "committee-transcript",
     "local": "data/raw/congress/sasc-aaro-hearing-transcript-2024-11-19.pdf",
     "file_url": "https://www.armed-services.senate.gov/imo/media/doc/11-19-24_-_sub_-_transcript.pdf",
     "publisher": "Senate Armed Services Committee, as posted on armed-services.senate.gov"},
    {"hearing_id": "house-oversight-2025-09-09", "source_kind": "govinfo-hearing", "package": "CHRG-119hhrg61718"},
]


def fetch(url):
    with urllib.request.urlopen(urllib.request.Request(url, headers={"User-Agent": UA}), timeout=120) as r:
        return r.read()


def main():
    STAGE.mkdir(parents=True, exist_ok=True)
    out, texts = [], []
    for h in HEARINGS:
        if "package" in h:
            name = f"{h['package']}.pdf"
            url = GPO.format(p=h["package"])
            data = fetch(url)
            entry = {"file_url": url, "page_url": f"https://www.govinfo.gov/app/details/{h['package']}",
                     "publisher": "U.S. Government Publishing Office (govinfo.gov)", "package": h["package"]}
        else:
            name = Path(h["local"]).name
            data = (ROOT / h["local"]).read_bytes()
            entry = {"file_url": h["file_url"], "page_url": None, "publisher": h["publisher"]}
        if not data.startswith(b"%PDF"):
            raise SystemExit(f"{name} is not a PDF")
        path = STAGE / name
        path.write_bytes(data)
        pages = int(next(l.split()[-1] for l in subprocess.run(["pdfinfo", str(path)], capture_output=True, text=True)
                         .stdout.splitlines() if l.startswith("Pages:")))
        text = subprocess.run(["pdftotext", "-layout", str(path), "-"], capture_output=True, text=True).stdout
        sha = hashlib.sha256(data).hexdigest()
        out.append({"hearing_id": h["hearing_id"], "source_kind": h["source_kind"], "file": name,
                    "path": f"congress/{name}", "bytes": len(data), "sha256": sha, "pages": pages, **entry})
        texts.append({"source": "hearing", "name": name, "sha256": sha, "pages": pages,
                      "engine": "text layer in the official PDF", "text": text})
        print(h["hearing_id"], name, len(data), pages, "pages", len(text), "chars", flush=True)

    MANIFEST.write_text(json.dumps(out, indent=1) + "\n")
    kept = [l for l in TEXT.read_text().splitlines() if json.loads(l)["source"] != "hearing"]
    TEXT.write_text("\n".join(kept + [json.dumps(t, ensure_ascii=False) for t in texts]) + "\n")

    if "--upload" in sys.argv:
        for f in out:
            subprocess.run(["npx", "wrangler", "r2", "object", "put", f"uap-records-media/{f['path']}",
                            "--file", str(STAGE / f["file"]), "--content-type", "application/pdf",
                            "--cache-control", "public, max-age=31536000, immutable", "--remote"],
                           cwd=SITE, check=True, capture_output=True)
            print("uploaded", f["path"], flush=True)


if __name__ == "__main__":
    main()
