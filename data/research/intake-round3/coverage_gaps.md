# Coverage gaps after the round-3 inventory

Built from `known_index.json` (5,114 items; commit `ce025b6` on `intake-round3`). Figures are counts in `data/uap.db` as of 2026-11-23.

## Headline numbers

- 239 claims, 184 `claim_evidence` rows. **123 claims have no evidence row at all.**
- 93 claims use a non-government URL as `primary_source_url`; **39 of those have no evidence row either** — the claim rests on a news page and nothing else.
- 6 hearings, all with transcripts, **1 with a `video_url`**.

## Gap list

**1. Hearing-transcript claims with no media or finding link (77 claims).**
Every govinfo.gov claim is a transcript quote. That is a valid primary source, but the row cannot show what was on screen when the quote was delivered. The May 2022 hearing is the clearest case: transcript p. 16 has Bray narrating footage that is in no table. Fix is a hearing video URL plus, where footage is shown, a timestamp.

**2. Claims that never leave the news layer (39 claims).**
Examples, by person: `bob-lazar` (Nevada Current, Rolling Stone, Vice — 8 rows), `christopher-mellon` (Washington Post opinion, The Hill opinion), `alex-dietrich` (CBS `60 Minutes`), `luis-elizondo` (CBS, AP book review, The Debrief). For Lazar the primary would be court/education/LANL records, most of which are already captured under `data/raw/court/` but not linked as evidence.

**3. Three people with claims and zero evidence rows.**
`jeffrey-nuccetelli` (7 claims, all September 2025 hearing), `joe-spielberger` (1), `hal-puthoff` (1). Nuccetelli's are the most consequential — five incidents, a triangle entry point, records held, witnesses intimidated — and none has a supporting or contradicting artifact attached.

**4. Incidents with claims but no media row.**
- USS Russell "pyramids", July 2019 — no `records`, `dvids_assets`, `dvids_search`, `aaro_media` or `nara_items` row. Addressed in round 3 by candidates; still no government release of the footage.
- USS Omaha "sphere", July 2019 — same. `jeremy-corbell-2021-omaha-sphere-transmedium` is corroborated only as to provenance.
- "Jellyfish" UAP, Iraq 2018 — Corbell's raw upload exists (2024-01-09 X post is already in `x_sources`) but the video file row does not.
- 2024 New Jersey drones — two joint DHS/FBI/FAA statements are in `official_findings`, but no claim rows hang off them.

**5. Official statements carried secondhand.**
- April 2021 Gough/Navy confirmation of the pyramid imagery: no defense.gov or navy.mil page. It was an emailed press response; the only documentary trace is the reporter's incoming email in FOIA release 21-F-0946 p. 4, which does **not** include Gough's reply.
- DoD "jellyfish" non-comment (Jan 2024): cited through NewsNation only.
- Bray's "reasonably confident" drone assessment: cited in `scott-bray-2022-triangles-were-uas`, but not linked to the Corbell claims it actually answers.

**6. Hearings without video.**
`house-intel-2022-05-17`, `house-oversight-2023-07-26`, `house-oversight-2024-11-13`, `sasc-etc-2024-11-19`, `house-oversight-2025-09-09`. Only `sasc-etc-2023-04-19` has one. The 2025 hearing is the newest and has four Corbell / Nuccetelli / Borland claims riding on it with no audiovisual record attached.

**7. Source recency.**
`records` covers PURSUE tranches 1–8 through 2026-11-20. The Wayback capture of `war.gov/UFO/` taken 2026-11-23 still shows Release 08, so no tranche 9 exists yet. Both war.gov and aaro.mil now return Akamai "Access Denied" to this host, so future tranche detection has to run through the Wayback CDX route.

**8. X coverage starts late.**
No `@JeremyCorbell` posts before 2023-03-07, so the April–May 2021 release announcements are absent from `x_sources`. Same for `@LueElizondo` (earliest 2021-11-24). Any claim that depends on the original announcement post is currently sourced to a URL in a different table.
