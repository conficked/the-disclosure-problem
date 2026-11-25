#!/usr/bin/env python3
"""Turn the Archives New Zealand UFO files that Hermes downloaded into one PDF each, and copy them to R2.

Archives NZ refuses scripted access, so the page scans were saved from a normal browser session into
uap-media-staging/hermes-drop/archives-nz/ with a manifest (file URL, size, SHA-256 per scan). Each scan
goes into the PDF byte for byte (no re-encoding). Every page is read with tesseract for search.
Writes site/data/site/archives_nz_media.json, archives_nz_sources.jsonl and the "archives-nz" entries in
ocr_text.jsonl. With --upload, each PDF is copied to R2 and its size checked; the staging folder is
cleared by hand once the site is live. usage: archives_nz.py [--upload]
"""
import hashlib, json, subprocess, sys
from collections import defaultdict
from concurrent.futures import ThreadPoolExecutor
from pathlib import Path
from PIL import Image

sys.path.insert(0, str(Path(__file__).resolve().parent))
from bluebook_scans import PdfWriter

ROOT = Path(__file__).resolve().parent.parent
SITE = ROOT / "site"
DROP = ROOT.parent / "uap-media-staging" / "hermes-drop" / "archives-nz"
MANIFEST = SITE / "data" / "site" / "archives_nz_media.json"
SOURCES = SITE / "data" / "site" / "archives_nz_sources.jsonl"
TEXT = SITE / "data" / "site" / "ocr_text.jsonl"
UA = "UAP-records-archive/1.0 (research compilation)"


def ocr(path):
    return subprocess.run(["tesseract", str(path), "-", "--psm", "1"], capture_output=True, text=True).stdout


def main():
    entries = json.loads((DROP / "manifest.json").read_text())
    items = defaultdict(list)
    for e in entries:
        if e["saved_as"]:
            items[e["item_id"]].append(e)
    out, sources, texts = [], [], []
    for item, scans in items.items():
        scans.sort(key=lambda e: e["saved_as"])
        pdf_path = DROP / f"{item}.pdf"
        pdf = PdfWriter(pdf_path)
        for e in scans:
            data = (DROP / e["saved_as"]).read_bytes()
            if len(data) != e["bytes"] or hashlib.sha256(data).hexdigest() != e["sha256"]:
                raise SystemExit(f"{e['saved_as']} does not match the manifest")
            im = Image.open(DROP / e["saved_as"])
            if im.mode != "RGB" or im.format != "JPEG":
                raise SystemExit(f"{e['saved_as']} is {im.format} {im.mode}, expected an RGB JPEG")
            pdf.add(data, *im.size, dpi=im.info.get("dpi", (300, 300))[0], colorspace="DeviceRGB")
        pdf.close()
        with ThreadPoolExecutor(6) as pool:
            pages = list(pool.map(ocr, [DROP / e["saved_as"] for e in scans]))
        data = pdf_path.read_bytes()
        sha = hashlib.sha256(data).hexdigest()
        first = scans[0]
        out.append({"item": item, "title": first["page_title"].rstrip("."), "dates": first["date_on_page"],
                    "path": f"archives-nz/{item}.pdf", "file": f"{item}.pdf", "bytes": len(data), "sha256": sha,
                    "pages": len(scans), "page_url": first["page_url"], "licence_text": first["licence_text"]})
        sources.append({"item": item, "pages": [[e["file_url"].rsplit("=", 1)[-1], e["bytes"], e["sha256"]] for e in scans]})
        texts.append({"source": "archives-nz", "name": f"{item}.pdf", "sha256": sha, "pages": len(scans),
                      "engine": "tesseract", "text": "\f".join(pages)})
        print(item, len(scans), "pages", len(data), "bytes", flush=True)

    MANIFEST.write_text(json.dumps(out, indent=1, ensure_ascii=False) + "\n")
    SOURCES.write_text("".join(json.dumps(s) + "\n" for s in sources))
    kept = [l for l in TEXT.read_text().splitlines() if json.loads(l)["source"] != "archives-nz"]
    TEXT.write_text("\n".join(kept + [json.dumps(t, ensure_ascii=False) for t in texts]) + "\n")

    if "--upload" in sys.argv:
        import urllib.request
        for f in out:
            subprocess.run(["npx", "wrangler", "r2", "object", "put", f"uap-records-media/{f['path']}",
                            "--file", str(DROP / f["file"]), "--content-type", "application/pdf",
                            "--cache-control", "public, max-age=31536000, immutable", "--remote"],
                           cwd=SITE, check=True, capture_output=True, timeout=1800)
            req = urllib.request.Request(f"https://media.thedisclosureproblem.com/{f['path']}", method="HEAD",
                                         headers={"User-Agent": UA})
            with urllib.request.urlopen(req, timeout=60) as resp:
                if int(resp.headers["Content-Length"]) != f["bytes"]:
                    raise SystemExit(f"{f['path']} size mismatch after upload")
            print("uploaded", f["path"], flush=True)


if __name__ == "__main__":
    main()
