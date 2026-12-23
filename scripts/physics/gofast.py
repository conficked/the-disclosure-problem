# GoFast (Jan 2015): range geometry, altitude, speed and wind sweep.
# Inputs: Sitrec frame transcriptions of the ATFLIR readouts (inputs/sitrec),
# AARO Table I values and AARO's wind values (GoFast case resolution, 2025-02-06).
# Run: python3 -I scripts/gofast.py   (writes out/gofast.json)
import math
import random
import sys
import os

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from common import (FT, NM, G, R_EARTH, FPS, read_keyframes, transitions, polyfit,
                    polyval, rms, pct, isa_sound_speed, wind_vec, write_json, r)

random.seed(20151)

# On-screen values (AARO Table I and the video overlay)
JET_ALT_FT = 25000.0        # display 25,000 to 25,010 ft
MACH = 0.61                 # display 0.61 to 0.62
LOCK_START = 370            # range readout appears (Sitrec aFrame 375)
END = 1030

# AARO wind values (historical database, 15 to 20 min from event)
W_JET = wind_vec(52.0, 255.0)   # 25,000 ft
W_OBJ = wind_vec(30.9, 265.0)   # 13,000 ft

az_k = read_keyframes("gofast_az.csv")
el_k = read_keyframes("gofast_el.csv")
rg_k = read_keyframes("gofast_rng.csv")
tilt = read_keyframes("gofast_tilt.csv", col=12)  # horizon tilt per frame, deg


def smooth(seq, n):
    out = []
    for i in range(len(seq)):
        a = max(0, i - n // 2)
        b = min(len(seq), i + n // 2 + 1)
        out.append(sum(seq[a:b]) / (b - a))
    return out


tilt_vals = [v for _, v in tilt]
bank_s = smooth(tilt_vals, 50)


class PWL:
    # piecewise-linear through the transition points, linear beyond the ends
    def __init__(self, xs, ys):
        self.xs, self.ys = xs, ys

    def __call__(self, x):
        xs, ys = self.xs, self.ys
        if x <= xs[0]:
            i = 0
        elif x >= xs[-1]:
            i = len(xs) - 2
        else:
            i = max(k for k in range(len(xs) - 1) if xs[k] <= x)
        return ys[i] + (ys[i + 1] - ys[i]) * (x - xs[i]) / (xs[i + 1] - xs[i])


def fit_channel(keys, mode, start, jitter=0.0, deg=2):
    # deg 0 means piecewise-linear; otherwise a least-squares polynomial (AARO used deg 2)
    pts = transitions(keys, mode, start_frame=start)
    xs, ys = [], []
    for f, v in pts:
        if f < start or f > END:
            continue
        xs.append((f + random.uniform(-jitter, jitter) - LOCK_START) / FPS)
        ys.append(v)
    if deg == 0:
        return PWL(xs, ys), 0.0, len(xs)
    c = polyfit(xs, ys, deg)
    res = [y - polyval(c, x) for x, y in zip(xs, ys)]
    return (lambda x, c=c: polyval(c, x)), rms(res), len(xs)


def solve_case(mode="round", frame="level", turn="left", jitter=0.0,
               tas_d=0.0, alt_d=0.0, bank_d=0.0, az_deg=0):
    c_az, s_az, n_az = fit_channel(az_k, mode, LOCK_START, jitter, deg=az_deg)
    c_el, s_el, n_el = fit_channel(el_k, mode, LOCK_START, jitter)
    c_rg, s_rg, n_rg = fit_channel(rg_k, mode, LOCK_START + 20, jitter)
    h_jet = JET_ALT_FT * FT + alt_d
    tas = MACH * isa_sound_speed(h_jet) + tas_d
    sgn = -1.0 if turn == "left" else 1.0
    psi = 0.0
    x = y = 0.0
    dt = 1.0 / FPS
    track = []
    for f in range(LOCK_START, END + 1):
        t = (f - LOCK_START) / FPS
        b = math.radians(abs(bank_s[min(f, len(bank_s) - 1)]) + bank_d)
        az = math.radians(c_az(t))
        el = math.radians(c_el(t))
        rng = c_rg(t) * NM
        if frame == "level":
            d = (math.cos(el) * math.cos(psi + az), math.cos(el) * math.sin(psi + az), math.sin(el))
        else:
            # angles measured in the banked jet frame; left bank raises the right wing
            dx, dy, dz = math.cos(el) * math.cos(az), math.cos(el) * math.sin(az), math.sin(el)
            bb = b if turn == "left" else -b
            ly = dy * math.cos(bb) - dz * math.sin(bb)
            lz = dy * math.sin(bb) + dz * math.cos(bb)
            d = (dx * math.cos(psi) - ly * math.sin(psi), dx * math.sin(psi) + ly * math.cos(psi), lz)
        horiz = rng * math.hypot(d[0], d[1])
        ox, oy = x + rng * d[0], y + rng * d[1]
        # earth curvature: the surface drops away by horiz^2 / 2R below the jet's level
        oz = h_jet + rng * d[2] + horiz * horiz / (2 * R_EARTH)
        sea = h_jet / max(1e-6, -d[2])
        track.append((t, ox, oy, oz, x + sea * d[0], y + sea * d[1], x, y))
        psi += sgn * G * math.tan(b) / tas * dt
        x += tas * math.cos(psi) * dt
        y += tas * math.sin(psi) * dt
    ts = [p[0] for p in track]

    def slope(idx):
        c = polyfit(ts, [p[idx] for p in track], 1)
        return c[1]
    v = (slope(1), slope(2), slope(3))
    # speed an object would need if it sat on the sea surface along the same
    # lines of sight (the "skimming the water" reading), in the jet's air frame
    fp = [math.hypot(track[i + 30][4] - track[i][4], track[i + 30][5] - track[i][5]) * FPS / 30
          for i in range(0, len(track) - 30, 30)]
    alts = [p[3] for p in track]
    # wind sweep over unknown true heading H of the jet's initial course
    dwe, dwn = W_JET[0] - W_OBJ[0], W_JET[1] - W_OBJ[1]
    air = []
    for H in range(0, 360):
        h = math.radians(H)
        dwx = dwe * math.sin(h) + dwn * math.cos(h)
        dwy = dwe * math.cos(h) - dwn * math.sin(h)
        air.append(math.hypot(v[0] + dwx, v[1] + dwy))
    return {
        "alt_ft_start": alts[0] / FT, "alt_ft_end": alts[-1] / FT,
        "alt_ft_mean": sum(alts) / len(alts) / FT,
        "alt_ft_min": min(alts) / FT, "alt_ft_max": max(alts) / FT,
        "speed_jetair_mps": math.hypot(v[0], v[1]),
        "climb_mps": v[2],
        "airspeed_min_mps": min(air), "airspeed_max_mps": max(air),
        "sea_level_reading_speed_mps": sum(fp) / len(fp),
        "jet_tas_mps": tas,
        "fit_rms": {"az_deg": s_az, "el_deg": s_el, "rng_nm": s_rg},
        "fit_points": {"az": n_az, "el": n_el, "rng": n_rg},
    }


def aaro_two_point():
    # Reproduce AARO Table I two-point estimate from integer readouts.
    pts = [(-49.0, -29.0, 4.0, 25000.0), (-57.0, -35.0, 3.4, 25010.0)]
    tas = 190.0
    bank = math.radians(14.0)
    rc = tas * tas / (G * math.tan(bank))
    phi = (tas * 13.0) / rc
    jet = [(0.0, 0.0), (rc * math.sin(phi), -rc * (1 - math.cos(phi)))]
    obj = []
    for i, (az, el, rg, alt) in enumerate(pts):
        psi = -phi if i == 1 else 0.0
        a, e, R = math.radians(az), math.radians(el), rg * NM
        d = (math.cos(e) * math.cos(psi + a), math.cos(e) * math.sin(psi + a), math.sin(e))
        obj.append((jet[i][0] + R * d[0], jet[i][1] + R * d[1], alt * FT + R * d[2]))
    dist = math.dist(obj[0], obj[1])
    return {"alt_ft_t1": obj[0][2] / FT, "alt_ft_t2": obj[1][2] / FT,
            "dist_m": dist, "speed_mps": dist / 13.0, "turn_radius_m": rc,
            "sea_level_range_nm_at_t1": (25000 * FT / math.sin(math.radians(29))) / NM}


def crosscheck():
    def shown(keys, f):
        v = None
        for kf, kv in keys:
            if kf <= f:
                v = kv
        return v
    t1 = [f for f in range(LOCK_START, END) if shown(az_k, f) == -49 and shown(el_k, f) == -29 and shown(rg_k, f) == 4.0]
    t2 = [f for f in range(LOCK_START, END) if shown(az_k, f) == -57 and shown(el_k, f) == -35 and shown(rg_k, f) == 3.4]
    return {"aaro_t1": "az 49L, el -29, rng 4.0", "sitrec_frames_t1": [min(t1), max(t1)] if t1 else None,
            "aaro_t2": "az 57L, el -35, rng 3.4", "sitrec_frames_t2": [min(t2), max(t2)] if t2 else None,
            "aaro_gap_s": 13.0,
            "gap_possible_s": [r((min(t2) - max(t1)) / FPS, 2), r((max(t2) - min(t1)) / FPS, 2)] if t1 and t2 else None}


cases = {}
for mode in ("round", "trunc"):
    for frame in ("level", "body"):
        for turn in ("left", "right"):
            cases[f"{mode}/{frame}/{turn}"] = solve_case(mode, frame, turn)
cases["round/level/left/az-quadratic"] = solve_case("round", "level", "left", az_deg=2)

# random errors around the primary geometry (level frame, left turn)
mc = []
for i in range(400):
    mc.append(solve_case(random.choice(("round", "trunc")), "level", "left",
                         jitter=0.5, tas_d=random.uniform(-1.6, 1.6),
                         alt_d=random.uniform(0, 10 * FT), bank_d=random.uniform(-1.0, 1.0)))


def band(key):
    v = sorted(m[key] for m in mc)
    return [r(pct(v, 0.025)), r(pct(v, 0.5)), r(pct(v, 0.975))]


prim = cases["round/level/left"]
allc = list(cases.values())
result = {
    "video": "gofast",
    "label": "Site analysis. Not an official finding.",
    "inputs": {
        "jet_alt_ft": JET_ALT_FT, "mach": MACH, "jet_tas_mps_isa": r(prim["jet_tas_mps"]),
        "frames": [LOCK_START, END], "fps": FPS,
        "wind_25k": "52.0 m/s from 255 deg (AARO)", "wind_13k": "30.9 m/s from 265 deg (AARO)",
        "readouts": "Sitrec frame transcriptions of AZ, EL, RNG; horizon tilt for bank",
    },
    "crosscheck_aaro": crosscheck(),
    "aaro_two_point_reproduced": {k: r(v) for k, v in aaro_two_point().items()},
    "primary_case": "round/level/left",
    "cases": {k: {kk: (r(vv) if not isinstance(vv, dict) else {a: r(b, 3) for a, b in vv.items()})
                  for kk, vv in v.items()} for k, v in cases.items()},
    "monte_carlo_primary": {
        "n": len(mc),
        "alt_ft_mean_2.5_50_97.5": band("alt_ft_mean"),
        "speed_jetair_mps_2.5_50_97.5": band("speed_jetair_mps"),
        "airspeed_min_mps_2.5_50_97.5": band("airspeed_min_mps"),
        "airspeed_max_mps_2.5_50_97.5": band("airspeed_max_mps"),
        "climb_mps_2.5_50_97.5": band("climb_mps"),
    },
    "envelope_all_cases": {
        "alt_ft": [r(min(c["alt_ft_min"] for c in allc), 0), r(max(c["alt_ft_max"] for c in allc), 0)],
        "speed_jetair_mps": [r(min(c["speed_jetair_mps"] for c in allc)), r(max(c["speed_jetair_mps"] for c in allc))],
        "airspeed_mps": [r(min(c["airspeed_min_mps"] for c in allc)), r(max(c["airspeed_max_mps"] for c in allc))],
        "sea_level_reading_speed_mps": [r(min(c["sea_level_reading_speed_mps"] for c in allc)), r(max(c["sea_level_reading_speed_mps"] for c in allc))],
    },
}
write_json("gofast.json", result)
import json
print(json.dumps({k: result[k] for k in ("crosscheck_aaro", "aaro_two_point_reproduced", "monte_carlo_primary", "envelope_all_cases")}, indent=1))
for k, v in result["cases"].items():
    print(k, v["alt_ft_mean"], v["alt_ft_start"], v["alt_ft_end"], v["speed_jetair_mps"], v["airspeed_min_mps"], v["airspeed_max_mps"], v["climb_mps"], v["sea_level_reading_speed_mps"])
