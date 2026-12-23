# GoFast round 2: rerun on a second, independent frame reading (Sensor Forensics
# Lab OCR + their horizon-bar bank), with ERA5 and radiosonde winds, the on-screen
# closure (Vc) readout as a check on the range, and an object size bound.
# Run: python3 -I scripts/gofast2.py   (writes out/gofast2.json)
import csv
import math
import os
import random
import sys

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from common import (FT, NM, KT, G, R_EARTH, FPS, transitions, polyfit, polyval, rms, pct,
                    write_json, r)
from sf import SF, symbology, track, az_signed, num, keys_from_series, wind_from

random.seed(25)
sym = symbology("gofast")
N = len(sym["azimuth"])
az = [az_signed(v) for v in sym["azimuth"]]
el = [num(v) for v in sym["elevation"]]
rg = [num(v) for v in sym["range"]]
vc = [num(v) for v in sym["closure"]]
mach = [num(v) for v in sym["mach"]]
alt = [num(v) for v in sym["altitude"]]
trk = track("gofast")
bank_raw = [abs(float(x["bank_deg"])) for x in trk]
START = next(i for i, v in enumerate(rg) if v is not None)   # first frame with RNG shown
END = N - 1


def smooth(seq, n):
    out = []
    for i in range(len(seq)):
        a, b = max(0, i - n // 2), min(len(seq), i + n // 2 + 1)
        out.append(sum(seq[a:b]) / (b - a))
    return out


bank = smooth(bank_raw, 31)


def isa_p_hpa(h_m):
    return 1013.25 * (1 - 2.25577e-5 * h_m) ** 5.25588


# ERA5 profiles by pressure level: (p, height, u, v, T)
prof_p = {}
with open(os.path.join(SF, "era5_gimbal_gofast_profiles.csv")) as f:
    for row in csv.DictReader(f):
        prof_p.setdefault(row["time"], []).append((float(row["level_hpa"]), float(row["height_m"]),
                                                   float(row["u_ms"]), float(row["v_ms"]), float(row["t_k"])))
for t in prof_p:
    prof_p[t].sort()
times = sorted(prof_p)


def at_pressure(t, p):
    L = prof_p[t]
    for i in range(len(L) - 1):
        if L[i][0] <= p <= L[i + 1][0]:
            w = math.log(p / L[i][0]) / math.log(L[i + 1][0] / L[i][0])
            return tuple(L[i][k] + w * (L[i + 1][k] - L[i][k]) for k in (1, 2, 3, 4))
    raise ValueError(p)


def at_height(t, h):
    L = sorted(prof_p[t], key=lambda x: x[1])
    for i in range(len(L) - 1):
        if L[i][1] <= h <= L[i + 1][1]:
            w = (h - L[i][1]) / (L[i + 1][1] - L[i][1])
            return tuple(L[i][k] + w * (L[i + 1][k] - L[i][k]) for k in (2, 3, 4))
    raise ValueError(h)


def nominal(t_list, fn):
    vals = [fn(t) for t in t_list]
    return tuple(sum(v[k] for v in vals) / len(vals) for k in range(len(vals[0])))


NOM = ["2015-01-25T02:00Z", "2015-01-25T03:00Z"]   # GIMBAL file metadata points to 01/25 02 to 03 UTC
P_JET = isa_p_hpa(25000 * FT)                          # pressure altitude readout -> pressure


def keyed(series, start):
    ks = [(f, v) for f, v in keys_from_series(series) if f >= start]
    return ks


def fit_series(series, mode, start, jitter):
    ks = keyed(series, start)
    pts = transitions(ks, mode)
    xs = [(f + random.uniform(-jitter, jitter) - start) / FPS for f, _ in pts]
    ys = [v for _, v in pts]
    c = polyfit(xs, ys, 2)
    return (lambda x, c=c: polyval(c, x)), rms([y - polyval(c, x) for x, y in zip(xs, ys)])


def solve(mode="round", jitter=0.0, turn="left", bank_scale=1.0, t_jet_k=None, h_jet_m=None):
    f_az, s_az = fit_series(az, mode, START, jitter)
    f_el, s_el = fit_series(el, mode, START, jitter)
    f_rg, s_rg = fit_series(rg, mode, START + 10, jitter)
    a_snd = math.sqrt(1.4 * 287.053 * t_jet_k)
    sgn = -1.0 if turn == "left" else 1.0
    psi = x = y = 0.0
    dt = 1.0 / FPS
    pts = []
    for fr in range(START, END + 1):
        t = (fr - START) / FPS
        tas = (mach[fr] or 0.61) * a_snd
        b = math.radians(bank[fr] * bank_scale)
        A, E, R = math.radians(f_az(t)), math.radians(f_el(t)), f_rg(t) * NM
        d = (math.cos(E) * math.cos(psi + A), math.cos(E) * math.sin(psi + A), math.sin(E))
        horiz = R * math.hypot(d[0], d[1])
        pts.append((t, x + R * d[0], y + R * d[1], h_jet_m + R * d[2] + horiz * horiz / (2 * R_EARTH), R, x, y, psi, tas))
        psi += sgn * G * math.tan(b) / tas * dt
        x += tas * math.cos(psi) * dt
        y += tas * math.sin(psi) * dt
    ts = [p[0] for p in pts]
    v = tuple(polyfit(ts, [p[k] for p in pts], 1)[1] for k in (1, 2, 3))
    alts = [p[3] for p in pts]
    # closure: -dR/dt from the fitted range, and what a target fixed in the jet's air would give
    clos_meas = []
    clos_still = []
    for i in range(30, len(pts) - 30, 30):
        dR = (pts[i + 30][4] - pts[i - 30][4]) / (pts[i + 30][0] - pts[i - 30][0])
        clos_meas.append((pts[i][0] + START / FPS, -dR / KT))
        # line of sight unit vector (horizontal part) and jet velocity
        tx, ty, tz = pts[i][1] - pts[i][5], pts[i][2] - pts[i][6], pts[i][3] - h_jet_m
        L = math.sqrt(tx * tx + ty * ty + tz * tz)
        jv = (pts[i][8] * math.cos(pts[i][7]), pts[i][8] * math.sin(pts[i][7]))
        clos_still.append((jv[0] * tx + jv[1] * ty) / L / KT)
    return {"alts": alts, "v": v, "clos_meas": clos_meas, "clos_still": clos_still,
            "fit_rms": (s_az, s_el, s_rg), "tas": pts[0][8]}


def airspeed_sweep(v, w_jet, w_obj):
    dwe, dwn = w_jet[0] - w_obj[0], w_jet[1] - w_obj[1]
    best = (1e9, None)
    worst = 0.0
    for H in range(360):
        h = math.radians(H)
        dwx = dwe * math.sin(h) + dwn * math.cos(h)
        dwy = dwe * math.cos(h) - dwn * math.sin(h)
        s = math.hypot(v[0] + dwx, v[1] + dwy)
        if s < best[0]:
            best = (s, H)
        worst = max(worst, s)
    return best, worst


# jet temperature and geometric altitude from ERA5 at the nominal time
h_jet_g, u_j, v_j, t_j = nominal(NOM, lambda t: at_pressure(t, P_JET))
base = solve(t_jet_k=t_j, h_jet_m=h_jet_g)
base_pa = solve(t_jet_k=t_j, h_jet_m=25000 * FT)
alt_mean_g = sum(base["alts"]) / len(base["alts"])
u_o, v_o, t_o = nominal(NOM, lambda t: at_height(t, alt_mean_g))

mc = []
for i in range(300):
    s = solve(mode=random.choice(("round", "trunc")), jitter=3.0, bank_scale=random.uniform(1.0, 1.065),
              t_jet_k=t_j + random.uniform(-1.5, 1.5), h_jet_m=h_jet_g + random.uniform(-30, 30))
    mc.append((sum(s["alts"]) / len(s["alts"]), math.hypot(s["v"][0], s["v"][1]), s["v"][2]))

# wind across all stored hours (date uncertainty: DoD 01/21 vs file metadata 01/25)
wind_rows = []
for t in times:
    try:
        hj, uj, vj, _ = at_pressure(t, P_JET)
        uo, vo, _ = at_height(t, alt_mean_g)
    except ValueError:
        continue
    (smin, Hmin), smax = airspeed_sweep(base["v"], (uj, vj), (uo, vo))
    wind_rows.append({"time": t, "jet_wind": [r(x) for x in wind_from(uj, vj)], "obj_wind": [r(x) for x in wind_from(uo, vo)],
                      "airspeed_min_mps": r(smin), "drift_heading_deg": Hmin, "airspeed_max_mps": r(smax)})
nom_sweep = airspeed_sweep(base["v"], (u_j, v_j), (u_o, v_o))

# IGRA Jacksonville sounding nearest the nominal time, for comparison with ERA5 and AARO
igra = {}
with open(os.path.join(SF, "igra_USM00072206_gimbal_gofast.csv")) as f:
    for row in csv.DictReader(f):
        if row["time"].startswith("2015-01-25T00") and row["height_m"] and row["wind_speed_ms"]:
            igra.setdefault("rows", []).append((float(row["height_m"]), float(row["wind_speed_ms"]), float(row["wind_dir_deg"])))


def igra_at(h):
    L = sorted(igra.get("rows", []))
    for i in range(len(L) - 1):
        if L[i][0] <= h <= L[i + 1][0]:
            w = (h - L[i][0]) / (L[i + 1][0] - L[i][0])
            return [r(L[i][1] + w * (L[i + 1][1] - L[i][1])), r(L[i][2] + w * (L[i + 1][2] - L[i][2]))]
    return None


# closure readout vs measured range rate
clos_cmp = []
for (t, c_meas), c_still in zip(base["clos_meas"], base["clos_still"]):
    fr = int(round(t * FPS))
    shown = vc[fr] if 0 <= fr < N else None
    clos_cmp.append({"frame": fr, "vc_readout_kt": shown, "minus_dRdt_kt": r(c_meas, 0), "if_object_fixed_in_air_kt": r(c_still, 0)})
diffs = [c["vc_readout_kt"] - c["minus_dRdt_kt"] for c in clos_cmp if c["vc_readout_kt"] is not None]

# size bound from the image track (blob unresolved: major axis vs point spread)
locked = [x for x in trk[START:] if x["obj_found"] == "1"]
major = sorted(float(x["obj_lo_major_px"]) for x in locked)
minor = sorted(float(x["obj_hi_minor_px"]) for x in locked)
deg_per_px = 0.7 / 426.0 * 1.036            # NAR 1.0x across the 426 px active picture, x aspect
R_mid = 3.8 * NM
size = {
    "frames": len(locked),
    "major_px_median": r(pct(major, 0.5), 2), "minor_px_median": r(pct(minor, 0.5), 2),
    "psf_fwhm_px_upper": 5.5,
    "deg_per_px_assumed": r(deg_per_px, 5),
    "length_upper_m_at_3.8nm": r(pct(major, 0.5) * math.radians(deg_per_px) * R_mid, 2),
    "width_upper_m_at_3.8nm": r(pct(minor, 0.5) * math.radians(deg_per_px) * R_mid, 2),
    "note": "blob is near the point-spread width, so these are upper bounds, not sizes",
}

alts_mc = sorted(m[0] / FT for m in mc)
spd_mc = sorted(m[1] for m in mc)
climb_mc = sorted(m[2] for m in mc)
result = {
    "video": "gofast", "round": 2, "label": "Site analysis. Not an official finding.",
    "inputs": {"readouts": "Sensor Forensics Lab OCR, every frame", "bank": "their horizon-bar measurement, 31-frame centred mean",
               "frames": [START, END], "display_update": "6-frame cycle (transition timing +/-3 frames)",
               "era5_time": NOM, "jet_pressure_hpa": r(P_JET),
               "jet_geometric_alt_ft_era5": r(h_jet_g / FT, 0), "jet_temp_k_era5": r(t_j), "jet_tas_mps": r(base["tas"])},
    "altitude_ft": {"primary_geometric_jet": r(alt_mean_g / FT, 0), "if_jet_at_pressure_alt": r(sum(base_pa["alts"]) / len(base_pa["alts"]) / FT, 0),
                    "mc_2.5_50_97.5": [r(pct(alts_mc, q), 0) for q in (0.025, 0.5, 0.975)]},
    "speed_jet_air_mps": {"primary": r(math.hypot(base["v"][0], base["v"][1])), "mc_2.5_50_97.5": [r(pct(spd_mc, q)) for q in (0.025, 0.5, 0.975)]},
    "climb_mps": {"primary": r(base["v"][2], 2), "mc_2.5_50_97.5": [r(pct(climb_mc, q), 2) for q in (0.025, 0.5, 0.975)]},
    "wind_era5_nominal": {"jet_level": [r(x) for x in wind_from(u_j, v_j)], "object_level": [r(x) for x in wind_from(u_o, v_o)],
                          "aaro_jet_level": [52.0, 255.0], "aaro_object_level": [30.9, 265.0],
                          "igra_jax_2015-01-25T00Z_jet_level": igra_at(h_jet_g), "igra_jax_object_level": igra_at(alt_mean_g)},
    "airspeed_mps_nominal_wind": {"min": r(nom_sweep[0][0]), "drift_heading_deg": nom_sweep[0][1], "max": r(nom_sweep[1])},
    "airspeed_mps_all_hours": {"min_of_min": r(min(w["airspeed_min_mps"] for w in wind_rows)), "max_of_min": r(max(w["airspeed_min_mps"] for w in wind_rows)),
                               "min_of_max": r(min(w["airspeed_max_mps"] for w in wind_rows)), "max_of_max": r(max(w["airspeed_max_mps"] for w in wind_rows)),
                               "hours": len(wind_rows)},
    "closure_check": {"readout_minus_measured_kt_mean": r(sum(diffs) / len(diffs), 1), "rms_kt": r(rms(diffs), 1), "n": len(diffs), "rows": clos_cmp},
    "size": size,
    "fit_rms": {"az_deg": r(base["fit_rms"][0], 3), "el_deg": r(base["fit_rms"][1], 3), "rng_nm": r(base["fit_rms"][2], 4)},
    "wind_by_hour": wind_rows,
}
write_json("gofast2.json", result)
import json
print(json.dumps({k: v for k, v in result.items() if k not in ("wind_by_hour",)}, indent=1)[:5000])
