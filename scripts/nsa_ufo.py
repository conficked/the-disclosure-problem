#!/usr/bin/env python3
"""Stage the NSA UFO documents that the National Archives' copy of the collection lacks, and copy them to R2.

The NSA's declassified UFO collection was also transferred to NARA (Record Group 457, already on the site
as nara-457uap00001-38). These 12 files are on nsa.gov only: the COMINT reports (posted in ten parts), a
separate COMINT report, and the in camera affidavit of Eugene F. Yeates. nsa.gov refuses automated
requests, so each comes from an Internet Archive capture of its official URL and must match the
capture's SHA-1 digest. Writes site/data/site/nsa_media.json and the "nsa" entries in ocr_text.jsonl;
staged PDFs are deleted after a checked upload. usage: nsa_ufo.py [--upload]
"""
import base64, hashlib, json, subprocess, sys, time, urllib.request
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
SITE = ROOT / "site"
STAGE = ROOT.parent / "uap-media-staging" / "nsa"
MANIFEST = SITE / "data" / "site" / "nsa_media.json"
TEXT = SITE / "data" / "site" / "ocr_text.jsonl"
UA = "UAP-records-archive/1.0 (research compilation)"
BASE = "https://www.nsa.gov/Portals/70/documents/news-features/declassified-documents/ufo/"
PAGE = "https://www.nsa.gov/News-Features/Declassified-Documents/UFO/"

FILES = [
    ("in_camera_affadavit_yeates.pdf", "20190223133920", "TEHZDEGGTRIJVYGKL6WYTEZAVNAOJF6T",
     "In Camera Affidavit of Eugene F. Yeates, Citizens Against Unidentified Flying Objects Secrecy v. NSA (Civil Action No. 80-1562)"),
    *[(f"comint_part_{p}.pdf", ts, dg, f"Communications Intelligence (COMINT) reports on UFOs, part {p.upper()} of A-J")
      for p, ts, dg in [("a", "20190223133921", "2HLISB7G26IUGOWBFF3Q7DMU3YK7SOQW"),
                        ("b", "20190223133921", "YQFPMC5Y7GCCTMMQF27OSSCNQ6AY2FZD"),
                        ("c", "20190223133922", "XMBZOWUHK3RV3KGEL76J2AMOP5W6QOTX"),
                        ("d", "20190223133923", "QEJXPMH45OBGLRQJO4EJKFA7P37DMBKW"),
                        ("e", "20190223133923", "454AUINWK32WVYBSPFYPDX3JGPRWW3HA"),
                        ("f", "20190223133924", "R4ZS66YCARFUINODDTW44HZSRLJ6TGCR"),
                        ("g", "20190223133925", "UW3KYCFQZETRNIXSJ3FGGORVZ2BDZF6Y"),
                        ("h", "20190223133926", "RGKWNJFTRM67WCT3GVG3G5CDIKUA4KAB"),
                        ("i", "20190223133926", "4HEU6PD336B66JZAPUYNSOG37B4R3TFV"),
                        ("j", "20190223133927", "2UFHKFJCN43XMY3B4WKF6Y7R5J6FNNWV")]],
    ("commint_xxxx_ufo.pdf", "20190223133931", "HK24WZ4SSE6CPUPV5TJ5RPZCWBZYYANM",
     'Communications Intelligence (COMINT) report, "XXXXX Unidentified Flying Objects" (title partly withheld)'),
]


def fetch(name, capture, digest):
    path = STAGE / name
    if not path.exists():
        url = f"https://web.archive.org/web/{capture}id_/{BASE}{name}"
        with urllib.request.urlopen(urllib.request.Request(url, headers={"User-Agent": UA}), timeout=300) as r:
            path.write_bytes(r.read())
        time.sleep(4)
    data = path.read_bytes()
    if base64.b32encode(hashlib.sha1(data).digest()).decode() != digest:
        raise SystemExit(f"{name} does not match capture {capture}")
    return path, data


def main():
    STAGE.mkdir(parents=True, exist_ok=True)
    out, texts = [], []
    for name, capture, digest, title in FILES:
        path, data = fetch(name, capture, digest)
        pages = int(next(l.split()[-1] for l in subprocess.run(["pdfinfo", str(path)], capture_output=True, text=True)
                         .stdout.splitlines() if l.startswith("Pages:")))
        text = subprocess.run(["pdftotext", str(path), "-"], capture_output=True, text=True).stdout
        sha = hashlib.sha256(data).hexdigest()
        out.append({"file": name, "title": title, "path": f"nsa/{name}", "bytes": len(data), "sha256": sha,
                    "pages": pages, "file_url": BASE + name, "page_url": PAGE,
                    "archive_url": f"https://web.archive.org/web/{capture}/{BASE}{name}"})
        texts.append({"source": "nsa", "name": name, "sha256": sha, "pages": pages,
                      "engine": "OCR text layer in NSA's PDF", "text": text})
        print(name, len(data), pages, "pages", flush=True)

    MANIFEST.write_text(json.dumps(out, indent=1) + "\n")
    kept = [l for l in TEXT.read_text().splitlines() if json.loads(l)["source"] != "nsa"]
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


if __name__ == "__main__":
    main()
