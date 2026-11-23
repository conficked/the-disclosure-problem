# Round 4 release checks (Priority 4)

Run 2026-11-23. Each line states the method and the result, including nulls.

| Check | Method | Result |
|---|---|---|
| PURSUE tranche 9 | Wayback CDX `war.gov/UFO/` from 2026-11-21; read the newest capture's body | **Checked, nothing new.** One capture exists (2026-11-23 14:10:32Z) and its body still reads "Release 08 … released on Nov. 20, 2026". No tranche 9. war.gov itself returns Akamai Access Denied to this host and was not bypassed. |
| AARO new reports / case resolutions | Wayback CDX for `www.aaro.mil/Portals/136/PDFs/case_resolution_reports/` (prefix) and `www.aaro.mil/` from 2026-11-21 | **Checked, inconclusive.** No captures after 2026-11-21 for either path, so a new AARO paper could exist and simply not be archived. aaro.mil blocks this host. Nothing is claimed either way. |
| DVIDS UAP/AARO since 2026-11-22 | `dvidshub.net/search?q=UAP` and `?q=AARO` | **Blocked.** Both returned HTTP 202 (bot challenge). No DVIDS API key available this round. Not checked. |
| FBI Vault UFO | Fetch `vault.fbi.gov/UFO` | **Fetched once, no usable delta.** The page rendered but yielded no per-part links to the parser, and follow-up requests returned 403. The database still holds 16 parts (Parts 01–16). No evidence of a new part; not verified either. |
| NARA RG 615 | Catalog API `q="unidentified anomalous phenomena"` and `q="UAP Records Collection"` | **Checked; needs a human comparison.** 730 hits for the first query and 54 for the second. The database holds 665 `nara_items` rows, but they were pulled with a different query, so 730 is not a clean delta and should not be read as "+65 new". |
| X, allowlisted accounts since 2026-11-22 | None available | **Not checked.** No X API access this round; the capture path used in earlier rounds is not configured here. |

## Notes

- The Wayback availability API returned **no capture** for the jellyfish watch URL (`7bns_WhNAQM`), so that candidate carries an empty `archive_url` rather than a guessed one.
- CDX domain queries for `twitter.com/JeremyCorbell/status/*` between 2021-04-01 and 2021-05-31 return 60 captures, all of older posts. No April–May 2021 announcement posts were archived, so that Priority 3 item has no source.
