#!/usr/bin/env python3
"""Copy the AARO videos listed on aaro.mil from DVIDS (the Defense Department's media service) to R2.

--meta reads each DVIDS video page for its title, description, dates taken and posted, thumbnail and MP4 link, and the MP4's
size, into site/data/site/aaro_videos.json. --fetch downloads the MP4s in batches of at most 1 GB, uploads
each to R2 under aaro/, checks the size, and deletes the local copy. usage: aaro_videos.py --meta | --fetch
"""
import hashlib, html, json, re, subprocess, sys, time, urllib.request
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parent))
import r2_put

ROOT = Path(__file__).resolve().parent.parent
SITE = ROOT / "site"
INVENTORY = ROOT / "data" / "research" / "aaro" / "aaro_inventory.jsonl"
VIDEOS = ROOT / "site" / "data" / "site" / "aaro_videos.json"
STAGE = ROOT.parent / "uap-media-staging" / "aaro-video"
UA = "UAP-records-archive/1.0 (research compilation)"
BATCH = 1 << 30
# wrangler r2 object put refuses larger files; those go through scripts/r2_put.py.
MAX_PUT = 300 << 20


def get(url, method="GET"):
    req = urllib.request.Request(url, method=method, headers={"User-Agent": UA})
    return urllib.request.urlopen(req, timeout=600)


def meta():
    out = []
    for line in INVENTORY.read_text().splitlines():
        e = json.loads(line)
        m = re.search(r"dvidshub\.net/video/(\d+)", e["url"])
        if not m:
            continue
        with get(e["url"]) as r:
            page, url = r.read().decode("utf-8", "ignore"), r.url
        og = {k: html.unescape(v).strip() for k, v in re.findall(r'<meta property="og:([a-z:]+)" content="([^"]*)"', page)}
        mp4s = sorted(set(re.findall(r'https://d34w7g4gy10iej\.cloudfront\.net/video/[^"\'\s]+\.mp4', page)))
        text = re.sub(r"\s+", " ", re.sub(r"<[^>]+>", " ", page))
        dates = {k: re.search(rf"Date {k}: (\d\d)\.(\d\d)\.(\d{{4}})", text) for k in ("Taken", "Posted")}
        dates = {k: m and f"{m.group(3)}-{m.group(1)}-{m.group(2)}" for k, m in dates.items()}
        with get(mp4s[0], "HEAD") as h:
            size = int(h.headers["Content-Length"])
        out.append({"dvids_id": m.group(1), "page_url": url, "title": og.get("title") or e["title"],
                    "description": og.get("description"), "thumbnail": og.get("image"), "mp4_url": mp4s[0],
                    "mp4_candidates": mp4s, "bytes": size, "date_taken": dates["Taken"], "date_posted": dates["Posted"],
                    "listed_on": e["listed_on"]})
        print(m.group(1), size, out[-1]["title"], flush=True)
        time.sleep(2)
    VIDEOS.write_text(json.dumps(out, indent=1, ensure_ascii=False) + "\n")
    print("total", sum(v["bytes"] for v in out))


def fetch():
    vids = json.loads(VIDEOS.read_text())
    STAGE.mkdir(parents=True, exist_ok=True)
    batch, used = [], 0
    for v in vids + [None]:
        if v and v.get("sha256"):
            continue
        if v and used + v["bytes"] <= BATCH or (v and not batch):
            batch.append(v)
            used += v["bytes"]
            continue
        for b in batch:
            path = STAGE / f"{b['dvids_id']}.mp4"
            h = hashlib.sha256()
            with get(b["mp4_url"]) as r, open(path, "wb") as f:
                for chunk in iter(lambda: r.read(1 << 20), b""):
                    h.update(chunk)
                    f.write(chunk)
            if path.stat().st_size != b["bytes"]:
                raise SystemExit(f"{path.name} is {path.stat().st_size} bytes, DVIDS said {b['bytes']}")
            if b["bytes"] > MAX_PUT:
                r2_put.put(path, f"aaro/{path.name}", "video/mp4", "public, max-age=31536000, immutable")
            else:
                subprocess.run(["npx", "wrangler", "r2", "object", "put", f"uap-records-media/aaro/{path.name}",
                                "--file", str(path), "--content-type", "video/mp4",
                                "--cache-control", "public, max-age=31536000, immutable", "--remote"],
                               cwd=SITE, check=True, capture_output=True, timeout=1800)
            with get(f"https://media.thedisclosureproblem.com/aaro/{path.name}", "HEAD") as r:
                if int(r.headers["Content-Length"]) != b["bytes"]:
                    raise SystemExit(f"{path.name} size mismatch after upload")
            path.unlink()
            b["sha256"], b["path"] = h.hexdigest(), f"aaro/{path.name}"
            VIDEOS.write_text(json.dumps(vids, indent=1, ensure_ascii=False) + "\n")
            print("uploaded", path.name, b["bytes"], flush=True)
        batch, used = ([v], v["bytes"]) if v else ([], 0)
    STAGE.rmdir()


if __name__ == "__main__":
    meta() if "--meta" in sys.argv else fetch() if "--fetch" in sys.argv else sys.exit(__doc__)
