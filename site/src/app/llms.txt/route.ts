import { SITE_DESCRIPTION, SITE_NAME, SITE_URL } from "@/lib/config";

const LLMS_TXT = `# ${SITE_NAME}

> ${SITE_DESCRIPTION}

## Overview
- Live site: ${SITE_URL}
- Source repo: https://github.com/conficked/the-disclosure-problem
- License: CC0-1.0 (U.S. government records are public domain; please credit originating agencies)
- Methodology: ${SITE_URL}/about/method
- Public API docs: ${SITE_URL}/about/api
- RSS feed: ${SITE_URL}/rss.xml

## Read-Only JSON API (no key required)
- Discovery & counts: ${SITE_URL}/api/v1
- Records ledger: ${SITE_URL}/api/v1/records?collection={slug}&agency={name}&year={YYYY}&page={N}
- Record detail (with hosted media URL & SHA-256): ${SITE_URL}/api/v1/records/{slug}
- Record full text / OCR pages: ${SITE_URL}/api/v1/records/{slug}/text?page={N} (or ?from=1&to=20 for Blue Book scans, max 25 pages)
- Claims scoreboard: ${SITE_URL}/api/v1/claims?status={corroborated|contradicted|unverified|unfalsifiable}&person={personId}
- Claim detail (with primary evidence & archive jumps): ${SITE_URL}/api/v1/claims/{claimId}
- Tracked people: ${SITE_URL}/api/v1/people and ${SITE_URL}/api/v1/people/{personId}
- Full-text search: ${SITE_URL}/api/v1/search?q={query}&kind={record|video|document|scan|claim|finding|person|hearing}&limit={1..50}&page={1..20}
  - Use kind=scan to search 110,000+ OCR'd Project Blue Book pages. Returns total for the active filter plus counts by kind.

## Editorial & Data Rules
- Released government records and OCR text are never altered or redacted.
- Claim verdicts change only on independent primary sources checked word for word.
- Date fields: always cite incidentDate (not incidentDatePublished). Some war.gov rows were published with 2052-* century typos for 1952-* events; those carry incidentDateStatus="pivot_fixed" with the corrected date in incidentDate and the raw typo preserved in incidentDatePublished.
- Strict query validation: invalid or unknown query parameters return HTTP 400 JSON errors. agency filtering is case-insensitive.
- Rate limit: 30 requests per 10 seconds per IP. API responses are cached 5 minutes at the edge with ETag / If-None-Match (304) support.
`;

export function GET() {
  return new Response(LLMS_TXT, {
    headers: {
      "content-type": "text/plain; charset=utf-8",
      "cache-control": "public, max-age=86400, s-maxage=86400",
    },
  });
}
