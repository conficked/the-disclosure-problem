# FLIR1 (Nimitz, Nov 2004): what the readouts can and cannot say.
# Inputs: Sitrec frame transcriptions of the ATFLIR azimuth, elevation, field of
# view and mode readouts (inputs/sitrec/flir1_*.csv); ATFLIR fields of view
# (NAR 0.7 deg at zoom 1, 0.35 deg at zoom 2; MFOV 3 deg; WFOV 6 deg);
# Knuth, Powell and Reali (Entropy 2019) for the exit segment (32 frames,
# about 0.53 s of acceleration, 606 px = 0.7 deg at NAR zoom 1).
# No range, altitude or airspeed is shown on screen in this clip.
# Run: python3 -I scripts/flir1.py   (writes out/flir1.json)
import math
import os
import sys

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from common import NM, G, FPS, read_keyframes, write_json, r

FRAMES = 2289
az = read_keyframes("flir1_az.csv")
el = read_keyframes("flir1_el.csv")
fov_rows = []
import csv
from common import INPUTS
with open(os.path.join(INPUTS, "flir1_fov.csv"), encoding="utf-8-sig") as f:
    rd = csv.reader(f)
    next(rd)
    for row in rd:
        if row and row[0]:
            fov_rows.append((int(row[0]), row[2], int(row[3])))
FOV_DEG = {"NAR": 0.7, "MFOV": 3.0, "WFOV": 6.0}


def fov_at(fr):
    cur = fov_rows[0]
    for x in fov_rows:
        if x[0] <= fr:
            cur = x
    name, zoom = cur[1], cur[2]
    return FOV_DEG[name] / zoom


# 1. slow azimuth drift over the clip
az0, az1 = az[0][1], az[-1][1]
t_span = (az[-1][0] - az[0][0]) / FPS
rate_deg_s = (az1 - az0) / t_span
drift = {
    "az_first_last_deg": [az0, az1], "span_s": r(t_span), "mean_rate_deg_s": r(rate_deg_s, 3),
    "readout_step_deg": 1,
    "relative_cross_speed_kt_by_range_nm": {str(R): r(abs(math.radians(rate_deg_s)) * R * NM / (NM / 3600), 0)
                                            for R in (5, 10, 20, 30, 40)},
}

# 2. the exit: Knuth et al. read about 0.53 s of acceleration as the object
# leaves the narrow field of view. Angular acceleration from moving half a
# field of view from rest in that time, and what it means at each range.
exit_rows = {}
for label, half_fov in (("NAR zoom 2 (0.35 deg FOV)", 0.175), ("NAR zoom 1 (0.7 deg FOV)", 0.35)):
    for tsec in (0.53, 1.07):
        a_ang = 2 * math.radians(half_fov) / tsec ** 2
        exit_rows[f"{label}, {tsec} s"] = {str(R): r(a_ang * R * NM / G, 0) for R in (2, 5, 10, 20, 30, 40)}

# 3. readout events in the last seconds
late = [(f, n, z, r(fov_at(f), 3)) for f, n, z in fov_rows if f >= 2000]
mode = read_keyframes("flir1_mode.csv")
result = {
    "video": "flir1",
    "label": "Site analysis. Not an official finding.",
    "inputs": {"frames": FRAMES, "fps": FPS, "duration_s": r(FRAMES / FPS),
               "el_readout_deg": [v for _, v in el],
               "on_screen_range_altitude_airspeed": "none shown"},
    "az_drift": drift,
    "exit_lateral_accel_g_by_range_nm": exit_rows,
    "pod_motion_vs_readout": {
        "fov_deg_nar_zoom2": 0.35, "fov_deg_nar_zoom1": 0.7, "az_readout_step_deg": 1,
        "note": "A pod slew large enough to move the object out of frame is smaller than one azimuth step, so the readout cannot tell object motion from pod motion."},
    "late_fov_events_frame_name_zoom_fovdeg": late,
    "late_fov_events_time_s": [r(f / FPS) for f, _, _, _ in late],
    "mode_changes_frame": mode,
    "angular_size_formula": "range_m = length_m / (pixels * (FOV_deg / 606) * pi / 180); not evaluated, pixel width not re-measured",
    "example_range_nm_for_12.2m_object_at_zoom2": {str(px): r(12.2 / (px * (0.35 / 606) * math.pi / 180) / NM, 1) for px in (10, 20, 40)},
}
write_json("flir1.json", result)
import json
print(json.dumps(result, indent=1))
