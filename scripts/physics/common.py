# Shared helpers for the physics pilot. Python stdlib only.
import csv
import json
import math
import os

FT = 0.3048
NM = 1852.0
KT = 1852.0 / 3600.0
G = 9.80665
R_EARTH = 6371000.0
FPS = 29.97

HERE = os.path.dirname(os.path.abspath(__file__))
REPO = os.path.dirname(os.path.dirname(HERE))
INPUTS = os.path.join(REPO, "data", "research", "physics", "sitrec")
OUT = os.path.join(REPO, "data", "research", "physics", "out")


def read_keyframes(name, col=1):
    rows = []
    with open(os.path.join(INPUTS, name), encoding="utf-8-sig") as f:
        r = csv.reader(f)
        next(r)
        for row in r:
            if not row or row[0] == "":
                continue
            v = row[col].strip()
            if v == "":
                continue
            try:
                rows.append((int(row[0]), float(v)))
            except ValueError:
                rows.append((int(row[0]), v))
    return rows


def transitions(keys, mode="round", start_frame=0):
    # For a display that rounds (or truncates toward zero) to a step, the true
    # value at the frame where the shown value changes is the boundary between
    # the old and new shown values. Returns (frame, true_value) points.
    pts = []
    for i in range(1, len(keys)):
        f0, v0 = keys[i - 1]
        f1, v1 = keys[i]
        if f1 < start_frame:
            continue
        if mode == "round":
            b = (v0 + v1) / 2.0
        elif mode == "trunc":
            # truncation toward zero: moving away from zero the shown value
            # changes when |x| reaches |v1|; moving toward zero, when |x|
            # drops below |v0|.
            if abs(v1) > abs(v0):
                b = v1
            else:
                b = v0
        else:
            raise ValueError(mode)
        pts.append((f1 - 0.5, b))
    return pts


def solve(A, b):
    n = len(A)
    M = [row[:] + [b[i]] for i, row in enumerate(A)]
    for c in range(n):
        p = max(range(c, n), key=lambda r: abs(M[r][c]))
        M[c], M[p] = M[p], M[c]
        if abs(M[c][c]) < 1e-300:
            raise ZeroDivisionError("singular")
        for r in range(n):
            if r != c:
                k = M[r][c] / M[c][c]
                for j in range(c, n + 1):
                    M[r][j] -= k * M[c][j]
    return [M[i][n] / M[i][i] for i in range(n)]


def polyfit(xs, ys, deg):
    A = [[0.0] * (deg + 1) for _ in range(deg + 1)]
    b = [0.0] * (deg + 1)
    for x, y in zip(xs, ys):
        p = [x ** k for k in range(deg + 1)]
        for i in range(deg + 1):
            b[i] += p[i] * y
            for j in range(deg + 1):
                A[i][j] += p[i] * p[j]
    return solve(A, b)


def polyval(c, x):
    return sum(ck * x ** k for k, ck in enumerate(c))


def rms(xs):
    return math.sqrt(sum(x * x for x in xs) / len(xs)) if xs else float("nan")


def pct(sorted_vals, q):
    if not sorted_vals:
        return float("nan")
    i = (len(sorted_vals) - 1) * q
    lo = int(math.floor(i))
    hi = min(lo + 1, len(sorted_vals) - 1)
    return sorted_vals[lo] + (sorted_vals[hi] - sorted_vals[lo]) * (i - lo)


def isa_sound_speed(alt_m):
    T = 288.15 - 0.0065 * min(alt_m, 11000.0)
    return math.sqrt(1.4 * 287.053 * T)


def wrap180(a):
    return (a + 180.0) % 360.0 - 180.0


def wind_vec(speed, from_deg):
    # returns (east, north) of the air motion for a wind blowing FROM from_deg
    to = math.radians(from_deg + 180.0)
    return (speed * math.sin(to), speed * math.cos(to))


def write_json(name, obj):
    os.makedirs(OUT, exist_ok=True)
    with open(os.path.join(OUT, name), "w") as f:
        json.dump(obj, f, indent=1, sort_keys=False)


def r(x, n=1):
    return None if x is None or (isinstance(x, float) and math.isnan(x)) else round(x, n)
