import type { Metadata } from "next";
import { pageMeta } from "@/lib/meta";
import { SITE_NAME, SITE_URL } from "@/lib/config";

export const metadata: Metadata = pageMeta(
  "public api and rss",
  "/about/api",
  "read-only JSON API and RSS feed for querying official UAP records, claims, evidence and full-text search on the disclosure problem.",
);

export default function ApiDocsPage() {
  return (
    <main>
      <h1 className="page-h">public api and rss</h1>
      <p className="lede">
        read-only JSON endpoints and an RSS feed over the same database that powers {SITE_NAME}. no key required; all responses are CC0 public domain where not otherwise credited.
      </p>

      <section className="block">
        <h2 data-n="01">endpoints</h2>
        <div className="method">
          <table className="fates">
            <tbody>
              <tr>
                <td><code>GET /api/v1</code></td>
                <td>index with current record counts, build timestamp and endpoint URLs.</td>
              </tr>
              <tr>
                <td><code>GET /api/v1/records</code></td>
                <td>paginated records ledger (50 per page). filters: <code>tranche</code>, <code>collection</code>, <code>agency</code>, <code>type</code>, <code>year</code>, <code>decade</code>, <code>redacted</code>, <code>featured</code>, <code>hosted</code>, <code>sort</code> (<code>release</code>, <code>incident</code>, <code>title</code>), <code>page</code>.</td>
              </tr>
              <tr>
                <td><code>GET /api/v1/records/{"{slug}"}</code></td>
                <td>single record with hosted media URLs, SHA-256 hashes, byte sizes, DVIDS metadata, linked claims and related records.</td>
              </tr>
              <tr>
                <td><code>GET /api/v1/claims</code></td>
                <td>paginated claims scoreboard (50 per page). filters: <code>status</code> (<code>corroborated</code>, <code>contradicted</code>, <code>unverified</code>, <code>unfalsifiable</code>), <code>person</code>, <code>venue</code>, <code>claimType</code>, <code>year</code>, <code>evidenceState</code>, <code>page</code>.</td>
              </tr>
              <tr>
                <td><code>GET /api/v1/claims/{"{claimId}"}</code></td>
                <td>single claim with person details, grouped primary evidence rows, linked records, hearings and official findings.</td>
              </tr>
              <tr>
                <td><code>GET /api/v1/people</code></td>
                <td>all tracked officials, witnesses and journalists with claim counts and verdict mix.</td>
              </tr>
              <tr>
                <td><code>GET /api/v1/people/{"{personId}"}</code></td>
                <td>single person with claims, congressional hearing appearances and archived X posts.</td>
              </tr>
              <tr>
                <td><code>GET /api/v1/search?q=...</code></td>
                <td>full-text search across records, OCR text, claims, findings, people and hearings. optional: <code>kind</code> (<code>record</code>, <code>video</code>, <code>document</code>, <code>scan</code>, <code>claim</code>, <code>finding</code>, <code>person</code>, <code>hearing</code>) and <code>limit</code> (1 to 50, default 25). use <code>kind=scan</code> to search Project Blue Book OCR pages.</td>
              </tr>
              <tr>
                <td><code>GET /rss.xml</code></td>
                <td>RSS 2.0 feed of PURSUE tranches, recent official findings and recent claims.</td>
              </tr>
              <tr>
                <td><code>GET /llms.txt</code></td>
                <td>concise plain-text index of the archive, API endpoints and editorial rules for AI tools.</td>
              </tr>
            </tbody>
          </table>
          <p>
            a zero-dependency read-only MCP server (<code>mcp/tdp_mcp.py</code>) is included in the <a href="https://github.com/conficked/the-disclosure-problem/tree/master/mcp" rel="noreferrer">public repository</a> for connecting AI assistants directly to these endpoints.
          </p>
        </div>
      </section>

      <section className="block">
        <h2 data-n="02">examples</h2>
        <div className="method">
          <pre><code>{`# site counts and endpoint discovery
curl -s "${SITE_URL}/api/v1" | jq .

# list FAA UAP records
curl -s "${SITE_URL}/api/v1/records?collection=faa-uap" | jq '.rows[] | {slug, title, releaseDate}'

# fetch a record with hosted media URL and SHA-256 hash
curl -s "${SITE_URL}/api/v1/records/nasa-uap-independent-study-team-final-report" | jq '{title: .record.title, media: .media[0]}'

# list contradicted claims
curl -s "${SITE_URL}/api/v1/claims?status=contradicted" | jq '.rows[] | {claimId, personName, quoteText}'

# search Project Blue Book OCR scans
curl -s "${SITE_URL}/api/v1/search?q=socorro&kind=scan&limit=10" | jq '.hits[] | {slug, page, url}'`}</code></pre>
        </div>
      </section>

      <section className="block">
        <h2 data-n="03">limits and caching</h2>
        <div className="method">
          <p>
            API responses are cached for 5 minutes at the edge (<code>Cache-Control: public, max-age=300</code>) and allow cross-origin reads (<code>Access-Control-Allow-Origin: *</code>). the RSS feed is cached for 1 hour.
          </p>
          <p>
            requests are rate-limited to 30 per 10 seconds per IP. please identify your script with a descriptive <code>User-Agent</code> and avoid hammering uncached search combinations.
          </p>
        </div>
      </section>
    </main>
  );
}
