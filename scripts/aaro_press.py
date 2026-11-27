#!/usr/bin/env python3
"""Copy the press releases, briefing transcripts and news stories that AARO lists on its Congressional
and Press Products page, plus Tim Phillips's biography, from Internet Archive captures.

defense.gov and aaro.mil refuse scripted requests, so each page comes from its latest status-200
capture and is checked against the capture's SHA-1 digest. These are U.S. government works. Each web
page's headline and article text are kept as a plain-text file (the page furniture is dropped); the
biography is a PDF kept as is. With --upload, files go to R2 under aaro/press/ and their sizes are
checked. Writes site/data/site/aaro_press.json and the "aaro-press" entries in ocr_text.jsonl.
usage: aaro_press.py [--upload]
"""
import base64, gzip, hashlib, html, json, re, subprocess, sys, time, urllib.parse, urllib.request
from html.parser import HTMLParser
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
SITE = ROOT / "site"
INVENTORY = ROOT / "data" / "research" / "aaro" / "aaro_inventory.jsonl"
OUT = SITE / "data" / "site" / "aaro_press.json"
TEXT = SITE / "data" / "site" / "ocr_text.jsonl"
STAGE = ROOT.parent / "uap-media-staging" / "aaro-press"
UA = "UAP-records-archive/1.0 (research compilation)"
# The 2024 deputy-director biography was never captured; the December 2023 acting-director one was.
PHILLIPS = {"title": "Timothy Phillips Biography, Acting Director (December 2023)", "type": "pdf", "date": "2023-12",
            "url": "https://www.aaro.mil/Portals/136/PDFs/Phillips_Timothy_Bio-DEC%202023-(Acting_Director_Ver)_508.pdf",
            "listed_on": "https://www.aaro.mil/About-AARO/"}


def get(url):
    for attempt in range(4):
        try:
            with urllib.request.urlopen(urllib.request.Request(url, headers={"User-Agent": UA}), timeout=300) as r:
                return r.read()
        except Exception:
            if attempt == 3:
                raise
            time.sleep(10 * (attempt + 1))


def capture(url):
    q = urllib.parse.urlencode({"url": url, "output": "json", "filter": "statuscode:200", "limit": "-5"})
    rows = json.loads(get(f"https://web.archive.org/cdx/search/cdx?{q}") or b"[]")[1:]
    return (rows[-1][1], rows[-1][2], rows[-1][5]) if rows else None


class Article(HTMLParser):
    """The headline (h1.maintitle) and the text of div.body, with paragraph breaks."""
    BREAK = {"p", "br", "li", "h2", "h3", "h4", "tr", "div"}

    def __init__(self):
        super().__init__()
        self.title, self.parts, self.in_title, self.depth = [], [], False, 0

    def handle_starttag(self, tag, attrs):
        cls = dict(attrs).get("class") or ""
        if tag == "h1" and "maintitle" in cls.split():
            self.in_title = True
        if self.depth:
            if tag == "div":
                self.depth += 1
            if tag in self.BREAK:
                self.parts.append("\n")
        elif tag == "div" and "body" in cls.split():
            self.depth = 1

    def handle_endtag(self, tag):
        if tag == "h1":
            self.in_title = False
        if self.depth and tag == "div":
            self.depth -= 1
        if self.depth and tag in self.BREAK:
            self.parts.append("\n")

    def handle_data(self, data):
        if self.in_title:
            self.title.append(data)
        elif self.depth:
            self.parts.append(data)


def article_text(raw):
    # Some captures keep the server's gzip encoding; the digest covers those raw bytes.
    if raw[:2] == b"\x1f\x8b":
        raw = gzip.decompress(raw)
    a = Article()
    a.feed(raw.decode("utf-8", "replace"))
    title = " ".join("".join(a.title).split())
    lines = [" ".join(l.split()) for l in html.unescape("".join(a.parts)).replace("\xa0", " ").split("\n")]
    body = "\n\n".join(l for l in lines if l)
    return title, body


def slug_of(e):
    m = re.search(r"/Article/(\d+)/", e["url"])
    return f"aaro-press-{m[1]}" if m else "aaro-phillips-bio-2023-12"


def main():
    STAGE.mkdir(parents=True, exist_ok=True)
    entries = [json.loads(l) for l in INVENTORY.read_text().splitlines()]
    entries = [e for e in entries if e["type"] == "page"] + [PHILLIPS]
    out, texts = [], []
    for e in entries:
        cap = capture(e["url"])
        time.sleep(2)
        if not cap:
            print("NO CAPTURE", e["url"], flush=True)
            continue
        ts, original, digest = cap
        raw = get(f"https://web.archive.org/web/{ts}id_/{original}")
        time.sleep(3)
        if base64.b32encode(hashlib.sha1(raw).digest()).decode() != digest:
            print("BAD DIGEST", e["url"], flush=True)
            continue
        slug = slug_of(e)
        if e["type"] == "pdf":
            name, data = f"{slug}.pdf", raw
            text = subprocess.run(["pdftotext", "-layout", "-", "-"], input=raw, capture_output=True).stdout.decode()
            engine, pages = "pdftotext", max(1, text.count("\f"))
        else:
            title, body = article_text(raw)
            if len(body) < 200:
                print("NO ARTICLE TEXT", e["url"], flush=True)
                continue
            text = (f"{title}\n\n{body}\n\n---\nSource: {e['url']}\n"
                    f"Copied from the Internet Archive capture of {ts[:4]}-{ts[4:6]}-{ts[6:8]}; headline and article text only.\n")
            name, data = f"{slug}.txt", text.encode()
            engine, pages = "web page", 1
        (STAGE / name).write_bytes(data)
        sha = hashlib.sha256(data).hexdigest()
        out.append({"slug": slug, "title": e["title"], "date": e["date"], "kind": e["type"], "url": e["url"],
                    "listed_on": e["listed_on"], "capture": ts, "file": name, "path": f"aaro/press/{name}",
                    "bytes": len(data), "sha256": sha})
        texts.append({"source": "aaro-press", "name": name, "sha256": sha, "pages": pages, "engine": engine,
                      "text": text.rstrip("\f")})
        print(len(data), name, flush=True)
    OUT.write_text(json.dumps(out, indent=1, ensure_ascii=False) + "\n")
    kept = [l for l in TEXT.read_text().splitlines() if json.loads(l)["source"] != "aaro-press"]
    TEXT.write_text("\n".join(kept + [json.dumps(t, ensure_ascii=False) for t in texts]) + "\n")

    if "--upload" in sys.argv:
        for f in out:
            ctype = "application/pdf" if f["file"].endswith(".pdf") else "text/plain; charset=utf-8"
            subprocess.run(["npx", "wrangler", "r2", "object", "put", f"uap-records-media/{f['path']}", "--file",
                            str(STAGE / f["file"]), "--content-type", ctype,
                            "--cache-control", "public, max-age=31536000, immutable", "--remote"],
                           cwd=SITE, check=True, capture_output=True, timeout=600)
            req = urllib.request.Request(f"https://media.thedisclosureproblem.com/{f['path']}", method="HEAD",
                                         headers={"User-Agent": UA})
            with urllib.request.urlopen(req, timeout=60) as r:
                if int(r.headers["Content-Length"]) != f["bytes"]:
                    raise SystemExit(f"{f['path']} size mismatch after upload")
            print("uploaded", f["path"], flush=True)


if __name__ == "__main__":
    main()
