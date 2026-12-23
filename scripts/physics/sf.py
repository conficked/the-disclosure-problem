# Loaders for the Sensor Forensics Lab per-frame data (inputs/sensor_forensics).
import csv
import math
import os

from common import REPO, FT

SF = os.path.join(REPO, "data", "research", "physics", "sensor_forensics")


def symbology(video):
    # returns {field: [value per frame]} with None where blank
    out = {}
    with open(os.path.join(SF, f"{video}_symbology_final.csv")) as f:
        for row in csv.DictReader(f):
            fr = int(row["frame"])
            lst = out.setdefault(row["field"], [])
            while len(lst) <= fr:
                lst.append(None)
            v = row["value"]
            lst[fr] = None if v in ("", "blank") else v
    return out


def az_signed(v, left_negative=True):
    # "35L" -> -35 (left negative), "7R" -> 7, "0" -> 0
    if v is None:
        return None
    v = v.strip().replace("°", "")
    if v.endswith("L"):
        n = -float(v[:-1])
    elif v.endswith("R"):
        n = float(v[:-1])
    else:
        n = float(v)
    return n if left_negative else -n


def num(v):
    try:
        return float(v)
    except (TypeError, ValueError):
        return None


def track(video):
    rows = []
    with open(os.path.join(SF, f"{video}_image_track.csv")) as f:
        for row in csv.DictReader(f):
            rows.append(row)
    return rows


def keys_from_series(vals):
    # display-change keyframes from a per-frame series (skips None)
    keys = []
    prev = None
    for i, v in enumerate(vals):
        if v is None:
            continue
        if v != prev:
            keys.append((i, v))
            prev = v
    return keys


def era5_profiles(name):
    prof = {}
    with open(os.path.join(SF, name)) as f:
        for row in csv.DictReader(f):
            prof.setdefault(row["time"], []).append(
                (float(row["height_m"]), float(row["u_ms"]), float(row["v_ms"]), float(row["t_k"])))
    for t in prof:
        prof[t].sort()
    return prof


def interp_profile(levels, h):
    # levels: sorted (height, u, v, T); linear in height
    for i in range(len(levels) - 1):
        h0, h1 = levels[i][0], levels[i + 1][0]
        if h0 <= h <= h1:
            w = (h - h0) / (h1 - h0)
            return tuple(levels[i][k] + w * (levels[i + 1][k] - levels[i][k]) for k in (1, 2, 3))
    raise ValueError("height outside profile")


def wind_from(u, v):
    # (speed, direction it blows FROM, deg)
    return math.hypot(u, v), (math.degrees(math.atan2(-u, -v)) + 360) % 360
