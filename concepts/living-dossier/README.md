# Concept 3: Living Investigative Monograph, Periodic Dispatches & Open Protocol Hub

Redesign prototype for **The Disclosure Problem** (`thedisclosureproblem.com`), directly testing the hypothesis: *"What if we drop the multi-page 10-tab database website altogether?"*

Instead of a CRUD archive browser, this concept presents TDP as:
1. **A single-page Civic-Print Investigative Monograph** backed 100% by real repository data (`16,555` records, `70.04 GB` R2 archive, `392` claims, `59` principals, `10` video cases, `3` physics breakdowns, `9` PURSUE tranches).
2. **Numbered Periodic Dispatches** turning raw `release-watch` triggers, PURSUE tranches, physics analyses, and deep editorial notes (`nara-uap-d001`) into legible oversight bulletins.
3. **A Protocol & Agent-First Distribution Hub** elevating `/rss.xml`, `/api/v1` (plus proposed `v1.1` endpoints for `breakdowns` and `cases`), `/llms.txt`, and the zero-dependency 7-tool MCP server (`mcp/tdp_mcp.py`).

## Local Setup & Run

```bash
cd concepts/living-dossier
npm install
npm run dev
```

To regenerate `src/data/tdpData.json` read-only from the repository's `data/uap.db` and `site/data/site/*` (builds a temporary copy in `/tmp/tdp-dossier-build` without modifying `site/` or `data/`):

```bash
npm run data:extract
```

To typecheck and build for production:

```bash
npm run build
npm run preview
```

## Notes
- All counts, claims, quotes, physics figures, public filings, and records are extracted read-only from the repository (`scripts/extract_data.py`).
- Any non-wired UI (such as the optional email dispatch subscription input in Chapter V) is explicitly labeled as a mockup placeholder.
- Self-hosted `JetBrains Mono` fonts are copied into `public/fonts/` from `site/public/fonts/`.
