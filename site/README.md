# the-disclosure-problem

The web app behind [thedisclosureproblem.com](https://thedisclosureproblem.com): an explorer for official UAP records with embedded media, AI-badged summaries, and a claims board checked against primary evidence. See the [repository README](../README.md) for the architecture.

## Data build

```bash
python3 -I scripts/prepare_site_data.py     # uap.db (read-only, override with UAP_DB) -> build/site.db, build/sql/*.sql
python3 -I scripts/verify_site_data.py      # invariants; fails on any miss
python3 -I -m unittest discover -s tests/data
scripts/load_d1.sh --local                  # drop + reload D1, re-import data/site/summaries.jsonl
scripts/load_d1.sh --remote                 # fill the standby D1, check it, switch wrangler.jsonc to it and deploy
```

Manual join fixes live in `data/site/overrides.csv` (`kind,key,value,note`).

## App

```bash
npm install
npm run db:load        # local D1 from build/sql
npm run dev            # vite dev (workerd), reads .dev.vars (MEDIA_BASE_URL)
npm run typecheck && npm test && npm run build
npm run start          # serve the built Worker locally with wrangler dev
```

`.dev.vars` (gitignored) holds `MEDIA_BASE_URL` for local work. `npm test` reads `build/site.db`, so run `npm run data:prepare` first.
