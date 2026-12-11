#!/usr/bin/env python3
"""Give hosted Blue Book PDFs a balanced page tree, so pdf.js can open page 1 without reading every page.

bluebook_scans.py wrote one flat /Kids array, and each page object sits after its image. pdf.js looks up
the last page on open, which walks that array and fetches every page object: about 17 MB of range
requests for a 255-page file. This appends an incremental update (a new page tree of fan-out 4 and a new
catalog). Every original byte stays as it was. Objects of 5 MiB and up are rewritten in R2 with a
server-side copy of the original as part 1 and the update as part 2; smaller ones are re-uploaded whole.

Each object is streamed once to check its recorded sha256 and to hash the new file; nothing is written to
disk. Resumable: entries marked "pagetree" in bluebook_media.json are skipped.
usage: bluebook_pagetree.py [--min-pages N] [--limit N] [--naids a,b] [--key-prefix test/]
"""
import hashlib, json, re, sys, urllib.request
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parent))
from r2_put import request

MEDIA = Path(__file__).resolve().parent.parent / "site" / "data" / "site" / "bluebook_media.json"
PUBLIC = "https://media.thedisclosureproblem.com/"
BRANCH = 4
MIN_PART = 5 << 20
CACHE = "public, max-age=31536000, immutable"


def build_update(tail, total):
    trailer = tail[tail.rfind(b"trailer"):]
    if b"/Prev" in trailer:
        raise ValueError("already has an incremental update")
    old_xref = int(re.search(rb"startxref\s+(\d+)\s+%%EOF\s*$", tail).group(1))
    size = int(re.search(rb"/Size (\d+)", trailer).group(1))
    k = re.search(rb"\n2 0 obj\n<< /Type /Pages /Kids \[([0-9 R]*)\] /Count (\d+) >>", tail)
    kids = [int(x) for x in re.findall(rb"(\d+) 0 R", k.group(1))]
    if len(kids) != int(k.group(2)):
        raise ValueError("page count mismatch")
    nxt, nodes, level = size, {}, [(r, 1) for r in kids]
    while len(level) > BRANCH:
        up = []
        for i in range(0, len(level), BRANCH):
            grp = level[i:i + BRANCH]
            nodes[nxt] = grp
            up.append((nxt, sum(c for _, c in grp)))
            nxt += 1
        level = up
    root = nxt
    nodes[root] = level
    nxt += 1
    parent = {r: n for n, grp in nodes.items() for r, _ in grp if r in nodes}
    out, offs = bytearray(b"\n"), {}

    def put(n, body):
        offs[n] = total + len(out)
        out.extend(f"{n} 0 obj\n".encode() + body + b"\nendobj\n")

    for n in sorted(nodes):
        grp = nodes[n]
        par = f" /Parent {parent[n]} 0 R" if n in parent else ""
        put(n, f"<< /Type /Pages{par} /Kids [{' '.join(f'{r} 0 R' for r, _ in grp)}] "
               f"/Count {sum(c for _, c in grp)} >>".encode())
    put(1, f"<< /Type /Catalog /Pages {root} 0 R >>".encode())
    xref = total + len(out)
    out.extend(b"xref\n1 1\n" + f"{offs[1]:010d} 00000 n \n".encode() + f"{size} {nxt - size}\n".encode())
    out.extend(b"".join(f"{offs[n]:010d} 00000 n \n".encode() for n in range(size, nxt)))
    out.extend(f"trailer\n<< /Size {nxt} /Root 1 0 R /Prev {old_xref} >>\nstartxref\n{xref}\n%%EOF\n".encode())
    return bytes(out)


def stream(key, keep_all):
    """Hash the object, keep its tail (or all of it when small) in memory."""
    h, tail, whole = hashlib.sha256(), bytearray(), bytearray()
    with urllib.request.urlopen(urllib.request.Request(PUBLIC + key, headers={"Cache-Control": "no-cache", "User-Agent": "tdp-maintenance/1.0"}),
                                timeout=900) as r:
        for chunk in iter(lambda: r.read(1 << 20), b""):
            h.update(chunk)
            if keep_all:
                whole.extend(chunk)
            tail = (tail + chunk)[-(4 << 20):]
    return h, bytes(tail), bytes(whole)


def patch(item, key):
    size = item["bytes"]
    small = size < MIN_PART
    h, tail, whole = stream(key, small)
    if h.hexdigest() != item["sha256"]:
        raise ValueError(f"{key}: sha256 differs from the manifest")
    upd = build_update(tail, size)
    h.update(upd)
    meta = {"content-type": "application/pdf", "cache-control": CACHE}
    if small:
        request("PUT", key, body=whole + upd, headers=meta)
    else:
        body, _ = request("POST", key, {"uploads": ""}, headers=meta)
        uid = re.search(rb"<UploadId>([^<]+)</UploadId>", body).group(1).decode()
        try:
            body, _ = request("PUT", key, {"partNumber": 1, "uploadId": uid},
                              headers={"x-amz-copy-source": f"/uap-records-media/{key}"})
            e1 = re.search(rb"<ETag>([^<]+)</ETag>", body).group(1).decode().replace("&quot;", '"')
            _, hd = request("PUT", key, {"partNumber": 2, "uploadId": uid}, upd)
            xml = (f"<CompleteMultipartUpload><Part><PartNumber>1</PartNumber><ETag>{e1}</ETag></Part>"
                   f"<Part><PartNumber>2</PartNumber><ETag>{hd['ETag']}</ETag></Part></CompleteMultipartUpload>")
            request("POST", key, {"uploadId": uid}, xml.encode(), {"content-type": "application/xml"})
        except BaseException:
            request("DELETE", key, {"uploadId": uid})
            raise
    _, hd = request("HEAD", key)
    if int(hd["Content-Length"]) != size + len(upd):
        raise ValueError(f"{key}: size after update is {hd['Content-Length']}, expected {size + len(upd)}")
    return size + len(upd), h.hexdigest()


def save(items):
    MEDIA.write_text("[\n" + ",\n".join(json.dumps(i) for i in items) + "\n]\n")


def main():
    args = sys.argv[1:]
    opt = lambda n, d=None: args[args.index(n) + 1] if n in args else d
    min_pages, limit, prefix = int(opt("--min-pages", 16)), int(opt("--limit", 10 ** 9)), opt("--key-prefix")
    naids = {int(x) for x in opt("--naids", "").split(",") if x}
    items = json.loads(MEDIA.read_text())
    todo = [i for i in items if i["pages"] > min_pages and not i.get("pagetree") and (not naids or i["naid"] in naids)]
    done = 0
    for item in todo[:limit]:
        key = (prefix or "") + item["path"]
        try:
            nbytes, sha = patch(item, key)
        except Exception as e:
            print("FAIL", item["naid"], e, flush=True)
            continue
        if prefix:
            print("test", key, nbytes, sha, flush=True)
            continue
        item.update(bytes=nbytes, sha256=sha, pagetree=True)
        done += 1
        if done % 20 == 0:
            save(items)
        print("ok", item["naid"], nbytes, flush=True)
    if not prefix:
        save(items)
    print("patched", done, "of", len(todo[:limit]))


if __name__ == "__main__":
    main()
