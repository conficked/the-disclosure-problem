"""Find the Senate of Canada sittings whose Debates mention UFOs, UAP or the February 2023 high-altitude objects.

Usage: python3 -I scripts/ca_senate_scan.py <out_dir>

Reads each session's list of sittings on sencanada.ca, newest sessions first, then each sitting's Debates page, about
one request a second, and stops at BUDGET bytes. A sitting whose text mentions the terms is saved to <out_dir>/html/;
the rest are discarded. Progress goes to <out_dir>/scan.json so a rerun picks up where it stopped. The Senate permits
accurate reproduction of its proceedings that is not presented as official and not for financial gain.
"""
import json, re, sys, time
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parent))
from ca_committees_scan import TERM as COMMITTEE_TERM
from ca_hansard_scan import get

TERM = re.compile(COMMITTEE_TERM.pattern + rb"|\bballoons?\b|aerial phenomen|extraterrestrial", re.I)

SESSIONS = ["44-1", "45-1", "43-2", "43-1", "42-1", "41-2", "41-1", "40-3", "40-2", "40-1", "39-2", "39-1", "38-1",
            "37-3", "37-2", "37-1", "36-2", "36-1", "35-2", "35-1"]
BUDGET = 375_000_000


def main(out):
    out = Path(out)
    (out / "html").mkdir(parents=True, exist_ok=True)
    state_file = out / "scan.json"
    state = json.loads(state_file.read_text()) if state_file.exists() else {"done": [], "hits": [], "bytes": 0}
    done = set(state["done"])
    for s in SESSIONS:
        ps = s.replace("-", "")
        page = get(f"https://sencanada.ca/en/in-the-chamber/debates/{s}") or b""
        time.sleep(1)
        state["bytes"] += len(page)
        names = sorted(set(re.findall(rf'href="/en[\\/]content[\\/]sen[\\/]chamber[\\/]{ps}[\\/]debates[\\/](\d+db_\d{{4}}-\d\d-\d\d-e)"'.encode(), page)))
        for name in (n.decode() for n in names):
            key = f"{ps}-{name}"
            if key in done:
                continue
            if state["bytes"] > BUDGET:
                state_file.write_text(json.dumps(state, indent=1))
                raise SystemExit(f"stopped at the {BUDGET} byte budget in session {s}")
            url = f"https://sencanada.ca/en/content/sen/chamber/{ps}/debates/{name}"
            data = get(url)
            time.sleep(1)
            if data is None:
                continue
            state["bytes"] += len(data)
            body = data[data.find(b'id="content-viewer-document"'):]
            found = sorted({m.group(0).decode().lower() for m in TERM.finditer(body)})
            if found:
                (out / "html" / f"{key}.html").write_bytes(data)
                state["hits"] = [h for h in state["hits"] if h["key"] != key]
                state["hits"].append({"key": key, "url": url, "terms": found})
                print(key, found, flush=True)
            state["done"].append(key)
            done.add(key)
            state_file.write_text(json.dumps(state, indent=1))
        print(f"session {s}: {len(names)} sittings, {state['bytes'] / 1e6:.0f} MB so far", flush=True)


if __name__ == "__main__":
    main(sys.argv[1])
