# Round 4 progress

Branch `intake-round4`, worktree `../uap-records-db-round4`, based on `master` @ `a8be758`.
`data/uap.db` opened read-only only; no row touched; `exports/` untouched.
Staging outside the repo: `../uap-intake/round4/` (known index) and `../uap-media-staging/` (downloads).

## Done
- [x] Step 0: known index rebuilt → `../uap-intake/round4/known_index.json` (not committed).
- [x] Priority 1 (partial): 14 claims now have evidence, 15 rows. Files: `claims/bob-lazar.json` (7), `claims/luis-elizondo.json` (6), `claims/christopher-mellon.json` (1), `claims/jeremy-corbell.json` (1 + 1 proposed source change).
- [x] Priority 2: 4 hearing videos → `hearing_updates.json`. GOP Oversight YouTube x3 with durations; SASC senate.gov player, duration null.
- [x] Priority 3: jellyfish video candidate. 2021 announcement posts not recoverable (logged).
- [x] Priority 4: `release_checks.md`, 6 checks, results logged.

## Not done / next run could pick up
- [ ] The 84 remaining transcript-only claims (govinfo). Evidence route is the hearing videos now in `hearing_updates.json` plus AARO findings; none attempted this round.
- [ ] `jeffrey-nuccetelli`'s 7 claims — no public artifact behind any of them; would be gap rows only.
- [ ] IG complaint document (Elizondo) — still unlocated.
- [ ] NARA 730-hit comparison needs a real diff against `nara_items`.
