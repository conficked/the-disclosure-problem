#!/usr/bin/env python3
"""The New Zealand Defence Force's 2010 redacted UFO release (Internet Archive item NewZealandUFO), for the site.

The nine PDFs sit in uap-media-staging/nzdf-ufo/, checked against site/data/site/nzdf_ufo_media.json (bytes, SHA-256,
page count). They are image-only, so each page is rendered at the scans' own 200 dpi and read with tesseract
(--psm 1, as archives_nz.py), cached per page in uap-media-staging/nzdf-ufo/.ocr/. Writes the "nzdf-ufo" entries
in ocr_text.jsonl, pages joined by form feeds. The Internet Archive _djvu.txt OCR is not used: it has no page
breaks. With --upload, each PDF is copied to R2 and its size checked. usage: nzdf_ufo.py [--upload]
"""
import hashlib, json, os, subprocess, sys, tempfile
from concurrent.futures import ThreadPoolExecutor
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
SITE = ROOT / "site"
DROP = ROOT.parent / "uap-media-staging" / "nzdf-ufo"
MANIFEST = SITE / "data" / "site" / "nzdf_ufo_media.json"
TEXT = SITE / "data" / "site" / "ocr_text.jsonl"
UA = "UAP-records-archive/1.0 (research compilation)"
ENV = {**os.environ, "OMP_THREAD_LIMIT": "1"}


def page_count(pdf):
    out = subprocess.run(["pdfinfo", str(pdf)], capture_output=True, text=True, check=True).stdout
    return int(next(l.split()[1] for l in out.splitlines() if l.startswith("Pages:")))


def ocr(job):
    pdf, n = job
    cache = DROP / ".ocr" / pdf.stem / f"{n:04d}.txt"
    if cache.exists():
        return cache.read_text()
    with tempfile.TemporaryDirectory() as tmp:
        subprocess.run(["pdftoppm", "-r", "200", "-gray", "-png", "-f", str(n), "-l", str(n), "-singlefile",
                        str(pdf), f"{tmp}/p"], check=True)
        text = subprocess.run(["tesseract", f"{tmp}/p.png", "-", "--psm", "1"], capture_output=True, text=True,
                              env=ENV, check=True).stdout
    cache.parent.mkdir(parents=True, exist_ok=True)
    cache.write_text(text)
    return text


def main():
    files = json.loads(MANIFEST.read_text())
    for f in files:
        pdf = DROP / f["file"]
        data = pdf.read_bytes()
        if len(data) != f["bytes"] or hashlib.sha256(data).hexdigest() != f["sha256"]:
            raise SystemExit(f"{f['file']} does not match nzdf_ufo_media.json")
        if page_count(pdf) != f["pages"]:
            raise SystemExit(f"{f['file']}: page count does not match nzdf_ufo_media.json")
    print(len(files), "files match the manifest", flush=True)

    if "--upload" in sys.argv:
        import urllib.request
        sys.path.insert(0, str(Path(__file__).resolve().parent))
        from r2_put import request
        for f in files:
            request("PUT", f["path"], body=(DROP / f["file"]).read_bytes(),
                    headers={"content-type": "application/pdf", "cache-control": "public, max-age=31536000, immutable"})
            req = urllib.request.Request(f"https://media.thedisclosureproblem.com/{f['path']}", method="HEAD",
                                         headers={"User-Agent": UA})
            with urllib.request.urlopen(req, timeout=60) as resp:
                if int(resp.headers["Content-Length"]) != f["bytes"]:
                    raise SystemExit(f"{f['path']} size mismatch after upload")
            print("uploaded", f["path"], flush=True)
        return

    texts = []
    with ThreadPoolExecutor(max(1, (os.cpu_count() or 2) - 1)) as pool:
        for f in files:
            pdf = DROP / f["file"]
            pages = list(pool.map(ocr, [(pdf, n) for n in range(1, f["pages"] + 1)]))
            texts.append({"source": "nzdf-ufo", "name": f["file"], "sha256": f["sha256"], "pages": f["pages"],
                          "engine": "tesseract", "text": "\f".join(pages)})
            print(f["file"], f["pages"], "pages", flush=True)
    kept = [l for l in TEXT.read_text().splitlines() if json.loads(l)["source"] != "nzdf-ufo"]
    TEXT.write_text("\n".join(kept + [json.dumps(t, ensure_ascii=False) for t in texts]) + "\n")


if __name__ == "__main__":
    main()
