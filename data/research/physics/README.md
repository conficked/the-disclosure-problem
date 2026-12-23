# physics breakdowns (site analysis)

The site's own math on UAP videos. Not official findings.

- `sitrec/`: frame-indexed readout transcriptions from Mick West's Sitrec (MIT), copied unchanged. SOURCE.md, SHA256SUMS.
- `sensor_forensics/`: per-frame OCR readouts, object and horizon measurements, and ERA5 and NOAA radiosonde winds from the Sensor Forensics Lab (MIT), copied unchanged. SOURCE.md, SHA256SUMS. Only data files; none of their code is used.
- `../../scripts/physics/`: Python stdlib only. Round 1: `gofast.py`, `gimbal.py`, `flir1.py`. Round 2: `gofast2.py`, `gimbal2.py`, `flir1_2.py`. Readout cross-check: `xcheck.py`. Each writes `out/<name>.json`.
- Page text lives in `site/data/site/breakdowns.json`; its numbers come from `out/`.
