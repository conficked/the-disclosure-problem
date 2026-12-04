#!/usr/bin/env python3
"""Official UAP files from governments outside the U.S. and from the U.S. NRC, as published, for the site.

Hermes saved the Chile (DGAC/SEFAA), Argentina (Fuerza Aérea CIAE) and NRC files from a browser session into
uap-media-staging/hermes-drop/<source>/ with a manifest (URL, size, SHA-256, reuse wording). Italy's and
Denmark's files were listed there and fetched afterwards from the same URLs; Spain's come from Internet Archive
captures of the Defence Ministry's virtual library (spain-ea/wayback.json) while it is offline. chile-cefaa-extra
holds 36 SEFAA analysis reports linked from its monthly posts that the browser run missed, fetched by script. Files are kept
byte for byte. Search text is each PDF's own text layer, or tesseract where a PDF has none.
Writes site/data/site/foreign_gov_media.json and the matching entries in ocr_text.jsonl.
usage: foreign_gov.py [--fetch-spain | --upload]
"""
import hashlib, json, os, re, subprocess, sys, tempfile
from concurrent.futures import ThreadPoolExecutor
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
SITE = ROOT / "site"
DROP = ROOT.parent / "uap-media-staging" / "hermes-drop"
MANIFEST = SITE / "data" / "site" / "foreign_gov_media.json"
TEXT = SITE / "data" / "site" / "ocr_text.jsonl"
UA = "UAP-records-archive/1.0 (research compilation)"

# A SpaceX statement SEFAA re-posted (third-party, outside DGAC's reuse grant), a 2016 magazine interview the
# Spanish library files with the UFO cases (not a case file, and its rights aren't stated), and two NRC event pages
# Hermes kept only to show its keyword sweep found no drone reports.
SKIP = {"Commitment-to-Space-Sustainability.pdf", "bvd-ovni-102390.pdf", "EN-55819_20220329.html", "EN-56507_20230504.html"}

MONTHS = {m: i for i, m in enumerate(["enero", "febrero", "marzo", "abril", "mayo", "junio", "julio", "agosto",
                                      "septiembre", "octubre", "noviembre", "diciembre"], 1)}
ES_DATE = re.compile(r"(\d{1,2})\s+de\s+(" + "|".join(MONTHS) + r")\s+(?:de|del)\s+(\d{4})", re.I)
OUTCOME = {"resuelto": "resolved", "cerrado": "closed", "explicado": "explained", "posiblemente": "possibly explained",
           "probablemente": "probably explained", "relato": "account only", "falso": "false report",
           "extranjero": "outside Chile", "no concluyente": "inconclusive"}


def pdf_text(path):
    t = subprocess.run(["pdftotext", "-q", "-layout", str(path), "-"], capture_output=True, text=True).stdout
    if len(re.sub(r"\s", "", t)) >= 40 * max(1, t.count("\f")):
        return t, "text layer in the official PDF"
    with tempfile.TemporaryDirectory() as tmp:
        subprocess.run(["pdftoppm", "-r", "300", "-gray", "-png", str(path), f"{tmp}/p"], check=True)
        pages = [subprocess.run(["tesseract", str(p), "-", "--psm", "1", "-l", LANG.get(path.parent.name, "eng")],
                                capture_output=True, text=True).stdout for p in sorted(Path(tmp).glob("p-*.png"))]
    return "\f".join(pages) + "\f", "tesseract"


LANG = {"italy-am": "ita+eng", "denmark-forsvaret": "dan+eng", "spain-ea": "spa"}


LABEL = re.compile(r"^(Caso|Fecha|Reporte|Resoluci[oó]n|Lugar|Regi[oó]n|Clasificaci[oó]n|Resumen|Descripci[oó]n|de usuario)\b", re.I)


def field(text, label):
    m = re.search(r"(?mi)^\s*" + label + r"\s*:[ \t]*(.*)$", text)
    if not m:
        return None
    lines = [m[1]] + text[m.end():].split("\n")[:4]
    rest = [l.strip() for l in lines if l.strip()]
    v = rest[0] if rest else ""
    if re.search(r"\s(y|de|del)$", v) and len(rest) > 1:
        v += " " + rest[1]
    v = re.split(r"\s+\S+:\s", v)[0].strip(" .|")
    return v if v and not LABEL.match(v) and not v.endswith(":") and len(v) < 80 else None


def es_date(s):
    m = ES_DATE.search(s or "")
    return f"{int(m[3]):04d}-{MONTHS[m[2].lower()]:02d}-{int(m[1]):02d}" if m else None


def chile(e, text):
    num = e["item_id"] or "-".join(re.findall(r"NN-(\d{4})-", e["saved_as"]))
    report = e["saved_as"].lower().startswith("informe")
    head = text[:3000]
    # Two layouts: the case-sheet form (Lugar / Región / Clasificación / Resumen) and the report form
    # (Fecha: … / Testigos / Descripción), which SEFAA also used for some case sheets.
    form = bool(re.search(r"(?mi)^\s*Lugar\s*:", head))
    place, region, outcome = (field(head, r"Lugar"), field(head, r"Regi[oó]n"), field(head, r"Clasificaci[oó]n")) if form else (None, None, None)
    stated = field(head, r"Fecha") or ""
    year_only = re.fullmatch(r"(\d{4})", stated.strip(" ."))
    seen = es_date(head.split("Resumen", 1)[-1][:600]) if form else es_date(stated) or (year_only[1] if year_only else None)
    if not form:
        story = re.sub(r"\s+", " ", head.split("Descripci", 1)[-1][:900])
        reg = re.search(r"Regi[oó]n (?:de(?:l)? |de la )?([A-ZÁÉÍÓÚÑ][\wÁÉÍÓÚÑáéíóúñ' ]{2,30}?)(?=[.,;)]| y | en )", story)
        town = re.search(r"\bdesde (?:la (?:ciudad|comuna|localidad) de |el (?:sector|cerro|balneario) (?:de )?|la playa (?:de )?)?"
                         r"([A-ZÁÉÍÓÚÑ][\wÁÉÍÓÚÑáéíóúñ' ]{2,35}?),[^.]{0,60}?Regi[oó]n", story)
        region = reg[1].strip() if reg else None
        place = town[1].strip() if town else None
    reported = e["date_on_page"]
    if seen and reported and seen > reported:
        seen = None
    where = ", ".join(x for x in (place, region) if x)
    what = "analysis report" if report else "case sheet"
    label = f"case {num}" if "-" not in num else "cases " + " and ".join(num.split("-"))
    title = chile_title(label, where, what)
    out = OUTCOME.get((outcome or "").lower().rstrip("."))
    desc = (f"{'Analysis report' if report else 'Case sheet'} for {label} of Chile's civil aviation authority (DGAC), "
            f"published by its anomalous aerial phenomena section SEFAA (formerly CEFAA), in Spanish."
            + (f" Reported to SEFAA on {reported}." if reported else "")
            + (f" SEFAA's classification: {outcome.rstrip('.')} ({out})." if out else "")
            + " Witnesses are named by initials only. Fuente: Dirección General de Aeronáutica Civil, www.dgac.gob.cl.")
    return dict(key=f"SEFAA-{num}-{'informe' if report else 'caso'}", slug=f"chile-sefaa-{num}{'-informe' if report else ''}",
                title=title, date=seen, location=where or None, release_date=None, description=desc,
                collection="chile-sefaa", agency="Dirección General de Aeronáutica Civil (DGAC), Chile: SEFAA",
                source_kind="dgac-sefaa", _case=(num, label, what))


def chile_title(label, where, what):
    return f"Chile SEFAA {label}: {where}" if where else f"Chile SEFAA {label}: {what}"


def share_case_details(items):
    """A case's sheet and analysis report describe the same sighting; each fills in the place or date the other lacks."""
    by = {}
    for i in items:
        if "_case" in i:
            by.setdefault(i["_case"][0], []).append(i)
    for group in by.values():
        place = next((i["location"] for i in group if i["location"]), None)
        date = max((i["date"] for i in group if i["date"]), key=len, default=None)
        for i in group:
            num, label, what = i.pop("_case")
            i["location"] = i["location"] or place
            if date and (not i["date"] or len(date) > len(i["date"])):
                i["date"] = date
            i["title"] = chile_title(label, i["location"], what)


def argentina(e, text):
    stem = e["saved_as"].rsplit(".", 1)[0]
    year = re.search(r"(20\d\d)", e["page_title"])
    if year and "Informe" in e["page_title"]:
        y = year[1]
        body = "CEFAe" if int(y) < 2019 else "CIAE"
        title = f"Argentine Air Force {body} report: cases resolved in {y}"
        desc = (f"The Argentine Air Force's yearly report of UAP cases it analysed and resolved in {y}, from its "
                f"{'Comisión de Estudio de Fenómenos Aeroespaciales (CEFAe)' if body == 'CEFAe' else 'Centro de Investigación Aeroespacial (CIAE, formerly CEFAe)'}, in Spanish.")
        date = y
    elif "testigos" in stem:
        title, date = "Argentine Air Force CIAE: comments from witnesses", None
        desc = "Witnesses' comments on the CIAE's answers to their reports, as published by the Argentine Air Force, in Spanish."
    else:
        title, date = "Argentine Air Force CIAE: members and advisers (August 2026)", "2026-08"
        desc = "The CIAE's list of internal and external members and advisers as of August 2026, in Spanish."
    return dict(key=f"CIAE-{stem}", slug="argentina-ciae-" + re.sub(r"[^a-z0-9]+", "-", stem.lower()).strip("-"),
                title=title, date=date, location=None, release_date=None,
                description=desc + " Published on argentina.gob.ar under CC BY 4.0.",
                collection="argentina-ciae", agency="Fuerza Aérea Argentina: CIAE (formerly CEFAe)",
                source_kind="argentina-gob")


def nrc(e, text):
    stem = e["saved_as"].rsplit(".", 1)[0]
    ml = re.search(r"ML\d+A\d+", stem)[0]
    descs = {
        "ML24299A215": "The NRC's response to FOIA request 2024-000662 for the uncrewed aerial system (UAS) sightings "
                       "that licensees report to the NRC's security office for its yearly data call from AARO.",
        "ML24299A216": "Part I of the NRC's FOIA 2024-000662 release: a table of UAS (drone) sightings over licensed "
                       "facilities, with date, facility, number of craft, time of day and how long they flew.",
        "ML24299A217": "Part II of the NRC's FOIA 2024-000662 release: a further table of UAS sightings, including the "
                       "Susquehanna nuclear plant in September and October 2022.",
        "ML25335A105": "The public notice for NRC Security Advisory 2024-20 on drone overflights of licensed facilities. "
                       "The advisory itself is withheld as Official Use Only, Security-Related Information.",
    }
    title = e["page_title"].replace(" - ", ": ")
    return dict(key=ml, slug=f"nrc-{ml.lower()}", title=f"NRC {title}", date=e["date_on_page"], location=None,
                release_date=e["date_on_page"], description=descs[ml] + " ADAMS accession " + ml + ".",
                collection="nrc-uas", agency="U.S. Nuclear Regulatory Commission", source_kind="nrc-adams")


def italy(e, text):
    stem = e["saved_as"].rsplit(".", 1)[0]
    t = e["page_title"]
    span = re.match(r"(\d{4}) - (\d{4}) \((.+)\)", t)
    if span:
        kind = "case files" if "Archivio" in span[3] else "summary table"
        title = f"Italian Air Force UFO reports, {span[2]}–{span[1]}: {kind}"
        date = None
    elif t.startswith("Modulo"):
        title, date = "Italian Air Force UFO sighting report form", None
    else:
        title, date = f"Italian Air Force UFO reports, {t}", t
    if stem == "OVNI_2019_202001":
        title, date = "Italian Air Force UFO reports, 2019", "2019"
    return dict(key=f"AM-{stem}", slug="italy-am-" + re.sub(r"[^a-z0-9]+", "-", stem.lower()).strip("-"),
                title=title, date=date, location=None, release_date=None,
                description="Published by the Italian Air Force (Aeronautica Militare) on aeronautica.difesa.it, in Italian; "
                            "sightings of unidentified flying objects reported to it. Copied as published.",
                collection="italy-am", agency="Aeronautica Militare (Italian Air Force)", source_kind="aeronautica-difesa")


def denmark(e, text):
    m = re.search(r"del (\d), s\. (\d+)-(\d+)", e["page_title"])
    return dict(key=f"FLV-UFO-{m[1]}", slug=f"denmark-flyvevaabnet-ufo-{m[1]}",
                title=f"Danish Air Force UFO archive, part {m[1]} of 4 (pages {m[2]}–{m[3]})", date=None, location=None,
                release_date="2009-01-28",
                description="The Danish Air Force's (Flyvevåbnet) UFO reports, sightings from 1978 to 2002, released on "
                            "28 January 2009 with witness details blacked out (329 pages in four parts), as published on "
                            "forsvaret.dk, in Danish.",
                collection="denmark-flyvevaabnet", agency="Flyvevåbnet (Royal Danish Air Force)", source_kind="forsvaret-dk")


def spain(e, text):
    title = e["page_title"]
    dated = re.sub(r"\d{4} \[i\.e\. (\d{4})\]", r"\1", title)
    date = es_date(dated) or (re.search(r"\((\d{4})\)", title) or [None, None])[1]
    place = re.search(r"\ben (.+?)\s*:", title)
    jema = re.search(r"Desclasificado JEMA \d+, [^.;]+?\d{4}", e["notes_on_page"])
    file_no = re.search(r"Expediente \d+", e["notes_on_page"])
    declassified = "".join(f"{x[0]}. " for x in (jema, file_no) if x)
    return dict(key=f"BVD-{e['item_id']}", slug=f"spain-ea-ovni-{e['path']}", title=f"Spanish Air Force UFO file: {title}",
                date=date, location=place[1] if place else None, release_date=None,
                description=f"{title}. {declassified}From the Spanish Air Force's declassified UFO files "
                            f"(Avistamiento de fenómenos extraños: expedientes OVNI), as digitised by the Defence "
                            f"Ministry's Biblioteca Virtual de Defensa, in Spanish. The library marks it Public Domain. "
                            f"Copied from an Internet Archive capture of the library's own download while the library is offline.",
                collection="spain-ea", agency="Ejército del Aire (Spanish Air Force)", source_kind="defensa-bvd-wayback")


SOURCES = {"chile-cefaa": chile, "argentina-cefae": argentina, "us-nrc": nrc, "italy-am": italy, "denmark-forsvaret": denmark,
           "spain-ea": spain, "chile-cefaa-extra": chile}

BVD = "bibliotecavirtual.defensa.gob.es/BVMDefensa/exp_ovni/"


def wayback(url, ts, cache=None):
    import time, urllib.error, urllib.request
    if cache and cache.exists():
        return cache.read_bytes()
    for attempt in range(5):
        time.sleep(3 + 20 * attempt)
        req = urllib.request.Request(f"https://web.archive.org/web/{ts}id_/{url}", headers={"User-Agent": UA})
        try:
            with urllib.request.urlopen(req, timeout=180) as r:
                data = r.read()
            break
        except (urllib.error.URLError, TimeoutError) as e:
            if getattr(e, "code", None) == 404 or attempt == 4:
                raise
    if cache:
        cache.parent.mkdir(exist_ok=True)
        cache.write_bytes(data)
    return data


def complete_pdf(data):
    if not data.startswith(b"%PDF") or b"%%EOF" not in data[-2048:]:
        return False
    with tempfile.NamedTemporaryFile(suffix=".pdf") as f:
        f.write(data)
        f.flush()
        r = subprocess.run(["pdfinfo", f.name], capture_output=True, text=True)
    return r.returncode == 0 and "Pages:" in r.stdout


def fetch_spain():
    """Spain's Biblioteca Virtual de Defensa is offline; take its UFO files and catalogue pages from Internet Archive
    captures. Writes the PDFs and wayback.json (in Hermes's manifest format) into hermes-drop/spain-ea/."""
    import html, urllib.parse, urllib.request
    d = DROP / "spain-ea"
    cdx = urllib.request.urlopen(urllib.request.Request(
        f"https://web.archive.org/cdx/search/cdx?url={BVD}&matchType=prefix&filter=statuscode:200&collapse=urlkey&limit=5000&fl=timestamp,original,mimetype",
        headers={"User-Agent": UA}), timeout=300).read().decode().split("\n")
    rows = [l.split() for l in cdx if l.strip()]
    pdfs, pages = {}, {}
    for ts, url, mime in rows:
        p = re.search(r"path=(\d+)", url)
        if mime == "application/pdf" and "imagen" in url and p and "posicion=1" in url:
            pdfs.setdefault(p[1], []).append((ts, url))
        elif mime == "text/html" and re.search(r"/consulta/registro\.do\?(id|control)=", url):
            pages.setdefault(re.sub(r"/exp_ovni/\w+/", "/exp_ovni/es/", url), []).append((ts, url))
    meta = {}
    for key, caps in sorted(pages.items()):
        ts, url = sorted(caps)[-1]
        raw = wayback(url, ts, d / "pages" / (hashlib.sha256(key.encode()).hexdigest()[:16] + ".html")).decode("utf-8", "replace")
        text = re.sub(r"\s+", " ", html.unescape(re.sub(r"<[^>]+>", " ", re.sub(r"(?s)<(script|style).*?</\1>", "", raw))))
        paths = set(re.findall(r"path=(\d+)", raw))
        title = re.search(r"(?:Título|Title): (.+?) / ", text)
        if not title or len(paths) != 1:
            continue
        note = re.search(r"(?:Notas|Notes): (.+?) (?:Materia|Other|Otros)", text)
        rights = re.search(r"(?:Derechos|Rights): (.+?) (?:Otras|Other|Fondos)", text)
        control = re.search(r"control=(\w+)", url) or re.search(r"(BMD[AB]\d+)", raw)
        meta[paths.pop()] = {"page_url": url, "page_title": title[1].strip(), "item_id": control[1] if control else None,
                             "notes_on_page": (note[1].strip().rstrip(".") + ".") if note else "",
                             "licence_text": rights[1].strip() if rights else None}
    # Many captures stop at exactly 1 MiB (the library served them in parts), so every capture of each file is
    # tried, largest first, and only a PDF that opens and ends with its trailer is kept.
    allpdf = urllib.request.urlopen(urllib.request.Request(
        f"https://web.archive.org/cdx/search/cdx?url={BVD}&matchType=prefix&filter=mimetype:application/pdf"
        f"&filter=statuscode:200&limit=5000&fl=timestamp,original,length,digest",
        headers={"User-Agent": UA}), timeout=300).read().decode().split("\n")
    caps_by = {}
    for line in allpdf:
        if not line.strip():
            continue
        ts, url, length, digest = line.split()
        p = re.search(r"path=(\d+)", url)
        if p and "imagen" in url and "posicion=1" in url:
            caps_by.setdefault(p[1], {}).setdefault(digest, (int(length), ts, url))
    out, incomplete = [], []
    for path, digests in sorted(caps_by.items()):
        if path not in meta:
            print("no catalogue page for path", path, flush=True)
            continue
        name = f"bvd-ovni-{path}.pdf"
        for length, ts, url in sorted(digests.values(), reverse=True):
            try:
                data = wayback(url, ts)
            except Exception as e:
                print("capture failed", path, ts, e, flush=True)
                continue
            if complete_pdf(data):
                (d / name).write_bytes(data)
                out.append({**meta[path], "saved_as": name, "file_url": url, "path": path,
                            "wayback": f"https://web.archive.org/web/{ts}/{url}",
                            "licence_url": f"https://{BVD}es/derechos_autor/derechos.do?path={path}&posicion=1",
                            "bytes": len(data), "sha256": hashlib.sha256(data).hexdigest(), "language": "es"})
                print(name, len(data), meta[path]["page_title"][:70], flush=True)
                break
        else:
            incomplete.append({**meta[path], "path": path, "captures": len(digests)})
            print("only incomplete captures for path", path, flush=True)
    (d / "wayback_incomplete.json").write_text(json.dumps(incomplete, indent=1, ensure_ascii=False) + "\n")
    (d / "wayback.json").write_text(json.dumps(out, indent=1, ensure_ascii=False) + "\n")
    print(len(out), "files", sum(o["bytes"] for o in out), "bytes")


def entries(src):
    d = DROP / src
    listing = d / ("wayback.json" if src == "spain-ea" else "manifest.json")
    out = []
    for e in json.loads(listing.read_text()) if listing.exists() else []:
        name = e["saved_as"] or (Path(e["file_url"]).name if e.get("file_url") else None)
        if not name or name in SKIP or not (d / name).exists():
            continue
        out.append({**e, "saved_as": name})
    return out


def one(args):
    src, e = args
    path = DROP / src / e["saved_as"]
    data = path.read_bytes()
    sha = hashlib.sha256(data).hexdigest()
    if e.get("sha256") and (sha != e["sha256"] or len(data) != e["bytes"]):
        raise SystemExit(f"{path} does not match the manifest")
    cache = DROP / src / ".text" / f"{sha}.json"
    if cache.exists():
        text, engine = json.loads(cache.read_text())
    else:
        text, engine = pdf_text(path)
        cache.parent.mkdir(exist_ok=True)
        cache.write_text(json.dumps([text, engine]))
    pages = int(re.search(r"Pages:\s+(\d+)", subprocess.run(["pdfinfo", str(path)], capture_output=True, text=True).stdout)[1])
    head = subprocess.run(["pdftotext", "-q", "-l", "2", str(path), "-"], capture_output=True, text=True).stdout
    rec = SOURCES[src](e, head)
    name = rec["slug"] + ".pdf"
    return {**rec, "pages": pages, "file": name, "path": f"{rec['collection']}/{name}", "local": os.path.relpath(path, ROOT),
            "bytes": len(data), "sha256": sha, "page_url": e["page_url"], "file_url": e["file_url"],
            "original_name": e["saved_as"]}, {"source": rec["collection"], "name": e["saved_as"], "sha256": sha,
                                              "pages": pages, "engine": engine, "text": text}


def main():
    if "--fetch-spain" in sys.argv:
        return fetch_spain()
    jobs = [(src, e) for src in SOURCES for e in entries(src)]
    with ThreadPoolExecutor(8) as pool:
        done = list(pool.map(one, jobs))
    share_case_details([d[0] for d in done])
    # SEFAA sometimes links the same file from two monthly posts; keep the first copy.
    shas = set()
    done = [d for d in done if not (d[0]["sha256"] in shas or shas.add(d[0]["sha256"]))]
    items = [d[0] for d in done]
    # A case SEFAA published twice in different versions keeps both; the later one gets "-2".
    taken = set()
    for i in items:
        if i["slug"] in taken:
            i["slug"] += "-2"
            i["key"] += "-2"
            i["file"] = i["slug"] + ".pdf"
            i["path"] = f"{i['collection']}/{i['file']}"
        taken.add(i["slug"])
    slugs = [i["slug"] for i in items]
    if len(set(slugs)) != len(slugs):
        raise SystemExit(f"duplicate slugs: {sorted(s for s in set(slugs) if slugs.count(s) > 1)}")
    MANIFEST.write_text(json.dumps(items, indent=1, ensure_ascii=False) + "\n")
    names = {i["collection"] for i in items}
    kept = [l for l in TEXT.read_text().splitlines() if json.loads(l)["source"] not in names]
    TEXT.write_text("\n".join(kept + [json.dumps(d[1], ensure_ascii=False) for d in done]) + "\n")
    for c in sorted(names):
        sub = [i for i in items if i["collection"] == c]
        print(c, len(sub), "files", sum(i["bytes"] for i in sub), "bytes", sum(i["pages"] for i in sub), "pages")

    if "--upload" in sys.argv:
        import urllib.request
        sys.path.insert(0, str(Path(__file__).resolve().parent))
        from r2_put import request

        def up(f):
            for attempt in range(4):
                try:
                    request("PUT", f["path"], body=(ROOT / f["local"]).read_bytes(),
                            headers={"content-type": "application/pdf",
                                     "cache-control": "public, max-age=31536000, immutable"})
                    req = urllib.request.Request(f"https://media.thedisclosureproblem.com/{f['path']}", method="HEAD",
                                                 headers={"User-Agent": UA})
                    with urllib.request.urlopen(req, timeout=60) as resp:
                        if int(resp.headers["Content-Length"]) == f["bytes"]:
                            return f["path"]
                except Exception as e:
                    err = e
            raise SystemExit(f"{f['path']} did not upload: {err}")

        with ThreadPoolExecutor(6) as pool:
            for n, path in enumerate(pool.map(up, items), 1):
                if n % 100 == 0 or n == len(items):
                    print("uploaded", n, "of", len(items), path, flush=True)

if __name__ == "__main__":
    main()
