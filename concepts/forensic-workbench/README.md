# The Disclosure Problem — Concept 2: Forensic Case-File & Document Workbench

An interactive, desktop-class 3-pane forensic verification instrument built as Concept 2 of 3 for redesigning **The Disclosure Problem** (`thedisclosureproblem.com`).

## Concept Summary

Instead of a 10-tab CRUD database site, this concept treats TDP as a **split-pane legal e-discovery and archival verification studio**:

- **Top Instrument Bar**: Compact TDP mark, corpus totals (`16,555` records · `392` claims · `70.04 GB`), instant **`Cmd+K` / `/` omni-search** across all real claims, records, cases, physics breakdowns, people, findings, and hearings, and 4 workspace mode switchers:
  1. **`Claim Audit`** — Opens directly onto a flagship real claim (`Timothy Gallaudet — GoFast`, `[✗] contradicted`, 5 linked records & 5 evidence rows) with side-by-side claim verification and inline `#page=N` primary document excerpt reader — zero tab-hopping. Filterable by verdict (`[✓] [✗] [?] [~]`) and evidence state (`has_evidence`, `contextual_only`, `none`, `status_basis_gap`).
  2. **`Case & Physics Lab`** — All 10 curated sensor cases + 3 reproducible physics breakdowns (`GoFast`, `GIMBAL`, `FLIR1`) with custom SVG sensitivity/error-bar plots, interactive assumption/sensitivity inspection, governing math, and AARO vs. site vs. witness comparisons.
  3. **`Document & OCR Table`** — Stratified record vault separating modern PURSUE/AARO/agency/foreign releases from Cold War Project Blue Book stacks (`10,749` files, `126,986` `media_pages`), synchronized Scan vs. OCR comparison with live OCR noise diagnostics, verbatim `nara-uap-d001` editorial research note, and direct links to `media.thedisclosureproblem.com`.
  4. **`Incentive Matrix`** — Interactive sortable forensic table of all 59 real principals comparing claim verdicts against monetization tier (`19` active commercial, `15` public filings, `32` controversies, `7` legal records) with click-through dossiers and claim links.
- **Right Pane (Live Provenance & Cross-Reference Inspector)**: Always displays live relational links (`claim_evidence`, `claim_records`, `record_links` including AARO assessments, `official_findings`), SHA-256 hashes, date-hygiene flags (`ok`/`partial`/`pivot_fixed`), and one-click formatted citation copy.

## Data Provenance

All data is 100% real and extracted read-only from the repository (`data/uap.db`, `site/data/site/*`, `site/src/lib/peopleProfiles.generated.json`, and `site/src/lib/recordNotes.tsx`) via:

```bash
python3 -I scripts/extract_data.py
```

The script builds a temporary read-only `site.db` in `/tmp/tdp-workbench-build` (never modifying `site/` or `data/`) and outputs `src/data/tdpData.json`, containing 100% of claims (`392`), claim evidence (`816`), claim-record joins (`336`), people (`59`), cases (`10`), physics breakdowns (`3`), official findings (`33`), hearings (`6`), and a clearly labeled stratified sample (`227` of `16,555`) of records covering every referenced document, editorial note, AARO assessment, and multi-scan Blue Book sample.

## Local Setup & Run

```bash
cd concepts/forensic-workbench
npm install
npm run dev
```

To verify a production build:

```bash
cd concepts/forensic-workbench
npm run build
```

To regenerate `src/data/tdpData.json` from upstream repo sources:

```bash
cd concepts/forensic-workbench
npm run extract
```
