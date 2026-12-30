# Concept 1: The Dark Utopian Scholastic Archive ("Cabinet of Primary Specimens")

Redesign prototype for [thedisclosureproblem.com](https://thedisclosureproblem.com/) built strictly inside `concepts/scholastic-archive/` with 100% real data extracted read-only from the repository.

## Concept Summary
- **Aesthetic:** Nocturnal antiquarian scholarly archive — obsidian slate (`#07090b`), abyssal pine/indigo surfaces (`#0d1316`, `#111a1d`), oxidized verdigris (`#5d9b84`), warm parchment bone (`#eae3d2`), muted stone (`#a49d8d`), and antique brass/ochre (`#c49a52`) marginalia. Self-hosted **Cormorant Garamond**, **EB Garamond**, and **JetBrains Mono**.
- **Information Architecture:** Collapses the 10-tab CRUD database navigation into **4 curated interactive rooms** plus a `⌘K` / `/` Quick Index:
  1. **I. Frontispiece (*Prolegomena*)** — Visible project thesis, selectable Curated Specimen Plate (`NARA-UAP-D001` editorial debunking + GoFast/GIMBAL/FLIR1 physics plates), 392-claim Verdict Ledger, and 59-person Commercial Incentive Pulse.
  2. **II. Phainomena (*Cases & Kinematic Plates*)** — Unifies all 10 observed sensor cases (`cases.json`) with all 3 reproducible physics breakdowns (`breakdowns.json`) rendered as engraved-style SVG sightline/geometry diagrams, sensitivity error-bar ledgers, governing math, and AARO vs. site vs. witness comparison tables.
  3. **III. Testimonia & Prosopography (*People, Claims, Hearings & Monetization*)** — Filterable comparative register of all 59 tracked principals with real B&W portraits (`sprite.jpg`), monetization statuses, public financial filings, controversies, all 392 claims with 816 primary evidence rows, and all 6 congressional hearings (19 appearances).
  4. **IV. Archiva (*Stratified Primary Vault & Scholia*)** — Separates modern U.S. disclosures (PURSUE T01–T09, AARO, Congress) and 13+ foreign parliaments from the 10,749-file Cold War Project Blue Book stacks (with a toggleable stratified decade chart), an expanded specimen reading desk with SHA-256 checksums, and a dedicated **Scholia** folio surfacing the full `nara-uap-d001` editorial note.

## Data Provenance
All counts, claims, portraits, filings, physics analyses, and records are extracted read-only via `scripts/extract_data.py` from `data/uap.db`, `site/data/site/*`, `site/src/lib/peopleProfiles.generated.json`, and `site/src/lib/recordNotes.tsx`. The Archiva reading desk explicitly labels its 125-record specimen subset drawn from all 16,555 archived records.

## Local Development & Build

```bash
cd concepts/scholastic-archive
npm install
npm run dev       # http://localhost:4173
```

To re-extract `src/data/tdpData.json` from the repository's read-only database and JSON sources:

```bash
cd concepts/scholastic-archive
npm run extract
```

To typecheck and build the production bundle:

```bash
cd concepts/scholastic-archive
npm run build
```
