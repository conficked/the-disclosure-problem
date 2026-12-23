# Cross-check two independent frame-by-frame readings of the on-screen readouts:
# Sitrec (hand keyframes, Mick West) vs the Sensor Forensics Lab (template OCR).
# Run: python3 -I scripts/xcheck.py   (writes out/xcheck.json)
import os
import sys

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from common import read_keyframes, write_json, r
from sf import symbology, az_signed, num


def expand(keys, n):
    out = [None] * n
    for i, (f, v) in enumerate(keys):
        end = keys[i + 1][0] if i + 1 < len(keys) else n
        for k in range(max(0, f), min(n, end)):
            out[k] = v
    return out


def compare(a, b, offset):
    same = tot = 0
    for i in range(len(a)):
        j = i + offset
        if 0 <= j < len(b) and a[i] is not None and b[j] is not None:
            tot += 1
            same += abs(a[i] - b[j]) < 1e-6
    return same, tot


CASES = [
    ("gofast", "gofast", [("azimuth", "gofast_az.csv", True), ("elevation", "gofast_el.csv", False), ("range", "gofast_rng.csv", False)], 370),
    ("gimbal", "gimbal", [("azimuth", None, True), ("elevation", None, False)], 0),
    ("flir1", "flir1_navy", [("azimuth", "flir1_az.csv", True), ("elevation", "flir1_el.csv", False)], 0),
]

out = {}
for name, sfname, fields, start in CASES:
    sym = symbology(sfname)
    n = len(sym["azimuth"])
    res = {}
    for field, sitrec_file, is_az in fields:
        sfv = [az_signed(v) if is_az else num(v) for v in sym[field]]
        if name == "gimbal" and field == "azimuth":
            import csv
            from common import INPUTS
            rows = list(csv.DictReader(open(os.path.join(INPUTS, "gimbal_data.csv"), encoding="utf-8-sig")))
            sit = [-float(x["4 azimuth"]) for x in rows]       # Sitrec gimbal: + = left
        elif name == "gimbal" and field == "elevation":
            sit = [-2.0] * n
        else:
            keys = read_keyframes(sitrec_file)
            sit = expand(keys, n)
        sfv = [None if i < start else v for i, v in enumerate(sfv)]
        best = max(range(-6, 7), key=lambda o: compare(sfv, sit, o)[0])
        same, tot = compare(sfv, sit, best)
        same0, tot0 = compare(sfv, sit, 0)
        res[field] = {"frames_compared": tot, "agree_pct_best_offset": r(100 * same / tot, 1), "best_offset_frames": best,
                      "agree_pct_no_offset": r(100 * same0 / tot0, 1)}
    out[name] = res
write_json("xcheck.json", out)
print(out)
