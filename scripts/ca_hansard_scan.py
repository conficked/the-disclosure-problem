"""Find the House of Commons sittings (2004 on) whose official Hansard mentions UFOs or UAP.

Usage: python3 -I scripts/ca_hansard_scan.py <out_dir> [--htm]

--htm walks the 1997-2005 sittings that ourcommons.ca publishes only as HTML (HAN<NNN>-E.htm), saving to
<out_dir>/htm/ with progress in <out_dir>/scan_htm.json.

Walks each parliament and session's sitting numbers on ourcommons.ca (Content/House/<PS>/Debates/<NNN>/HAN<NNN>-E.XML),
about one request a second, until several numbers in a row are missing. A sitting whose text mentions the terms is
saved to <out_dir>/xml/; the rest are discarded. Progress goes to <out_dir>/scan.json so a rerun picks up where it
stopped. The House permits accurate, non-commercial reproduction of its proceedings that is not presented as official.
"""
import json, re, sys, time, urllib.error, urllib.request
from pathlib import Path

HTM_SESSIONS = {"361": 0, "362": 0, "371": 0, "372": 0, "373": 0, "381": 40}
SESSIONS = ["381", "391", "392", "401", "402", "403", "411", "412", "421", "431", "432", "441", "451", "452"]
TERM = re.compile(rb"\bUFOs?\b|unidentified (flying|aerial|anomalous)|flying saucers?|\bUAPs?\b", re.I)
UA = "UAP-records-archive/1.0 (research compilation)"


class NoRedirect(urllib.request.HTTPRedirectHandler):
    def redirect_request(self, *a):
        return None


OPEN = urllib.request.build_opener(NoRedirect).open


def get(url):
    for attempt in range(4):
        try:
            with OPEN(urllib.request.Request(url, headers={"User-Agent": UA}), timeout=120) as r:
                return r.read()
        except urllib.error.HTTPError as e:
            if e.code in (301, 302, 404):
                return None
            err = e
        except Exception as e:
            err = e
        time.sleep(10 * (attempt + 1))
    raise SystemExit(f"{url}: {err}")


def main(out, htm=False):
    out = Path(out)
    kind, ext = ("htm", "htm") if htm else ("xml", "XML")
    (out / kind).mkdir(parents=True, exist_ok=True)
    state_file = out / ("scan_htm.json" if htm else "scan.json")
    state = json.loads(state_file.read_text()) if state_file.exists() else {"done": {}, "hits": [], "bytes": 0}
    for ps in (HTM_SESSIONS if htm else SESSIONS):
        n, misses = state["done"].get(ps, HTM_SESSIONS[ps] if htm else 0), 0
        while misses < 5:
            n += 1
            num = f"{n:03d}"
            data = get(f"https://www.ourcommons.ca/Content/House/{ps}/Debates/{num}/HAN{num}-E.{ext}")
            time.sleep(1)
            if data is None:
                misses += 1
                continue
            misses = 0
            state["bytes"] += len(data)
            found = sorted({m.group(0).decode().lower() for m in TERM.finditer(data)})
            if found:
                (out / kind / f"{ps}-{num}.{kind}").write_bytes(data)
                state["hits"].append({"session": ps, "sitting": num, "terms": found})
                print(ps, num, found, flush=True)
            state["done"][ps] = n
            state_file.write_text(json.dumps(state, indent=1))
        print(f"session {ps} done at sitting {state['done'].get(ps, 0)}, {state['bytes'] / 1e9:.2f} GB so far", flush=True)


if __name__ == "__main__":
    main(sys.argv[1], "--htm" in sys.argv)
