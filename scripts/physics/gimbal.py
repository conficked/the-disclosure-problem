# GIMBAL (Jan 2015): bearings-only range test, altitude vs range, and the
# screen-angle check. No range is shown on screen, so range is the unknown.
# Inputs: Sitrec frame transcriptions (inputs/sitrec/gimbal_data.csv):
# azimuth readout per frame (integer, + = left), horizon tilt used as bank,
# and the object's measured screen angle.
# Method: in the jet's own air mass (wind cancels if the object shares it), a
# target flying straight at constant speed traces a predictable bearing curve
# while the jet turns. For each assumed starting range we fit the best
# constant-velocity track and see how well it matches the readouts.
# Run: python3 -I scripts/gimbal.py   (writes out/gimbal.json)
import csv
import math
import os
import random
import sys

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from common import (FT, NM, KT, G, R_EARTH, FPS, INPUTS, transitions, solve, rms,
                    pct, wrap180, write_json, r)

random.seed(2015)
JET_ALT_FT = 25000.0
EL_DEG = -2.0          # display -2 deg throughout (Peings: -2.0 to -1.95)
TAS_KT = (351.0, 369.0)  # Sitrec 351 kt; Peings et al. 363 to 369 kt

rows = list(csv.DictReader(open(os.path.join(INPUTS, "gimbal_data.csv"), encoding="utf-8-sig")))
N = len(rows)
bank = [float(x["3 bank_angle"]) for x in rows]
az_disp = [float(x["4 azimuth"]) for x in rows]
glare = [float(x["1 glare_angle"]) for x in rows]
az_keys = [(0, az_disp[0])] + [(i, az_disp[i]) for i in range(1, N) if az_disp[i] != az_disp[i - 1]]


def observer(tas_kt, bank_scale=1.0):
    tas = tas_kt * KT
    psi, x, y = 0.0, 0.0, 0.0
    out = []
    dt = 1.0 / FPS
    for f in range(N):
        out.append((x, y, psi))
        w = G * math.tan(math.radians(bank[f] * bank_scale)) / tas
        psi -= w * dt          # left turn: heading decreases
        x += tas * math.cos(psi) * dt
        y += tas * math.sin(psi) * dt
    return out


def obs_points(mode):
    pts = transitions(az_keys, mode)
    return [(f, a) for f, a in pts]


def model_bearings(params, obsv, frames):
    th0, vx, vy, R0 = params
    px, py = R0 * math.cos(th0), R0 * math.sin(th0)
    out = []
    for f in frames:
        t = f / FPS
        fi = min(int(round(f)), N - 1)
        ox, oy, psi = obsv[fi]
        tx, ty = px + vx * t, py + vy * t
        brg = math.atan2(ty - oy, tx - ox)
        out.append(math.degrees(wrap180_rad(psi - brg)))   # az, + = left
    return out


def wrap180_rad(a):
    return (a + math.pi) % (2 * math.pi) - math.pi


def fit_fixed_range(R0, obsv, pts):
    # For a fixed starting range R0, scan the starting bearing finely and, for
    # each, solve the target velocity by weighted linear least squares on the
    # bearing constraint (pseudo-linear estimator). Score by true angular rms.
    frames = [p[0] for p in pts]
    az = [p[1] for p in pts]
    ox0, oy0, psi0 = obsv[0]
    b_obs0 = psi0 - math.radians(az[0])
    obs = []
    for f, a in zip(frames, az):
        fi = min(int(round(f)), N - 1)
        ox, oy, psi = obsv[fi]
        obs.append((f / FPS, ox, oy, psi - math.radians(a)))
    best = None
    for k in range(-150, 151):
        th0 = b_obs0 + math.radians(k * 0.02)
        px, py = R0 * math.cos(th0), R0 * math.sin(th0)
        A = [[0.0, 0.0], [0.0, 0.0]]
        bb = [0.0, 0.0]
        for t, ox, oy, brg in obs:
            if t == 0:
                continue
            sb, cb = math.sin(brg), math.cos(brg)
            row = (t * sb, -t * cb)
            rhs = (ox - px) * sb - (oy - py) * cb
            w = 1.0 / (R0 * R0)
            for i in range(2):
                bb[i] += w * row[i] * rhs
                for j in range(2):
                    A[i][j] += w * row[i] * row[j]
        try:
            vx, vy = solve(A, bb)
        except ZeroDivisionError:
            continue
        m = model_bearings([th0, vx, vy, R0], obsv, frames)
        res = [wrap180(a - b) for a, b in zip(az, m)]
        e = rms(res)
        if best is None or e < best[0]:
            best = (e, (th0, vx, vy), max(abs(x) for x in res))
    e, p, mx = best
    spd = math.hypot(p[1], p[2])
    ox, oy, _ = obsv[N - 1]
    t = (N - 1) / FPS
    tx, ty = R0 * math.cos(p[0]) + p[1] * t, R0 * math.sin(p[0]) + p[2] * t
    R1 = math.hypot(tx - ox, ty - oy)
    # split velocity at mid-clip into across and along the line of sight;
    # the across part is what the bearings pin down, the along part is weak
    fm = N // 2
    ox, oy, _ = obsv[fm]
    t = fm / FPS
    tx, ty = R0 * math.cos(p[0]) + p[1] * t, R0 * math.sin(p[0]) + p[2] * t
    lx, ly = (tx - ox), (ty - oy)
    L = math.hypot(lx, ly)
    along = (p[1] * lx + p[2] * ly) / L
    across = (-p[1] * ly + p[2] * lx) / L
    return {"rms_deg": e, "max_abs_deg": mx, "speed_kt": spd / KT, "across_los_kt": across / KT,
            "along_los_kt": along / KT, "range_end_nm": R1 / NM}


def synthetic_points(obsv, R0_nm, spd_kt, hdg_deg, mode="round"):
    # integer azimuth readout of a straight, constant-speed target
    th0 = obsv[0][2] - math.radians(az_disp[0])
    R0 = R0_nm * NM
    vx, vy = spd_kt * KT * math.cos(math.radians(hdg_deg)), spd_kt * KT * math.sin(math.radians(hdg_deg))
    true = model_bearings([th0, vx, vy, R0], obsv, list(range(N)))
    shown = [float(round(a)) for a in true]
    keys = [(0, shown[0])] + [(i, shown[i]) for i in range(1, N) if shown[i] != shown[i - 1]]
    return transitions(keys, mode), true


def altitude_ft(R_nm, el_deg=EL_DEG):
    R = R_nm * NM
    e = math.radians(el_deg)
    horiz = R * math.cos(e)
    return (JET_ALT_FT * FT + R * math.sin(e) + horiz * horiz / (2 * R_EARTH)) / FT


ranges = [4, 6, 8, 10, 12, 15, 20, 25, 30, 35, 40, 50, 60]
profiles = {}
for tas in TAS_KT:
    for mode in ("round", "trunc"):
        obsv = observer(tas)
        pts = obs_points(mode)
        key = f"tas{int(tas)}/{mode}"
        profiles[key] = {str(R): {k: r(v, 3) for k, v in fit_fixed_range(R * NM, obsv, pts).items()} for R in ranges}
        print(key, [(R, profiles[key][str(R)]["rms_deg"], profiles[key][str(R)]["speed_kt"]) for R in ranges], flush=True)

# identifiability: make a straight target whose readout resembles GIMBAL's,
# round it to whole degrees, and see whether the same fit can find its range.
obsv = observer(TAS_KT[0])
synth = {}
best30 = None
for hdg in range(0, 360, 5):
    for spd in (200, 250, 300, 350, 400, 450):
        _, true = synthetic_points(obsv, 30, spd, hdg)
        err = rms([wrap180(a - b) for a, b in zip(true, az_disp)])
        if best30 is None or err < best30[0]:
            best30 = (err, spd, hdg)
_, s30, h30 = best30
pts30, _ = synthetic_points(obsv, 30, s30, h30)
synth["truth"] = {"range_nm": 30, "speed_kt": s30, "heading_deg": h30, "rms_vs_gimbal_readout_deg": r(best30[0], 3)}
synth["recovered"] = {str(R): {k: r(v, 3) for k, v in fit_fixed_range(R * NM, obsv, pts30).items()} for R in ranges}
print("synthetic", synth, flush=True)

# screen-angle check over the first 700 frames (before the large rotations)
seg = range(0, 701)
g_seg = [glare[i] for i in seg]
b_seg = [bank[i] for i in seg]
rot_check = {
    "frames": [0, 700],
    "bank_change_deg": r(max(b_seg) - min(b_seg)),
    "bank_start_end_deg": [r(b_seg[0]), r(b_seg[-1])],
    "object_screen_angle_range_deg": [r(min(g_seg)), r(max(g_seg))],
    "object_screen_angle_sd_deg": r(math.sqrt(sum((x - sum(g_seg) / len(g_seg)) ** 2 for x in g_seg) / len(g_seg)), 2),
    "object_angle_vs_horizon_change_deg": r((glare[700] + bank[700]) - (glare[0] + bank[0])),
}
# bearing of the line of sight in the jet's air mass, and the jet's own
# velocity across that line
air_bearing = {}
for tas in TAS_KT:
    ob = observer(tas)
    b = [math.degrees(ob[f][2]) - az_disp[f] for f in range(N)]
    los = math.radians(sum(b) / len(b))
    jet_across = []
    for f in range(0, N - 30, 30):
        vx = (ob[f + 30][0] - ob[f][0]) * FPS / 30
        vy = (ob[f + 30][1] - ob[f][1]) * FPS / 30
        jet_across.append((-vx * math.sin(los) + vy * math.cos(los)) / KT)
    disp = (-(ob[-1][0]) * math.sin(los) + ob[-1][1] * math.cos(los))
    air_bearing[f"tas{int(tas)}"] = {
        "bearing_deg_start_min_max_end": [r(b[0]), r(min(b)), r(max(b)), r(b[-1])],
        "jet_across_los_kt_mean": r(sum(jet_across) / len(jet_across)),
        "jet_across_los_displacement_km": r(disp / 1000, 2),
        "parallax_if_object_fixed_in_air_deg": {str(R): r(math.degrees(disp / (R * NM))) for R in (10, 20, 30, 40)},
    }
# an object fixed in the jet's air mass (a balloon riding the same wind):
# only its starting bearing is free
fixed_in_air = {}
for tas in TAS_KT:
    ob = observer(tas)
    pts = obs_points("round")
    frames = [p[0] for p in pts]
    azs = [p[1] for p in pts]
    row = {}
    for R in ranges:
        best = None
        b0 = ob[0][2] - math.radians(azs[0])
        for k in range(-400, 401):
            th0 = b0 + math.radians(k * 0.025)
            m = model_bearings([th0, 0.0, 0.0, R * NM], ob, frames)
            e = rms([wrap180(a - b) for a, b in zip(azs, m)])
            if best is None or e < best:
                best = e
        row[str(R)] = r(best, 3)
    fixed_in_air[f"tas{int(tas)}"] = row
print("fixed_in_air", fixed_in_air, flush=True)

result = {
    "video": "gimbal",
    "air_mass_bearing": air_bearing,
    "fixed_in_air_fit_rms_deg_by_range_nm": fixed_in_air,
    "label": "Site analysis. Not an official finding.",
    "inputs": {"jet_alt_ft": JET_ALT_FT, "el_deg": EL_DEG, "tas_kt": list(TAS_KT), "frames": [0, N - 1],
               "az_transitions": len(az_keys) - 1, "az_start_end": [az_disp[0], az_disp[-1]],
               "bank_start_mid_end": [bank[0], bank[N // 2], bank[-1]]},
    "heading_change_deg": {f"tas{int(t)}": r(-math.degrees(observer(t)[-1][2])) for t in TAS_KT},
    "constant_velocity_fit_by_range_nm": profiles,
    "synthetic_identifiability_test": synth,
    "altitude_ft_by_range_nm": {str(R): r(altitude_ft(R), 0) for R in ranges},
    "altitude_ft_by_range_nm_el_-1.5_-2.5": {str(R): [r(altitude_ft(R, -2.5), 0), r(altitude_ft(R, -1.5), 0)] for R in ranges},
    "screen_angle_check": rot_check,
}
write_json("gimbal.json", result)
print(result["heading_change_deg"], result["altitude_ft_by_range_nm"], rot_check)
