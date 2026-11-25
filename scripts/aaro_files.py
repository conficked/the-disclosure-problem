#!/usr/bin/env python3
"""Stage AARO's published PDFs from Internet Archive captures, for hosting on the site.

aaro.mil and media.defense.gov refuse requests from this network (Akamai 403), so each PDF in
data/research/aaro/inventory.jsonl comes from the most recent Internet Archive capture of its official URL
and must match that capture's SHA-1 digest. Hearing transcripts are skipped (the site has them from GPO).
Writes uap-media-staging/aaro/fetched.json. --upload then skips the six documents the National Archives' copy
already has, writes site/data/site/aaro_media.json and the "aaro" entries in ocr_text.jsonl (tesseract for
scans with no text layer), copies each PDF to R2 under aaro/, checks its size and deletes the staging folder.
usage: aaro_files.py [--upload]
"""
import base64, hashlib, json, shutil, subprocess, sys, tempfile, time, urllib.parse, urllib.request
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
INVENTORY = ROOT / "data" / "research" / "aaro" / "aaro_inventory.jsonl"
STAGE = ROOT.parent / "uap-media-staging" / "aaro"
UA = "UAP-records-archive/1.0 (research compilation)"
SKIP = ("docs.house.gov", "armed-services.senate.gov")
SITE = ROOT / "site"
MANIFEST = SITE / "data" / "site" / "aaro_media.json"
TEXT = SITE / "data" / "site" / "ocr_text.jsonl"
# Same documents as National Archives records already on the site (checked by title and text).
HELD_AT_NARA = {
    "AARO Historical Record Report Volume 1 (2024)": "nara-330uap000005-released",
    "FY23 Consolidated Annual Report on UAP (Unclassified)": "nara-576uap0021",
    "FY24 Consolidated Annual Report on UAP": "nara-576uap0026",
    "2022 ODNI Annual Report on UAP (unclassified)": "nara-naid-493495782",
    "2021 ODNI Preliminary Assessment on UAP": "nara-576uap0003",
    "AARO SAPCO/CAPCO Memos on AARO Authorities": "nara-330uap000006-redacted",
}


def get(url, timeout=300):
    for attempt in range(4):
        try:
            with urllib.request.urlopen(urllib.request.Request(url, headers={"User-Agent": UA}), timeout=timeout) as r:
                return r.read()
        except Exception:
            if attempt == 3:
                raise
            time.sleep(10 * (attempt + 1))


def capture(url):
    q = urllib.parse.urlencode({"url": url, "output": "json", "filter": "statuscode:200", "limit": "-5"})
    rows = json.loads(get(f"https://web.archive.org/cdx/search/cdx?{q}") or b"[]")[1:]
    rows = [r for r in rows if "pdf" in r[3].lower()]
    return (rows[-1][1], rows[-1][2], rows[-1][5]) if rows else None


def main():
    STAGE.mkdir(parents=True, exist_ok=True)
    done = json.loads((STAGE / "fetched.json").read_text()) if (STAGE / "fetched.json").exists() else {}
    for line in INVENTORY.read_text().splitlines():
        e = json.loads(line)
        if e["type"] != "pdf" or any(h in e["url"] for h in SKIP) or e["url"] in done:
            continue
        cap = capture(e["url"])
        time.sleep(2)
        if not cap:
            done[e["url"]] = {"title": e["title"], "missing": "no Internet Archive capture"}
            print("NO CAPTURE", e["url"], flush=True)
            continue
        ts, original, digest = cap
        data = get(f"https://web.archive.org/web/{ts}id_/{original}")
        time.sleep(3)
        if base64.b32encode(hashlib.sha1(data).digest()).decode() != digest:
            done[e["url"]] = {"title": e["title"], "missing": f"capture {ts} does not match its digest"}
            print("BAD DIGEST", e["url"], flush=True)
            continue
        name = urllib.parse.unquote(original.rsplit("/", 1)[-1]).replace(" ", "_")
        (STAGE / name).write_bytes(data)
        done[e["url"]] = {"title": e["title"], "date": e.get("date"), "file": name, "capture": ts, "original": original,
                          "bytes": len(data), "sha256": hashlib.sha256(data).hexdigest(), "listed_on": e["listed_on"]}
        print(len(data), name, flush=True)
        (STAGE / "fetched.json").write_text(json.dumps(done, indent=1))
    (STAGE / "fetched.json").write_text(json.dumps(done, indent=1))


def pages_of(path):
    info = subprocess.run(["pdfinfo", str(path)], capture_output=True, text=True).stdout
    return int(next(l.split()[-1] for l in info.splitlines() if l.startswith("Pages:")))


def text_of(path, pages):
    text = subprocess.run(["pdftotext", str(path), "-"], capture_output=True, text=True).stdout
    if len(text.strip()) >= 200 * pages:
        return text, "text layer in AARO's PDF"
    with tempfile.TemporaryDirectory() as tmp:
        subprocess.run(["pdftoppm", "-r", "300", "-gray", "-png", str(path), f"{tmp}/p"], check=True)
        imgs = sorted(Path(tmp).glob("p*.png"))
        return "\f".join(subprocess.run(["tesseract", str(i), "-", "--psm", "1"], capture_output=True, text=True).stdout
                         for i in imgs), "tesseract"


def upload():
    import urllib.request as ur
    fetched = json.loads((STAGE / "fetched.json").read_text())
    out, texts = [], []
    for url, v in fetched.items():
        if "file" not in v or v["title"] in HELD_AT_NARA:
            continue
        path = STAGE / v["file"]
        pages = pages_of(path)
        text, engine = text_of(path, pages)
        out.append({**v, "url": url, "pages": pages, "path": f"aaro/{v['file']}",
                    "archive_url": f"https://web.archive.org/web/{v['capture']}/{v['original']}"})
        texts.append({"source": "aaro", "name": v["file"], "sha256": v["sha256"], "pages": pages, "engine": engine, "text": text})
        print(engine[:9], pages, v["file"], flush=True)
    MANIFEST.write_text(json.dumps(out, indent=1, ensure_ascii=False) + "\n")
    kept = [l for l in TEXT.read_text().splitlines() if json.loads(l)["source"] != "aaro"]
    TEXT.write_text("\n".join(kept + [json.dumps(t, ensure_ascii=False) for t in texts]) + "\n")
    for f in out:
        subprocess.run(["npx", "wrangler", "r2", "object", "put", f"uap-records-media/{f['path']}",
                        "--file", str(STAGE / f["file"]), "--content-type", "application/pdf",
                        "--cache-control", "public, max-age=31536000, immutable", "--remote"],
                       cwd=SITE, check=True, capture_output=True, timeout=900)
        req = ur.Request(f"https://media.thedisclosureproblem.com/{urllib.parse.quote(f['path'])}", method="HEAD",
                         headers={"User-Agent": UA})
        with ur.urlopen(req, timeout=60) as resp:
            if int(resp.headers["Content-Length"]) != f["bytes"]:
                raise SystemExit(f"{f['path']} size mismatch after upload")
        print("uploaded", f["path"], flush=True)
    shutil.rmtree(STAGE)


if __name__ == "__main__":
    upload() if "--upload" in sys.argv else main()
