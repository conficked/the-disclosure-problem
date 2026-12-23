# FLIR1 round 2: on-screen altitude and Mach (second frame reading), elevation
# geometry (object height vs range), object size in pixels, and what the frames
# show at the end of the clip. Sensor Forensics Lab per-frame data.
# Run: python3 -I scripts/flir1_2.py   (writes out/flir1_2.json)
import math
import os
import sys

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from common import FT, NM, KT, FPS, R_EARTH, pct, write_json, r
from sf import symbology, track, num, az_signed

sym = symbology("flir1_navy")
N = len(sym["azimuth"])
trk = track("flir1_navy")
alt = [num(v) for v in sym["altitude"]]
mach = [num(v) for v in sym["mach"]]
ias = [num(v) for v in sym["airspeed"]]
zoom = [num(v) for v in sym["zoom"]]
fov = sym["fov"]
sensor = sym["sensor"]
bank = [float(x["bank_deg"]) for x in trk if x["bank_deg"]]
ALT_FT = 20000.0
T_JET = 248.75 + 4.91          # ISA at 20,000 ft + ERA5 offset (Sensor Forensics Lab results.json dT_jet_K)
a_snd = math.sqrt(1.4 * 287.053 * T_JET)
m_vals = [m for m in mach if m]
tas = sum(m_vals) / len(m_vals) * a_snd

# 1. elevation: the readout is +6 then +5 (no minus sign, unlike GIMBAL and GoFast),
# so the line of sight points above the jet's horizon. Object height vs range.
def height_ft(R_nm, el_deg):
    R = R_nm * NM
    e = math.radians(el_deg)
    hz = R * math.cos(e)
    return (ALT_FT * FT + R * math.sin(e) + hz * hz / (2 * R_EARTH)) / FT

ranges = [1, 2, 5, 10, 20, 30, 40]
elev = {str(R): {"el_5.5": r(height_ft(R, 5.5), 0), "el_1.5_if_pitch_referenced": r(height_ft(R, 1.5), 0), "el_6.5": r(height_ft(R, 6.5), 0)} for R in ranges}

# 2. size: blob length in px, scaled to NAR 1.0x (0.7 deg over the 244 px active picture)
ir = [(float(x["obj_lo_major_px"]) / (zoom[i] or 1), float(x["obj_hi_minor_px"]) / (zoom[i] or 1))
      for i, x in enumerate(trk) if x["obj_found"] == "1" and sensor[i] == "IR" and fov[i] == "NAR" and zoom[i]]
tv = [(float(x["obj_lo_major_px"]) / (zoom[i] or 1)) for i, x in enumerate(trk) if x["obj_found"] == "1" and sensor[i] == "TV" and fov[i] == "NAR" and zoom[i]]
maj = sorted(a for a, _ in ir)
mnr = sorted(b for _, b in ir)
deg_px = 0.7 / 244.0
ang_major = math.radians(pct(maj, 0.5) * deg_px)
ang_tv = math.radians(pct(sorted(tv), 0.5) * deg_px) if tv else None
size = {
    "ir_frames": len(ir), "tv_frames": len(tv),
    "ir_major_px_at_nar1_median": r(pct(maj, 0.5), 2), "ir_minor_px_at_nar1_median": r(pct(mnr, 0.5), 2),
    "tv_major_px_at_nar1_median": r(pct(sorted(tv), 0.5), 2) if tv else None,
    "deg_per_px_nar1": r(deg_px, 5),
    "ir_angular_length_mrad": r(ang_major * 1000, 3),
    "range_nm_if_length_m": {str(L): r(L / ang_major / NM, 1) for L in (12.2, 17.1)},
    "range_nm_if_length_m_tv": {str(L): r(L / ang_tv / NM, 1) for L in (12.2, 17.1)} if ang_tv else None,
    "note": "12.2 m = 40 ft (Fravor's Tic Tac); 17.1 m = F/A-18 length. IR glare and blur enlarge the blob, so true size is smaller than the blob and the real range is larger than these at a given size.",
}

# 3. end of clip: object position and detection through the last field-of-view changes
end = []
for f in range(2080, N, 4):
    x = trk[f]
    end.append({"frame": f, "t_s": r(f / FPS, 2), "fov": fov[f], "zoom": zoom[f], "found": x["obj_found"] == "1",
                "dx_from_centre_px": r(float(x["obj_lo_cx"]) - (52 + 122), 1) if x["obj_found"] == "1" and x["obj_lo_cx"] else None,
                "snr": r(float(x["obj_snr"]), 1), "bg_dx_px_per_frame": r(float(x["bg_dx"]), 2), "bg_match": r(float(x["bg_ncc"]), 2)})
last_found_near_centre = max(e["frame"] for e in end if e["found"] and e["dx_from_centre_px"] is not None and abs(e["dx_from_centre_px"]) < 10)

rng_vals = sym["range"]
first_rng = next((i for i, v in enumerate(rng_vals) if v is not None), None)
result = {
    "video": "flir1", "round": 2, "label": "Site analysis. Not an official finding.",
    "on_screen": {"altitude_ft": [min(a for a in alt if a), max(a for a in alt if a)],
                  "mach": [min(m_vals), max(m_vals)], "ias_kt": [min(v for v in ias if v), max(v for v in ias if v)],
                  "range_readout": f"blank to frame {first_rng}, then {rng_vals[first_rng]} to the end (meaning undocumented; not used as a range)",
                  "bank_deg_measured": [r(min(bank), 1), r(max(bank), 1)]},
    "jet_tas_kt": r(tas / KT, 0), "jet_temp_k": r(T_JET, 1),
    "bearings_note": "the jet flies wings level (bank within 2 deg), so the azimuth drift alone cannot give range",
    "object_height_ft_by_range_nm": elev,
    "size": size,
    "end_of_clip": {"last_frame_object_found_near_centre": last_found_near_centre, "rows": end},
}
write_json("flir1_2.json", result)
import json
print(json.dumps({k: v for k, v in result.items() if k != "end_of_clip"}, indent=1))
print("last near centre", last_found_near_centre)
