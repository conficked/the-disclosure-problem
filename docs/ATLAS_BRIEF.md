# Atlas brief: claim-level cross-checks

## Mission

This is a data-intake mission, not a product build. Compile sourced, structured rows for later review. Do not build apps, UIs, analysis layers, or heavy tooling. Do not delete or overwrite existing government-record tables. Do not overclaim in either direction: record what is verifiable, contradicted, unverified, or unfalsifiable, and include prosaic or classified-program explanations only where sources actually support them.

The maintainer's working hypothesis, to be tested rather than assumed: public UAP "disclosure" claims are either baseless or are our own military / classified programs being tested against openly acknowledged platforms and crews (for example, objects seen by Navy pilots on training ranges). The database should make that hypothesis checkable, not declare it proven.

## Where to write

Write one file per person:

- `data/research/atlas/<person_id>.json`

Optional CSV with the same columns is fine as `<person_id>.csv` beside it. Do not invent new schema fields without adding them to `scripts/schema_expansion.sql` and noting the change. After review, rows should be loadable into `claims` and `claim_evidence`.

Use the `person_id` slugs in `data/seed/people.csv`. Priority order:

1. jeremy-corbell, bob-lazar, george-knapp, david-grusch
2. Claims made in *The Age of Disclosure* (2025, dir. Dan Farah) — film-level claims and per-speaker claims
3. Remaining hearing witnesses and frequent principals: luis-elizondo, ryan-graves, david-fravor, christopher-mellon, tim-gallaudet, karl-nell, jay-stratton, plus other seeded people as time allows

## Claims table

One row per discrete claim, not per interview or per person.

| Field | Required | Notes |
|---|---|---|
| `claim_id` | yes | Stable slug, unique. Pattern: `<person_id>-<yyyy>-<short-topic>` plus a suffix if needed (`david-grusch-2023-crash-retrievals`). |
| `person_id` | yes | FK to `people`. The person who made the claim. |
| `claim_date` | when known | ISO date, or month/year if that is all the source supports. |
| `venue` | yes | One of: `congressional_testimony`, `sworn_statement`, `interview`, `documentary`, `x_post`, `book`, `article`, `hearing_qa`, `speech`, `written_statement`. |
| `venue_detail` | recommended | E.g. `House Oversight, July 26, 2023, oral testimony` or `The Age of Disclosure (2025)`. |
| `quote_text` | yes | Exact quote preferred. If you must paraphrase, set `quote_type` accordingly and stay close to the source. |
| `quote_type` | yes | `exact` or `paraphrase`. |
| `primary_source_url` | yes | The best primary URL: transcript, written statement, video with timestamp if possible, official page, or allowlisted post. |
| `primary_source_title` | recommended | |
| `claim_type` | recommended | One or more, comma-separated: `crash_retrieval`, `non_human_biologics`, `nhi_craft`, `government_coverup`, `sensor_data`, `first_hand_witness`, `second_hand`, `program_name`, `location`, `date_specific`, `reverse_engineering`, `classified_program_misID`, `prosaic_explanation`, `retaliation`, `legacy_program`. |
| `verification_status` | yes | Exactly one of the four values below. |
| `verification_notes` | recommended | Short, sourced explanation of the status. No rhetoric. |
| `related_record_ids` | optional | Comma-separated existing PURSUE `record_id` values, or other table pointers. |
| `ingested_at` | yes | ISO timestamp. |

### Verification statuses

- `corroborated` — independent primary evidence supports this specific claim (not merely that the speaker said it, and not a related but different claim)
- `contradicted` — primary evidence or an official finding conflicts with this specific claim
- `unverified` — insufficient public evidence to corroborate or contradict
- `unfalsifiable` — the claim is framed so that public evidence cannot test it (unidentifiable unnamed sources, inaccessible classified programs with no checkable details, etc.)

A sworn statement is still a claim. "He testified it under oath" does not make a row `corroborated`. Official silence is not corroboration. An AARO finding that addresses the same topic may `contradict` or remain only contextual, depending on whether it actually meets the same claim.

## Evidence / official findings link rows

Write these as `claim_evidence` objects inside the same person file (array `evidence` keyed by `claim_id`).

| Field | Required | Notes |
|---|---|---|
| `claim_id` | yes | |
| `relationship` | yes | `supports`, `contradicts`, `official_finding`, or `contextual` |
| `source_kind` | recommended | `aaro_report`, `odni_report`, `dod_statement`, `foia`, `dow_release`, `testimony`, `news`, `x_post`, `academic`, `hearing_transcript`, `case_resolution` |
| `source_title` | recommended | |
| `source_url` | yes | |
| `source_date` | when known | |
| `excerpt` | recommended | Short relevant passage |
| `notes` | optional | |

Seeded official findings, with URLs, are in `data/seed/official_findings.csv` and, after migration, the `official_findings` table. Start with:

- AARO Historical Record Report Vol. I (https://www.aaro.mil/Portals/136/PDFs/AARO_Historical_Record_Report_Vol_1_2024.pdf)
- ODNI preliminary assessment (2021) and the 2022, FY2023, FY2024 annual reports
- NASA Independent Study Team report
- AARO case papers already in `aaro_documents` (GoFast, parallax, Starlink flaring, Kona Blue, etc.)
- Hearing transcripts in `data/seed/hearings.csv`
- PURSUE / DOW release records already in `records` when a claim points at a specific file or incident

## People already seeded

See `data/seed/people.csv` (53 rows). `in_age_of_disclosure` is 1 only when the person was listed on the Prime Video, IMDb, or TV Guide pages checked on 2026-11-22. The official film site says 34 insiders appear but does not name them; treat unlisted "34 insiders" as incomplete until a better primary list exists.

Notable holes: no authentic X accounts were found for George Knapp, David Grusch, or Bob Lazar. `@DoD_AARO` is a parody account; the official AARO account is `@DoW_AARO`. `@gknapp` and `@GeorgeKnapp` are not the journalist. `@ChrisMellon` is not Christopher Mellon; use `@ChrisKMellon`.

## Suggested JSON shape

```json
{
  "person_id": "david-grusch",
  "prepared_at": "2026-11-22T00:00:00Z",
  "sources_consulted": [
    {"title": "...", "url": "..."}
  ],
  "claims": [
    {
      "claim_id": "david-grusch-2023-crash-retrievals",
      "person_id": "david-grusch",
      "claim_date": "2023-07-26",
      "venue": "congressional_testimony",
      "venue_detail": "House Oversight, July 26, 2023, oral testimony",
      "quote_text": "...",
      "quote_type": "exact",
      "primary_source_url": "https://docs.house.gov/meetings/GO/GO06/20230726/116282/HHRG-118-GO06-Transcript-20230726.pdf",
      "primary_source_title": "Hearing transcript, July 26, 2023",
      "claim_type": "crash_retrieval,second_hand",
      "verification_status": "unverified",
      "verification_notes": "...",
      "related_record_ids": "",
      "ingested_at": "2026-11-22T00:00:00Z"
    }
  ],
  "evidence": [
    {
      "claim_id": "david-grusch-2023-crash-retrievals",
      "relationship": "official_finding",
      "source_kind": "aaro_report",
      "source_title": "AARO Historical Record Report, Volume I",
      "source_url": "https://www.aaro.mil/Portals/136/PDFs/AARO_Historical_Record_Report_Vol_1_2024.pdf",
      "source_date": "2024-03-08",
      "excerpt": "...",
      "notes": "..."
    }
  ]
}
```

## Working rules

- Prefer transcripts, written statements, official PDFs, and contemporaneous official statements over recaps.
- For the film, attribute each claim to the on-screen speaker when possible; also record film-narration claims under `dan-farah` or a clearly labeled film-level `person_id` only if you first add that convention in a note.
- Second-hand claims stay `second_hand`. Do not upgrade them because the speaker is prominent.
- When an official report proposes a prosaic explanation (balloons, Starlink flaring, parallax, US programs, etc.), link it to the matching claim and say how tightly it actually fits.
- If you cannot find a primary URL, do not invent a row. Log the gap in the person file under `sources_consulted` or a `gaps` list.
