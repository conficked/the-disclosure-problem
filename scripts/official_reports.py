#!/usr/bin/env python3
"""Stage the DoD Inspector General's UAP evaluation summary and the Condon report, and copy them to R2.

dodig.mil, media.defense.gov and apps.dtic.mil refuse automated requests, so each file comes from an
Internet Archive capture of its official URL and must match the capture's SHA-1 digest. Writes
site/data/site/reports_media.json and replaces the "report" entries in ocr_text.jsonl with each PDF's
own text layer (DTIC's is OCR). The staged PDFs are deleted after a successful upload.
usage: official_reports.py [--upload]
"""
import base64, hashlib, json, subprocess, sys, time, urllib.request
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
SITE = ROOT / "site"
STAGE = ROOT.parent / "uap-media-staging" / "dtic-ig"
MANIFEST = SITE / "data" / "site" / "reports_media.json"
TEXT = SITE / "data" / "site" / "ocr_text.jsonl"
UA = "UAP-records-archive/1.0 (research compilation)"
DTIC_NOTE = ("DTIC's copy carries the release statement: approved for public release and sale, distribution "
             "unlimited; the University of Colorado's copyright notice does not prohibit that, under Air Force "
             "contract F44620-67-C-0035.")

REPORTS = [
    {"key": "DODIG-2023-109", "file": "dodig-2023-109-unclassified-summary.pdf", "capture": "20240125210400",
     "digest": "74KHJTT4WKEOHW7SW364ZVZCG3G4XRLK", "source_kind": "dodig-wayback",
     "file_url": "https://media.defense.gov/2024/Jan/25/2003381266/-1/-1/1/UNCLASSIFIED%20SUMMARY_UNIDENTIFIED%20ANOMALOUS%20PHENOMENA%20SECURE.PDF",
     "page_url": "https://www.dodig.mil/reports.html/Article/3496071/evaluation-of-the-dods-actions-regarding-unidentified-anomalous-phenomena-dodig/",
     "title": "Unclassified Summary of Report No. DODIG-2023-109, Evaluation of the DoD's Actions Regarding Unidentified Anomalous Phenomena",
     "agency": "DoD Office of Inspector General", "date": "2024-01-24",
     "description": "The Defense Department Inspector General's unclassified summary of its classified evaluation "
                    "(DODIG-2023-109, August 15, 2023) of how the department handles UAP reports."},
    *[{"key": f"AD068097{5 + i}", "file": f"AD068097{5 + i}.pdf", "capture": cap, "digest": dig,
       "source_kind": "dtic-wayback",
       "file_url": f"https://apps.dtic.mil/sti/pdfs/AD068097{5 + i}.pdf",
       "page_url": f"https://apps.dtic.mil/sti/citations/AD068097{5 + i}",
       "title": f"Scientific Study of Unidentified Flying Objects (the Condon report), volume {i + 1} of 3",
       "agency": "University of Colorado, for the U.S. Air Force", "date": "1968-11-15",
       "description": f"Volume {i + 1} of the final report of the University of Colorado's UFO study, directed by "
                     f"Edward U. Condon under U.S. Air Force contract and submitted to the National Academy of "
                     f"Sciences on November 15, 1968, as held by the Defense Technical Information Center (DTIC). "
                     + DTIC_NOTE}
      for i, (cap, dig) in enumerate([("20230408011308", "D273JC7FVXS2SKZLCTYG6OM5BU5Z6GKV"),
                                      ("20240712011432", "2UGSMS3DYNGCAWPSHUBVQ5OYJN4ZXTYU"),
                                      ("20220220151238", "4GPK5YK35BI67ACAGI6CD7YVM6WB73OK")])],
]


def fetch(r):
    path = STAGE / r["file"]
    if not path.exists():
        url = f"https://web.archive.org/web/{r['capture']}id_/{r['file_url']}"
        with urllib.request.urlopen(urllib.request.Request(url, headers={"User-Agent": UA}), timeout=600) as resp:
            path.write_bytes(resp.read())
        time.sleep(5)
    data = path.read_bytes()
    if base64.b32encode(hashlib.sha1(data).digest()).decode() != r["digest"]:
        raise SystemExit(f"{r['file']} does not match capture {r['capture']}")
    return path, data


def main():
    STAGE.mkdir(parents=True, exist_ok=True)
    out, texts = [], []
    for r in REPORTS:
        path, data = fetch(r)
        pages = int(next(l.split()[-1] for l in subprocess.run(["pdfinfo", str(path)], capture_output=True, text=True)
                         .stdout.splitlines() if l.startswith("Pages:")))
        text = subprocess.run(["pdftotext", str(path), "-"], capture_output=True, text=True).stdout
        sha = hashlib.sha256(data).hexdigest()
        out.append({k: v for k, v in r.items() if k not in ("digest",)} |
                   {"path": f"reports/{r['file']}", "bytes": len(data), "sha256": sha, "pages": pages,
                    "archive_url": f"https://web.archive.org/web/{r['capture']}/{r['file_url']}"})
        engine = "OCR text layer in DTIC's PDF" if r["source_kind"] == "dtic-wayback" else "text layer in the official PDF"
        texts.append({"source": "report", "name": r["file"], "sha256": sha, "pages": pages, "engine": engine, "text": text})
        print(r["key"], len(data), pages, "pages", len(text), "chars", flush=True)

    MANIFEST.write_text(json.dumps(out, indent=1) + "\n")
    kept = [l for l in TEXT.read_text().splitlines() if json.loads(l)["source"] != "report"]
    TEXT.write_text("\n".join(kept + [json.dumps(t, ensure_ascii=False) for t in texts]) + "\n")

    if "--upload" in sys.argv:
        for f in out:
            subprocess.run(["npx", "wrangler", "r2", "object", "put", f"uap-records-media/{f['path']}",
                            "--file", str(STAGE / f["file"]), "--content-type", "application/pdf",
                            "--cache-control", "public, max-age=31536000, immutable", "--remote"],
                           cwd=SITE, check=True, capture_output=True)
            req = urllib.request.Request(f"https://media.thedisclosureproblem.com/{f['path']}", method="HEAD",
                                         headers={"User-Agent": UA})
            with urllib.request.urlopen(req, timeout=60) as resp:
                if int(resp.headers["Content-Length"]) != f["bytes"]:
                    raise SystemExit(f"{f['path']} size mismatch after upload")
            (STAGE / f["file"]).unlink()
            print("uploaded", f["path"], flush=True)
        STAGE.rmdir()


if __name__ == "__main__":
    main()
