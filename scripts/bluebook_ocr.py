#!/usr/bin/env python3
"""Read every Project Blue Book scan with tesseract, so its pages become searchable.

The scans live only in R2 (site/data/site/bluebook_media.json lists 10,696 PDFs, 126k pages, 33.6 GB).
Each PDF is streamed from the media domain, checked against its SHA-256, and its page images (one
grayscale JPEG per page, as bluebook_scans.py wrote them) are read directly, without re-rendering. The
text goes to uap-media-staging/bluebook-ocr/<naid>.txt.gz, pages separated by form feeds, and the PDF is
deleted. At most two PDFs are on disk at once. Files already done are skipped, so the run resumes.
usage: bluebook_ocr.py [--limit N]
"""
import gzip, hashlib, json, os, shutil, subprocess, sys, tempfile, threading, time, urllib.request
from concurrent.futures import ThreadPoolExecutor
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
MEDIA = ROOT / "site" / "data" / "site" / "bluebook_media.json"
OUT = ROOT.parent / "uap-media-staging" / "bluebook-ocr"
BASE = "https://media.thedisclosureproblem.com/"
UA = "UAP-records-archive/1.0 (research compilation)"
WORKERS = os.cpu_count() or 4


def fetch(item, dest):
    req = urllib.request.Request(BASE + item["path"], headers={"User-Agent": UA})
    h = hashlib.sha256()
    for attempt in range(4):
        try:
            with urllib.request.urlopen(req, timeout=300) as r, open(dest, "wb") as f:
                for chunk in iter(lambda: r.read(1 << 20), b""):
                    h.update(chunk)
                    f.write(chunk)
            break
        except OSError:
            if attempt == 3:
                raise
            h = hashlib.sha256()
            time.sleep(10 * (attempt + 1))
    if h.hexdigest() != item["sha256"]:
        raise SystemExit(f"{item['path']} does not match its SHA-256")


def ocr(image):
    env = {**os.environ, "OMP_THREAD_LIMIT": "1"}
    r = subprocess.run(["tesseract", str(image), "-", "--psm", "1", "--dpi", "150"],
                       capture_output=True, text=True, env=env)
    return r.stdout


def read_pdf(pdf, work, pool):
    imgs = work / "img"
    imgs.mkdir()
    subprocess.run(["pdfimages", "-j", str(pdf), str(imgs / "p")], check=True, capture_output=True)
    pages = sorted(imgs.iterdir())
    text = list(pool.map(ocr, pages))
    shutil.rmtree(imgs)
    return text


def main():
    items = json.loads(MEDIA.read_text())
    OUT.mkdir(parents=True, exist_ok=True)
    todo = [i for i in items if not (OUT / f"{i['naid']}.txt.gz").exists()]
    if "--limit" in sys.argv:
        todo = todo[:int(sys.argv[sys.argv.index("--limit") + 1])]
    print(f"{len(items) - len(todo)} done, {len(todo)} to read", flush=True)
    work = Path(tempfile.mkdtemp(prefix="bbocr-", dir=OUT))
    start, pages_done = time.time(), 0
    # Download the next PDF while the current one is read.
    nxt = {}

    def prefetch(item):
        path = work / f"{item['naid']}.pdf"
        fetch(item, path)
        nxt[item["naid"]] = path

    try:
        with ThreadPoolExecutor(WORKERS) as pool:
            t = threading.Thread(target=prefetch, args=(todo[0],)) if todo else None
            t and t.start()
            for n, item in enumerate(todo):
                t.join()
                pdf = nxt.pop(item["naid"])
                if n + 1 < len(todo):
                    t = threading.Thread(target=prefetch, args=(todo[n + 1],))
                    t.start()
                job = work / str(item["naid"])
                job.mkdir()
                text = read_pdf(pdf, job, pool)
                pdf.unlink()
                shutil.rmtree(job)
                if len(text) != item["pages"]:
                    print(f"warning: {item['naid']} has {len(text)} page images, manifest says {item['pages']}", flush=True)
                tmp = OUT / f"{item['naid']}.txt.gz.part"
                with gzip.open(tmp, "wt", encoding="utf-8") as f:
                    f.write("\f".join(text))
                tmp.rename(OUT / f"{item['naid']}.txt.gz")
                pages_done += len(text)
                if (n + 1) % 25 == 0 or n + 1 == len(todo):
                    rate = pages_done / (time.time() - start)
                    left = sum(i["pages"] for i in todo[n + 1:])
                    print(f"{n + 1}/{len(todo)} files · {pages_done} pages · {rate:.1f} pages/s · "
                          f"~{left / max(rate, 0.01) / 3600:.1f} h left", flush=True)
    finally:
        shutil.rmtree(work, ignore_errors=True)


if __name__ == "__main__":
    main()
