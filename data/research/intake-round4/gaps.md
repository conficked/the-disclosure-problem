# Gaps: round 4

## Priority 1 — claims left without evidence, and why

14 of the 39 non-government-sourced claims now have at least one evidence row (15 rows total). The rest, grouped by the reason no row was written. No row was created without a URL.

### Sources exist but are held by someone else
- `luis-elizondo-2021-ig-complaint` — the complaint filed with the DoD IG on 2021-05-03 is described by Politico, The Hill and the Black Vault archive page, but none of them publishes the filing. The Black Vault page captured in `data/raw/foia/` is a landing page, not the document. Needs the actual IG complaint or the DoD IG case file.
- `luis-elizondo-imminent-visitors-security-issue` — AP's characterization of the book's conclusion. The book is the primary; no data release accompanies it, and the book text is not in this intake.

### No primary exists
- `alex-dietrich-2021-no-predictable-movement`, `-unarmed-vulnerability`, `-no-official-investigation` — all three are her first-hand account on the 60 Minutes broadcast, which is already the claim's source. Nothing independent records what she saw or what the pilots were told in 2004.
- `chad-underwood-2019-bolo-task`, `-little-green-men` — same problem: his interview is the only record.
- `karl-nell-2023-grusch-beyond-reproach` ("beyond reproach") — a character assessment; nothing to cite.
- `karl-nell-2023-uaptf-liaison` — The Debrief's biography. No Army or DoD record of the liaison assignment was located.
- `christopher-mellon-2018-princeton-60k`, `-2018-f15-pnw` — the Princeton radar data and any NORAD/USAF record of the October 2017 intercept attempt are unreleased.
- `christopher-mellon-2025-classification-guide` — he says a guide was created in 2017; no guide has been released or named.
- `bob-lazar-1989-zeta-reticuli`, `-1989-gravity-wave-propulsion`, `-took-element-115` — a briefing claim with no document, a propulsion mechanism with no demonstration, and a sample that has never been produced or inventoried. The element-115 stockpile row covers the material point; these three do not reduce to it.
- `luis-elizondo-2025-paradigm-shift`, `christopher-mellon-2025-biggest-discovery`, `jeremy-corbell-2021-funding-independence` — rhetorical or self-descriptive, nothing checkable.

### Untestable by construction
- `christopher-mellon-2018-us-possesses-nothing` — a negative claim spanning classified programs.

## Priority 2 — hearing video

`sasc-etc-2024-11-19`: the committee's own player URL was recovered from its hearing page, but the player is JavaScript-driven, exposed no HLS manifest, and its duration could not be measured. No official committee YouTube upload exists; the two YouTube copies are third-party and one is visibly trimmed. Duration left null rather than estimated.

## Priority 3 — missing media

- **April–May 2021 Corbell announcement posts**: not recovered. `twitter.com/JeremyCorbell/status/*` CDX for 2021-04-01 to 2021-05-31 returns 60 captures, all of older posts. No capture of the pyramid (8 April) or Omaha (14 May) announcement exists in the archive, and X does not serve the timeline anonymously. The story pages and the YouTube uploads carry the same information and are already staged.
- **Jellyfish**: video located (`7bns_WhNAQM`, 125 s, 2024-01-09). No Wayback capture of the watch URL, so `archive_url` is empty.

## Method notes

- `data/raw/court/lazar-lanl-letter-1990-03-14.pdf` and `lazar-lanl-reply-1990-04-06.pdf` are image-only scans with no text layer. Quotes in `claims/bob-lazar.json` come from the papooselake.org transcription of the same two documents, and the rows say so.
- The AARO Historical Record Report Volume 1 was read from the Internet Archive copy of the media.defense.gov PDF (media.defense.gov returns 403 to this host). Page-level quotes in that file are verbatim from that copy.
- `records` still carries the two-digit-year pivot documented in `docs/EXPANSION_PLAN.md`; untouched.
