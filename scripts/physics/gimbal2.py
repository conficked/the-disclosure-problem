# GIMBAL round 2.
# 1. Pod roll model: the roll angle the ATFLIR pod needs to point at the object,
#    from the readouts and the jet's bank and pitch, against the object's measured
#    rotation on screen. A glare fixed in the pod's optics turns when the pod rolls;
#    a physical object has no reason to.
# 2. Range tests rerun on the second frame reading (Sensor Forensics Lab OCR and
#    horizon bank), with TAS from the Mach readout and the ERA5 temperature, and
#    with their cloud-derived heading history as an alternative to the bank formula.
# Run: python3 -I scripts/gimbal2.py   (writes out/gimbal2.json)
import csv
import math
import os
import sys

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from common import FT, NM, KT, G, FPS, INPUTS, transitions, solve, rms, wrap180, write_json, r
from sf import SF, symbology, track, az_signed, num, keys_from_series

sym = symbology("gimbal")
N = len(sym["azimuth"])
az = [az_signed(v) for v in sym["azimuth"]]          # + = right
mach = [num(v) for v in sym["mach"]]
trk = track("gimbal")
bank_sf = [-float(x["bank_deg"]) for x in trk]       # their bar angle; left bank comes out negative, flip to + = left
glare_sf = []
for x in trk:
    glare_sf.append(float(x["obj_lo_angle_deg"]) if x["obj_found"] == "1" else None)
sit = list(csv.DictReader(open(os.path.join(INPUTS, "gimbal_data.csv"), encoding="utf-8-sig")))
glare_sit = [float(x["1 glare_angle"]) for x in sit]
bank_sit = [float(x["3 bank_angle"]) for x in sit]
cloud = list(csv.DictReader(open(os.path.join(SF, "gimbal_turn_rate_era5_fov035.csv"))))
omega_cloud = [float(x["omega_cloud_lab"]) for x in cloud]   # deg/s


def smooth(seq, n):
    out = []
    for i in range(len(seq)):
        a, b = max(0, i - n // 2), min(len(seq), i + n // 2 + 1)
        vals = [v for v in seq[a:b] if v is not None]
        out.append(sum(vals) / len(vals) if vals else None)
    return out


def unwrap(seq, period=180.0):
    out, off, prev = [], 0.0, None
    for v in seq:
        if v is None:
            out.append(None)
            continue
        if prev is not None:
            d = v + off - prev
            while d > period / 2:
                off -= period
                d -= period
            while d < -period / 2:
                off += period
                d += period
        out.append(v + off)
        prev = out[-1]
    return out


def az_true_series():
    pts = transitions(keys_from_series(az), "round")
    out = []
    j = 0
    for f in range(N):
        while j + 1 < len(pts) - 1 and pts[j + 1][0] < f:
            j += 1
        (f0, v0), (f1, v1) = pts[j], pts[j + 1]
        out.append(v0 + (v1 - v0) * (f - f0) / (f1 - f0))
    return out


AZ = az_true_series()


def pod_roll(el_deg, pitch0, bank):
    # level frame: x forward (heading), y right, z up
    out = []
    for f in range(N):
        A, E = math.radians(AZ[f]), math.radians(el_deg)
        d = (math.cos(E) * math.cos(A), math.cos(E) * math.sin(A), math.sin(E))
        th = math.radians(pitch0 / max(0.2, math.cos(math.radians(bank[f]))))
        b = math.radians(bank[f])                      # + = left bank
        fwd = (math.cos(th), 0.0, math.sin(th))
        up1 = (-math.sin(th), 0.0, math.cos(th))
        rgt1 = (0.0, 1.0, 0.0)

        def rot(v):
            # rotate about fwd by b: positive tilts the top to the left (left bank)
            k = fwd
            kxv = (k[1] * v[2] - k[2] * v[1], k[2] * v[0] - k[0] * v[2], k[0] * v[1] - k[1] * v[0])
            kv = sum(k[i] * v[i] for i in range(3))
            return tuple(v[i] * math.cos(b) + kxv[i] * math.sin(b) + k[i] * kv * (1 - math.cos(b)) for i in range(3))
        up, rgt = rot(up1), rot(rgt1)
        dr = sum(d[i] * rgt[i] for i in range(3))
        du = sum(d[i] * up[i] for i in range(3))
        out.append(math.degrees(math.atan2(dr, -du)))   # 0 = straight down, + toward the right wing
    return unwrap(out, 360.0)


def segment_change(series, a, b):
    va = [v for v in series[a:a + 15] if v is not None]
    vb = [v for v in series[b - 15:b] if v is not None]
    return sum(vb) / len(vb) - sum(va) / len(va)


bank_s = smooth(bank_sf, 31)
g_sf = smooth(unwrap(glare_sf), 9)
g_sit = unwrap(glare_sit)

roll_runs = {}
for pitch in (0.0, 3.6):
    for el in (-2.5, -2.0, -1.5):
        roll_runs[f"pitch{pitch}/el{el}"] = pod_roll(el, pitch, bank_s)
primary = roll_runs["pitch3.6/el-2.0"]

windows = [(0, 700), (700, 1031), (0, 1031)]
roll_vs_glare = []
for a, b in windows:
    row = {"frames": [a, b - 1],
           "object_screen_rotation_deg_sf": r(segment_change(g_sf, a, b)),
           "object_screen_rotation_deg_sitrec": r(segment_change(g_sit, a, b)),
           "horizon_rotation_deg": r(segment_change(bank_s, a, b)),
           "pod_roll_change_deg": {k: r(segment_change(v, a, b)) for k, v in roll_runs.items()}}
    roll_vs_glare.append(row)

# relative to the horizon: does the object's angle change with the jet's bank,
# or with the pod's roll minus the bank?
def corr(xs, ys):
    pairs = [(x, y) for x, y in zip(xs, ys) if x is not None and y is not None]
    mx = sum(p[0] for p in pairs) / len(pairs)
    my = sum(p[1] for p in pairs) / len(pairs)
    sxy = sum((p[0] - mx) * (p[1] - my) for p in pairs)
    sxx = sum((p[0] - mx) ** 2 for p in pairs)
    syy = sum((p[1] - my) ** 2 for p in pairs)
    return sxy / math.sqrt(sxx * syy)

# timing: where the pod must roll fastest vs where the object turns fastest
def rate(series, step=6):
    out = [None] * N
    for f in range(step, N - step):
        if series[f - step] is not None and series[f + step] is not None:
            out[f] = (series[f + step] - series[f - step]) / (2 * step) * FPS
    return out

roll_rate = rate(primary)
glare_rate = rate(g_sf)
top_roll = sorted([f for f in range(N) if roll_rate[f] is not None], key=lambda f: -abs(roll_rate[f]))[:60]
top_glare = sorted([f for f in range(N) if glare_rate[f] is not None], key=lambda f: -abs(glare_rate[f]))[:60]
timing = {
    "pod_roll_rate_peak_frames": [min(top_roll), max(top_roll)],
    "pod_roll_rate_max_deg_s": r(max(abs(roll_rate[f]) for f in top_roll)),
    "object_rotation_rate_peak_frames": [min(top_glare), max(top_glare)],
    "object_rotation_rate_max_deg_s": r(max(abs(glare_rate[f]) for f in top_glare)),
    "sitrec_step_rotation_keyframes": "710-722, 815-830, 863-878, 973-985",
    "az_crosses_zero_frame": next(f for f in range(N) if AZ[f] >= 0),
    "corr_object_rate_vs_roll_rate_frames_700_1030": r(corr(glare_rate[700:1025], roll_rate[700:1025]), 2),
    "corr_object_rate_vs_roll_rate_frames_0_700": r(corr(glare_rate[6:700], roll_rate[6:700]), 2),
}

# 2. range tests with TAS from Mach and ERA5 temperature
T_JET = 238.62 + 8.81        # ISA at 25,000 ft + ERA5 offset at the nominal time (Sensor Forensics Lab, results.json dT_jet_K)
a_snd = math.sqrt(1.4 * 287.053 * T_JET)


def observer(heading_source):
    psi = x = y = 0.0
    dt = 1.0 / FPS
    out = []
    for f in range(N):
        tas = (mach[f] or 0.585) * a_snd
        out.append((x, y, psi, tas))
        if heading_source == "bank":
            w = G * math.tan(math.radians(bank_s[f])) / tas
        else:
            w = -math.radians(omega_cloud[min(f, len(omega_cloud) - 1)])
        psi -= w * dt
        x += tas * math.cos(psi) * dt
        y += tas * math.sin(psi) * dt
    return out


def bearings(th0, vx, vy, R0, obsv, frames):
    px, py = R0 * math.cos(th0), R0 * math.sin(th0)
    out = []
    for f in frames:
        fi = min(int(round(f)), N - 1)
        ox, oy, psi, _ = obsv[fi]
        t = f / FPS
        brg = math.atan2(py + vy * t - oy, px + vx * t - ox)
        out.append(math.degrees((brg - psi + math.pi) % (2 * math.pi) - math.pi))   # + = right
    return out


def fit(R_nm, obsv, pts, fixed_in_air=False):
    R0 = R_nm * NM
    frames = [p[0] for p in pts]
    azs = [p[1] for p in pts]
    b0 = obsv[0][2] + math.radians(azs[0])
    best = None
    for k in range(-200, 201):
        th0 = b0 + math.radians(k * 0.02)
        if fixed_in_air:
            vx = vy = 0.0
        else:
            px, py = R0 * math.cos(th0), R0 * math.sin(th0)
            A = [[0.0, 0.0], [0.0, 0.0]]
            bb = [0.0, 0.0]
            for f, a in zip(frames, azs):
                t = f / FPS
                if t == 0:
                    continue
                ox, oy, psi, _ = obsv[min(int(round(f)), N - 1)]
                brg = psi + math.radians(a)
                sb, cb = math.sin(brg), math.cos(brg)
                row = (t * sb, -t * cb)
                rhs = (ox - px) * sb - (oy - py) * cb
                for i in range(2):
                    bb[i] += row[i] * rhs
                    for j in range(2):
                        A[i][j] += row[i] * row[j]
            try:
                vx, vy = solve(A, bb)
            except ZeroDivisionError:
                continue
        m = bearings(th0, vx, vy, R0, obsv, frames)
        e = rms([wrap180(a - b) for a, b in zip(azs, m)])
        if best is None or e < best[0]:
            best = (e, math.hypot(vx, vy) / KT)
    return best


pts = transitions(keys_from_series(az), "round")
ranges = [6, 8, 10, 15, 20, 30, 40, 60]
range_tests = {}
for src in ("bank", "cloud"):
    obsv = observer(src)
    range_tests[src] = {
        "heading_change_deg": r(-math.degrees(obsv[-1][2])),
        "fixed_in_air_rms_deg": {str(R): r(fit(R, obsv, pts, True)[0], 3) for R in ranges},
        "straight_rms_deg": {str(R): r(fit(R, obsv, pts)[0], 3) for R in ranges},
    }
    print(src, range_tests[src], flush=True)

# size and brightness through the clip (glare vs geometry)
major = [float(x["obj_lo_major_px"]) for x in trk if x["obj_found"] == "1"]
q = len(major) // 4
size_trend = {"major_px_first_quarter_mean": r(sum(major[:q]) / q, 2), "major_px_last_quarter_mean": r(sum(major[-q:]) / q, 2),
              "change_pct": r(100 * (sum(major[-q:]) / q / (sum(major[:q]) / q) - 1), 1),
              "note": "Sensor Forensics Lab flag: blob saturated on 64 percent of frames and under 3x the point spread, so size is not range-informative"}

result = {
    "video": "gimbal", "round": 2, "label": "Site analysis. Not an official finding.",
    "inputs": {"readouts": "Sensor Forensics Lab OCR", "bank": "their horizon-bar measurement, 31-frame centred mean",
               "pitch_deg": "0 or 3.6 / cos(bank) (Sitrec jet pitch)", "el_deg": [-2.5, -2.0, -1.5],
               "jet_temp_k": r(T_JET), "tas_kt_from_mach_0.585": r(0.585 * a_snd / KT)},
    "pod_roll_vs_object_rotation": roll_vs_glare,
    "timing": timing,
    "range_tests": range_tests,
    "size_trend": size_trend,
}
write_json("gimbal2.json", result)
import json
print(json.dumps({k: result[k] for k in ("inputs", "pod_roll_vs_object_rotation", "timing", "size_trend")}, indent=1))
