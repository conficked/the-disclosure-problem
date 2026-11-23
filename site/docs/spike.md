# Phase 0 spike findings

Status 2026-11-22: S1 to S5 run locally. Nothing remote was created: no D1, no Worker, no domain. The scratch app is `spike/app/` (gitignored); keep or delete it, Jake's call.

## Phase 1 data build (done; S1 used its output)
- `build/site.db` is 9.4 MB, with 20 SQL chunk files. The largest is 2.6 MB (`search_fts`); the longest single statement is 11 KB (D1 limit 100 KB).
- Media resolution: 297 by record_id, 147 by title ID, 75 by official URL, 2 overrides. All 519 records and all 521 media rows are linked.
  - The title regex already catches `PR057a`/`PR057b`: the optional suffix accepts lower case, then the key is upper-cased. So the plan's PR057A/B overrides were dropped.
  - Record 474: once its key is fixed to `NASA-UAP-D003A`, the D003A mp4 becomes primary. The override attaches the D003 PDF as a variant, the reverse of the plan's row.
- 78 incident dates corrected, all into 1945..1967. Status mix: ok 121, partial 192, free_text 54, none 74, pivot_fixed 78.
- Claims evidence_state: none 123, contextual_only 35, has_evidence 81. status_basis_gap 11: the 10 the plan expected, plus one claim with only contextual rows.
- New finding: `official_findings.notes` held 11 repo-local paths ("Saved at data/raw/gov/…"). Prepare strips those sentences, and verify fails on any local path.
- No SSN-shaped text and no `api_key` in any shipped table or SQL chunk.

## S1 D1 + FTS5: FTS5 confirmed locally
- `scripts/load_d1.sh --local` takes 54 s: it drops, applies the migration, all 20 chunks, then re-imports summaries.
- Counts are correct in D1: records 519, claims 239, search_fts 1144.
- FTS5 works in local D1 (workerd). `MATCH`, `bm25()`, `snippet()`, prefix (`radar*` → 88 hits) and quoted IDs (`"DOW-UAP-PR019"` → that record) all behave.
- **Decision: FTS5. No LIKE fallback needed.**
- Not yet done: a chunked import to a throwaway remote D1, which needs Jake's approval.

## S2 adapter: vinext works
- Scaffolded with `npm create vinext-app@latest app -- --platform cloudflare --legacy-wrangler-cloudflare-init --data-cache none --cdn-cache none --image-optimization none --no-prerender --no-warm-cache --use-npm`.
- Versions: vinext 1.4.6, Vite 8.3, @cloudflare/vite-plugin 1.70, wrangler 4.16x, Tailwind 4.3.5, drizzle-orm 0.45.4. React and TypeScript are pinned to `latest` by the scaffold; pin real versions in the project.
- Bindings: `import { env } from "cloudflare:workers"`, then `drizzle(env.DB)`. There's no `getCloudflareContext`. `npx wrangler types` generates `worker-configuration.d.ts`; add it to tsconfig `types`.
- Behaviour of the built Worker under `wrangler dev`:
  - Server components read D1 through Drizzle `sql` in about 25 ms per page.
  - `searchParams` and `params` work as Promises.
  - `notFound()` and `not-found.tsx` render.
  - With a `loading.tsx` present, a missing slug returns status 200, the same as Next's streaming behaviour. To get real 404s, drop `loading.tsx` on detail routes.
- `next` itself is not installed. vinext ships its own `next/*` shims, so the plan's "read `node_modules/next/dist/docs`" step does not apply; use vinext's docs instead. AGENTS.md needs updating after this decision.
- Build takes about 1 s. `proxy.ts` is not needed.
- **Recommendation: vinext with the legacy wrangler setup.** It is Cloudflare's default for new Next projects on Workers. Wrangler keeps the plan's `wrangler.jsonc` and `wrangler d1 execute` flow; the default `cf` path relies on the beta Vite plugin v2. OpenNext stays the fallback if a needed Next feature turns out missing.

## S3 media
- r2.dev:
  - HEAD of the 3.2 GB `03/NASA-UAP-D024.mp4` → 200, `Accept-Ranges: bytes`, ACAO `*`, `Cache-Control: public, max-age=31536000, immutable`, Content-Range exposed.
  - A 1 MB range request → 206 with exactly 1 MB.
  - The PDF gets the same headers.
- Video: `<video preload="metadata">` from the built Worker loaded the metadata for `DOW-UAP-PR019` (1920 px, 5.4 s) with no errors.
- PDF in `<object type="application/pdf">`: **unresolved.** It rendered a grey box in the app's built-in browser, even for a 20 KB PDF, and that browser may simply not show plugin content. Mobile Safari and Android Chrome don't render inline PDFs at all.
  - Recommendation: native `<object>` on desktop with the download link first, and a pdf.js (`pdfjs-dist`) viewer lazy-loaded on interaction for mobile.
  - Decide after Jake opens a PDF record in real Chrome/Firefox.
- Custom media domain: still needs Jake's zone.

## S4 ascii.rest 0.4.0: works
- `<Ascii>` from `ascii.rest/react` (it ships `"use client"`) renders in a client component under the Workers build. No hydration errors and no console messages.
- Chosen pieces:
  - Release strip: `split-flap` (title `now showing`, `flights` rows = `[MM:DD, "tranche 08", "43", "new"]`).
  - Empty, loading and not-found states: `tv-static`.
  - Footer: `candle`.
  - Optional: `radar` for search or claims, `progress-bar` and `gauge` in `ascii.rest/kit`.
- Fix needed: `split-flap` at 12px is 375 px wide. At 438 px the page scrolled sideways by 26 px, so scale its font-size below 760 px or let the board scroll inside its own block.
- JetBrains Mono loaded from Google Fonts via CSS `@import`. vinext's `next/font` support is only partial, so avoid it.

## S5 thumbnails: hotlinking works (tentative)
- In Chromium from localhost, the war.gov medialink thumbnail loaded (724 px) and the DVIDS cloudfront thumbnail loaded (720 px).
- The DVIDS poster also works on the video page.
- Re-check war.gov from the deployed origin, since Akamai may treat the Referer differently. Fallback unchanged: DVIDS thumbnails for videos, ASCII placeholder otherwise.

## Decisions for Jake before Phase 2
1. Adapter: vinext with the legacy wrangler setup (recommended).
2. Search: FTS5 (confirmed locally).
3. PDF viewer: native plus lazy pdf.js for mobile, pending a real-browser check.
4. Media domain: needs the zone name.
5. Optional: approve a throwaway remote D1 to test chunked remote import.
