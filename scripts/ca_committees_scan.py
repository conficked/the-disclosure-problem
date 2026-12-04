"""Find House of Commons committee meetings whose official evidence mentions UFOs, UAP or the February 2023
high-altitude objects.

Usage: python3 -I scripts/ca_committees_scan.py <out_dir>

For each (session, committee, first date, last date) in WINDOWS, reads the committee's meeting list on ourcommons.ca,
then each meeting's evidence page in the window, about one request a second. A meeting whose evidence mentions the
terms has its official evidence XML saved to <out_dir>/xml/; the pages themselves are discarded. Progress goes to
<out_dir>/scan.json so a rerun picks up where it stopped. ourcommons.ca's /PublicationSearch/ is closed to scripts by
robots.txt, so meetings are walked one by one. The House permits accurate, non-commercial reproduction of its
proceedings that is not presented as official.
"""
import html, json, re, sys, time
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parent))
from ca_hansard_scan import get

TERM = re.compile(rb"\bUFOs?\b|unidentified (flying|aerial|anomalous|object)|flying saucers?|\bUAPs?\b|"
                  rb"high[- ]altitude (object|balloon)|surveillance balloon|spy balloon|balloons? (was|were) shot|"
                  rb"shot down|shoot-?downs?|objects? over (the )?Yukon|Lake Huron", re.I)
WINDOWS = [("441", c, "2023-02-01", "2023-04-30")
           for c in ("NDDN", "PROC", "SECU", "FAAE", "CACN", "TRAN", "OGGO", "ETHI")]
BUDGET = 200_000_000


def meetings(ps, comm):
    page = get(f"https://www.ourcommons.ca/Committees/en/{comm}/Meetings?parl={ps[:2]}&session={ps[2:]}")
    if page is None:
        return [], 0
    out = []
    for m in re.finditer(rb'<div class="accordion-item meeting-item-(\d{4}-\d\d-\d\d)(.*?)(?=<div class="accordion-item meeting-item-|\Z)',
                         page, re.S):
        ev = re.search(rb'href="(//www\.ourcommons\.ca/DocumentViewer/en/[^"]+/meeting-(\d+)/evidence)"', m.group(2))
        if ev:
            out.append((m.group(1).decode(), int(ev.group(2)), "https:" + html.unescape(ev.group(1).decode())))
    return sorted(set(out)), len(page)


def main(out):
    out = Path(out)
    (out / "xml").mkdir(parents=True, exist_ok=True)
    state_file = out / "scan.json"
    state = json.loads(state_file.read_text()) if state_file.exists() else {"done": [], "hits": [], "bytes": 0}
    for ps, comm, first, last in WINDOWS:
        listed, n = meetings(ps, comm)
        time.sleep(1)
        state["bytes"] += n
        for date, num, url in listed:
            key = f"{ps}-{comm}-{num:03d}"
            if not first <= date <= last or key in state["done"]:
                continue
            if state["bytes"] > BUDGET:
                raise SystemExit(f"stopped at the {BUDGET} byte budget")
            page = get(url)
            time.sleep(1)
            if page is None:
                continue
            state["bytes"] += len(page)
            found = sorted({m.group(0).decode().lower() for m in TERM.finditer(page)})
            if found:
                link = re.search(rb'href="(/Content/Committee/[^"]+-E\.XML)"', page)
                if link:
                    data = get("https://www.ourcommons.ca" + link.group(1).decode())
                    time.sleep(1)
                    state["bytes"] += len(data)
                    (out / "xml" / f"{key}.xml").write_bytes(data)
                state["hits"].append({"key": key, "date": date, "url": url, "terms": found, "xml": bool(link)})
                print(key, date, found, flush=True)
            state["done"].append(key)
            state_file.write_text(json.dumps(state, indent=1))
        print(f"{ps} {comm} done, {state['bytes'] / 1e6:.0f} MB so far", flush=True)
    state_file.write_text(json.dumps(state, indent=1))


if __name__ == "__main__":
    main(sys.argv[1])
