#!/usr/bin/env python3
"""Copy Project Blue Book page scans from the NARA catalog to R2, one PDF per file unit.

Reads site/data/site/bluebook_records.json and appends to site/data/site/bluebook_media.json.
Our PDFs are reduced copies, so bluebook_sources.jsonl lists, for each file, every page's NARA
image URL, size and SHA-256, in PDF page order, to tie each page back to the official scan.
Raw JP2s are decoded in memory and never written to disk; each record becomes a grayscale PDF
(max 1700 px wide, JPEG quality 60) in a work folder, which is emptied after every batch of
about 1 GB of downloads has been uploaded and checked. Resumable: records already in the
manifest are skipped.

usage: bluebook_scans.py [--limit N] [--batch-mb 1000] [--workers 4]
"""
import argparse, hashlib, io, json, shutil, signal, subprocess, sys, tempfile, time, urllib.parse, urllib.request
from concurrent.futures import ThreadPoolExecutor
from pathlib import Path
from PIL import Image, ImageDraw, ImageFont

ROOT = Path(__file__).resolve().parent.parent
SITE = ROOT / "site"
RECORDS = SITE / "data" / "site" / "bluebook_records.json"
MANIFEST = SITE / "data" / "site" / "bluebook_media.json"
SOURCES = SITE / "data" / "site" / "bluebook_sources.jsonl"
BUCKET = "uap-records-media"
MEDIA_BASE = "https://media.thedisclosureproblem.com"
SEARCH = "https://catalog.archives.gov/proxy/records/search"
UA = "UAP-records-archive/1.0 (research compilation)"
MAX_W = 1700
# Set by --placeholder-bad-pages: a page NARA serves as an error page or a damaged image becomes a
# placeholder page saying so, instead of failing the whole file. Off by default so such pages are seen.
PLACEHOLDER_BAD = False


def placeholder(n, url, why):
    im = Image.new("L", (MAX_W, 2200), 255)
    d = ImageDraw.Draw(im)
    lines = [f"Page {n} could not be copied.", "", "The National Archives' image file", f"for this page {why}.", "",
             "The page as listed in the National Archives catalog:", url[:70], url[70:140], url[140:]]
    y = 300
    for line in lines:
        d.text((120, y), line, fill=0, font=ImageFont.load_default(size=36 if line.startswith("http") or y > 600 else 48))
        y += 70
    return im


def get(url, accept=None, tries=6):
    h = {"User-Agent": UA}
    if accept:
        h["Accept"] = accept
    for a in range(tries):
        try:
            with urllib.request.urlopen(urllib.request.Request(url, headers=h), timeout=120) as r:
                b = r.read()
            if b:
                return b
        except OSError as e:
            print(f"  retry {a + 1} {url[:90]}: {e!r}"[:200], file=sys.stderr, flush=True)
        time.sleep(5 * (a + 1))
    raise RuntimeError(f"failed {url}")


def objects(naid):
    d = json.loads(get(f"{SEARCH}?" + urllib.parse.urlencode({"naId": naid}), "application/json"))
    d = d.get("body", d)
    rec = d["hits"]["hits"][0]["_source"]["record"]
    return rec.get("digitalObjects") or []


class PdfWriter:
    """Streams one grayscale JPEG per page into a PDF, so a 500-page file never sits in memory."""

    def __init__(self, path):
        self.f = open(path, "wb")
        self.offsets, self.pages = {}, []
        self.f.write(b"%PDF-1.4\n%\xe2\xe3\xcf\xd3\n")
        # Objects 1 (catalog) and 2 (page tree) are written last; pages start at 3.
        self.next = 3

    def obj(self, n, body, stream=None):
        self.offsets[n] = self.f.tell()
        self.f.write(f"{n} 0 obj\n".encode() + body)
        if stream is not None:
            self.f.write(b"\nstream\n" + stream + b"\nendstream")
        self.f.write(b"\nendobj\n")

    def add(self, jpeg, w, h, dpi=150, colorspace="DeviceGray"):
        img, content, page = self.next, self.next + 1, self.next + 2
        self.next += 3
        pw, ph = w * 72 / dpi, h * 72 / dpi
        self.obj(img, f"<< /Type /XObject /Subtype /Image /Width {w} /Height {h} /ColorSpace /{colorspace} "
                      f"/BitsPerComponent 8 /Filter /DCTDecode /Length {len(jpeg)} >>".encode(), jpeg)
        draw = f"q {pw:.2f} 0 0 {ph:.2f} 0 0 cm /I Do Q".encode()
        self.obj(content, f"<< /Length {len(draw)} >>".encode(), draw)
        self.obj(page, f"<< /Type /Page /Parent 2 0 R /MediaBox [0 0 {pw:.2f} {ph:.2f}] "
                       f"/Resources << /XObject << /I {img} 0 R >> >> /Contents {content} 0 R >>".encode())
        self.pages.append(page)

    def close(self):
        kids = " ".join(f"{p} 0 R" for p in self.pages)
        self.obj(2, f"<< /Type /Pages /Kids [{kids}] /Count {len(self.pages)} >>".encode())
        self.obj(1, b"<< /Type /Catalog /Pages 2 0 R >>")
        xref = self.f.tell()
        n = self.next
        self.f.write(f"xref\n0 {n}\n0000000000 65535 f \n".encode())
        for i in range(1, n):
            self.f.write(f"{self.offsets[i]:010d} 00000 n \n".encode())
        self.f.write(f"trailer\n<< /Size {n} /Root 1 0 R >>\nstartxref\n{xref}\n%%EOF\n".encode())
        self.f.close()


def convert(naid, work):
    objs = objects(naid)
    raw, pages, skipped, sources, unreadable = 0, 0, 0, [], []
    out = work / f"{naid}.pdf"
    pdf = PdfWriter(out)
    try:
        for o in objs:
            url = o.get("objectUrl") or ""
            if not url.lower().endswith((".jp2", ".jpg", ".jpeg", ".tif", ".tiff", ".png")):
                skipped += 1
                continue
            b = get(url)
            raw += len(b)
            sources.append([url, len(b), hashlib.sha256(b).hexdigest()])
            try:
                im = Image.open(io.BytesIO(b))
                im.load()
            except (OSError, SyntaxError) as e:
                if not PLACEHOLDER_BAD:
                    raise
                why = "is missing" if b.lstrip()[:1] == b"<" else "is damaged"
                print(f"  {naid} page {pages + 1}: {why}: {e!r}"[:200], flush=True)
                sources[-1].append("unreadable")
                unreadable.append(pages + 1)
                im = placeholder(pages + 1, url, why)
            im = im.convert("L")
            if im.width > MAX_W:
                im = im.resize((MAX_W, round(im.height * MAX_W / im.width)))
            buf = io.BytesIO()
            im.save(buf, "JPEG", quality=60)
            pdf.add(buf.getvalue(), im.width, im.height)
            pages += 1
    finally:
        pdf.close()
    if not pages:
        out.unlink()
        return {"naid": naid, "raw": raw, "error": f"no page images ({len(objs)} objects)"}
    data = out.read_bytes()
    return {"naid": naid, "raw": raw, "file": out.name, "path": f"bluebook/{out.name}", "bytes": len(data),
            "sha256": hashlib.sha256(data).hexdigest(), "pages": pages, "skipped_objects": skipped,
            "local": str(out), "sources": sources, **({"unreadable_pages": unreadable} if unreadable else {})}


def upload(f):
    # Parallel wrangler calls can collide when the hourly sign-in token refreshes, so retry a failed put.
    for a in range(4):
        try:
            r = subprocess.run(["npx", "wrangler", "r2", "object", "put", f"{BUCKET}/{f['path']}", "--file", f["local"],
                                "--content-type", "application/pdf",
                                "--cache-control", "public, max-age=31536000, immutable", "--remote"],
                               cwd=SITE, capture_output=True, text=True, timeout=600)
        except subprocess.TimeoutExpired as e:
            r = subprocess.CompletedProcess(e.cmd, 1, "", "upload timed out after 10 minutes")
        if not r.returncode:
            break
        time.sleep(10 * (a + 1))
    if r.returncode:
        return f"upload failed: {(r.stderr or r.stdout).strip()[-200:]}"
    req = urllib.request.Request(f"{MEDIA_BASE}/{f['path']}", method="HEAD", headers={"User-Agent": UA})
    for a in range(4):
        try:
            with urllib.request.urlopen(req, timeout=60) as resp:
                n = int(resp.headers.get("Content-Length") or -1)
            return None if n == f["bytes"] else f"size mismatch after upload: {n} != {f['bytes']}"
        except OSError as e:
            err = repr(e)
            time.sleep(3 * (a + 1))
    return f"not readable after upload: {err}"


def source_list(naid):
    """Hash the official page images of a file already copied, without converting them again."""
    out = []
    for o in objects(naid):
        url = o.get("objectUrl") or ""
        if url.lower().endswith((".jp2", ".jpg", ".jpeg", ".tif", ".tiff", ".png")):
            b = get(url)
            out.append([url, len(b), hashlib.sha256(b).hexdigest()])
    return {"naid": naid, "sources": out}


def add_sources(rows):
    with SOURCES.open("a") as f:
        for r in rows:
            f.write(json.dumps({"naid": r["naid"], "pages": r["sources"]}) + "\n")


def save(manifest):
    tmp = MANIFEST.with_suffix(".tmp")
    tmp.write_text("[\n" + ",\n".join(json.dumps(m) for m in sorted(manifest, key=lambda m: m["naid"])) + "\n]\n")
    tmp.replace(MANIFEST)


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument("--limit", type=int)
    ap.add_argument("--batch-mb", type=int, default=1000)
    ap.add_argument("--workers", type=int, default=4)
    ap.add_argument("--naids", type=int, nargs="+", help="copy only these files")
    ap.add_argument("--placeholder-bad-pages", action="store_true")
    a = ap.parse_args()

    signal.signal(signal.SIGTERM, lambda *_: sys.exit(1))  # so a stopped run still clears its work folder
    manifest = json.loads(MANIFEST.read_text()) if MANIFEST.exists() else []
    done = {m["naid"] for m in manifest}
    sourced = {json.loads(l)["naid"] for l in SOURCES.read_text().splitlines()} if SOURCES.exists() else set()
    backfill = sorted(done - sourced)
    if backfill:
        print(f"listing source pages for {len(backfill)} files copied before sources were kept", flush=True)
        with ThreadPoolExecutor(a.workers) as pool:
            rows = list(pool.map(source_list, backfill))
        by = {m["naid"]: m for m in manifest}
        bad = [r["naid"] for r in rows if len(r["sources"]) != by[r["naid"]]["pages"]]
        if bad:
            raise SystemExit(f"page counts changed since these were copied: {bad}")
        add_sources(rows)
    global PLACEHOLDER_BAD
    PLACEHOLDER_BAD = a.placeholder_bad_pages
    todo = [r["naid"] for r in json.loads(RECORDS.read_text()) if r["pages"] and r["naid"] not in done
            and (not a.naids or r["naid"] in a.naids)]
    if a.limit:
        todo = todo[:a.limit]
    print(f"{len(done)} done, {len(todo)} to do", flush=True)

    work = Path(tempfile.mkdtemp(prefix="bluebook-"))
    failed, i, t0, total_raw = [], 0, time.time(), 0
    try:
        with ThreadPoolExecutor(a.workers) as pool:
            while i < len(todo):
                batch, raw, uploaded = [], 0, []
                # Convert a few records at a time until the batch has pulled about batch-mb of scans.
                while i < len(todo) and raw < a.batch_mb * 1_000_000:
                    chunk = todo[i:i + a.workers * 2]
                    i += len(chunk)
                    for naid, res in zip(chunk, pool.map(lambda n: _safe(convert, n, work), chunk)):
                        raw += res.get("raw", 0)
                        if "error" in res:
                            failed.append(res)
                            print(f"  FAIL {naid}: {res['error']}", flush=True)
                        else:
                            batch.append(res)
                for f, err in zip(batch, pool.map(upload, batch)):
                    if err:
                        failed.append({"naid": f["naid"], "error": err})
                        print(f"  FAIL {f['naid']}: {err}", flush=True)
                    else:
                        manifest.append({k: v for k, v in f.items() if k not in ("local", "raw", "sources")})
                        uploaded.append(f)
                save(manifest)
                add_sources(uploaded)
                for p in work.iterdir():
                    p.unlink()
                total_raw += raw
                rate = i / (time.time() - t0)
                print(f"batch done: {i}/{len(todo)} records, {len(manifest)} in manifest, "
                      f"{raw / 1e6:.0f} MB raw this batch, {total_raw / 1e9:.1f} GB raw total, "
                      f"{len(failed)} failed, eta {(len(todo) - i) / rate / 3600:.1f} h", flush=True)
    finally:
        shutil.rmtree(work, ignore_errors=True)
    if failed:
        (MANIFEST.parent / "bluebook_media_failed.json").write_text(json.dumps(failed, indent=1) + "\n")
    print(f"finished: {len(manifest)} in manifest, {len(failed)} failed", flush=True)


def _safe(fn, naid, work):
    try:
        return fn(naid, work)
    except Exception as e:  # one bad record must not stop a 10k-record run; it is listed as failed
        return {"naid": naid, "raw": 0, "error": repr(e)[:300]}


if __name__ == "__main__":
    main()
