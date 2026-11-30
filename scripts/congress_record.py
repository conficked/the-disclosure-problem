"""Congressional Record items on UAP, from govinfo.gov, as text files for the site.

Usage: python3 -I scripts/congress_record.py <raw_dir> <search.json> <out_dir> <manifest.json>

<raw_dir> holds each granule's govinfo HTML (<granuleId>.htm); <search.json> is the govinfo search response
that listed them. Short items are kept whole. Long ones (whole bills, explanatory statements, a day's floor
proceedings) keep only the sections that discuss UAP, with "[…]" where text was left out; the manifest marks
those as excerpts and links the full item. Schedule notices, bill-title lists, amendment roll-ups that
repeat a separately printed amendment, and items whose only mention is a table of contents are skipped.
Identical texts printed again later are kept once, with the later printings listed.
"""
import hashlib, html, json, re, sys
from pathlib import Path

HIT = re.compile(r"\bUAPs?\b|unidentified (?:anomalous|aerial) phenomen|Anomaly Resolution Office", re.I)
TOC = re.compile(r"^\s*(Sec\.\s+\d+\.|TITLE\s+[A-Z]+--|Subtitle\s+[A-Z]--)")
HEADING = re.compile(r"\n\n\n {5,}(\S[^\n]*)\n")
SKIP_TITLES = ("Daily Digest", "TEXT OF AMENDMENTS", "PUBLIC BILLS AND RESOLUTIONS", "Constitutional Authority")
WHOLE_UNDER = 120_000
SECTION_CAP = 40_000
WINDOW = 3


def text_of(path):
    raw = path.read_text(encoding="utf-8", errors="replace")
    m = re.search(r"<pre>(.*)</pre>", raw, re.S)
    t = html.unescape(re.sub(r"<[^>]+>", "", m.group(1) if m else raw))
    return t.replace("\r", "").strip("\n") + "\n"


def real_hits(t):
    return [m for m in HIT.finditer(t) if not TOC.match(t[t.rfind("\n", 0, m.start()) + 1:])]


def paragraphs(t):
    return re.split(r"\n(?=  \S)|\n\n+", t)


def window(section):
    paras = paragraphs(section)
    keep = set()
    for i, p in enumerate(paras):
        if real_hits(p):
            keep.update(range(max(0, i - WINDOW), min(len(paras), i + WINDOW + 1)))
    out, last = [], -1
    for i in sorted(keep):
        if last >= 0 and i != last + 1:
            out.append("[…]")
        out.append(paras[i].strip("\n"))
        last = i
    if out and min(keep) > 0:
        out.insert(0, "[…]")
    if out and max(keep) < len(paras) - 1:
        out.append("[…]")
    return "\n\n".join(out)


def excerpt(t):
    cuts = [0] + [m.start() for m in HEADING.finditer(t)] + [len(t)]
    parts, headings, gap = [], [], False
    for a, b in zip(cuts, cuts[1:]):
        sec = t[a:b]
        if not real_hits(sec):
            gap = True
            continue
        if parts or a > 0:
            parts.append("[…]") if gap or a > 0 else None
        h = HEADING.match(t, a)
        if h:
            headings.append(h.group(1).strip())
        parts.append(sec.strip("\n") if len(sec) <= SECTION_CAP else window(sec))
        gap = False
    if gap:
        parts.append("[…]")
    body = "\n\n".join(p for p in parts if p)
    return re.sub(r"(\[…\]\s*)+", "[…]\n\n", body).strip() + "\n", headings


def chamber(granule):
    page = granule.split("-Pg")[1][:1]
    return {"S": "Senate", "H": "House", "E": "Extensions of Remarks"}.get(page, page)


def main(raw_dir, search, out_dir, manifest):
    raw_dir, out_dir = Path(raw_dir), Path(out_dir)
    out_dir.mkdir(parents=True, exist_ok=True)
    results = json.loads(Path(search).read_text())["results"]
    seen, items = {}, []
    for r in sorted(results, key=lambda r: (r["dateIssued"], r["granuleId"])):
        g, title = r["granuleId"], r["title"].strip()
        if title.startswith(SKIP_TITLES):
            continue
        t = text_of(raw_dir / f"{g}.htm")
        hits = real_hits(t)
        if not hits:
            continue
        whole = len(t) < WHOLE_UNDER
        body, headings = (t, [h.group(1).strip() for h in HEADING.finditer(t)
                              if real_hits(t[h.start():h.start() + 4000])][:1]) if whole else excerpt(t)
        key = hashlib.sha256(re.sub(r"\s+", " ", body).encode()).hexdigest()
        if key in seen:
            seen[key]["also_printed"].append({"granule": g, "date": r["dateIssued"], "title": title})
            continue
        page = g.split("-Pg")[1]
        pkg = "-".join(g.split("-")[:4])
        heading = next((h for h in headings if HIT.search(h) or "Disclosure" in h), None)
        name = f"crec-{r['dateIssued']}-{page.lower()}.txt"
        data = body.encode("utf-8")
        (out_dir / name).write_bytes(data)
        item = {
            "granule": g, "date": r["dateIssued"], "chamber": chamber(g), "page": page,
            "granule_title": title, "heading": heading,
            "excerpt": not whole, "mentions": len(hits),
            "slug": name[:-4], "file": name, "path": f"crec/{name}", "bytes": len(data),
            "sha256": hashlib.sha256(data).hexdigest(),
            "url": f"https://www.govinfo.gov/app/details/{pkg}/{g}",
            "html_url": f"https://www.govinfo.gov/content/pkg/{pkg}/html/{g}.htm",
            "pdf_url": f"https://www.govinfo.gov/content/pkg/{pkg}/pdf/{g}.pdf",
            "also_printed": [],
        }
        seen[key] = item
        items.append(item)
    Path(manifest).write_text(json.dumps(items, indent=1, ensure_ascii=False) + "\n")
    print(f"{len(items)} items, {sum(i['bytes'] for i in items)} bytes, {sum(i['excerpt'] for i in items)} excerpts, "
          f"{sum(len(i['also_printed']) for i in items)} reprints folded")


if __name__ == "__main__":
    main(*sys.argv[1:5])
