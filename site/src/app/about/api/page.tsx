import type { Metadata } from "next";
import { pageMeta } from "@/lib/meta";
import { SITE_NAME, SITE_URL } from "@/lib/config";

export const metadata: Metadata = pageMeta(
  "public api, mcp and rss",
  "/about/api",
  "read-only JSON API, zero-dependency MCP server, and RSS feed for querying official UAP records, OCR text, claims, and evidence on the disclosure problem.",
);

export default function ApiDocsPage() {
  return (
    <main>
      <h1 className="page-h">public api, mcp and rss</h1>
      <p className="lede">
        read-only JSON endpoints, a zero-dependency MCP server, and an RSS feed over the same database that powers {SITE_NAME}. no key required; all responses are CC0 public domain where not otherwise credited.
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
                <td><code>GET /api/v1/records/{"{slug}"}/text</code></td>
                <td>indexed full text or OCR pages for a record. for Blue Book scans, pass <code>page=N</code> or <code>from=1&amp;to=20</code> (max 25 pages per call). for other documents, returns paginated text chunks (<code>page=1..N</code>).</td>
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
                <td>all tracked officials, witnesses and journalists with claim counts.</td>
              </tr>
              <tr>
                <td><code>GET /api/v1/people/{"{personId}"}</code></td>
                <td>single person with verdict mix, claims, congressional hearing appearances, cited records and archived X posts.</td>
              </tr>
              <tr>
                <td><code>GET /api/v1/search?q=...</code></td>
                <td>paginated full-text search across records, OCR text, claims, findings, people and hearings. optional: <code>kind</code> (<code>record</code>, <code>video</code>, <code>document</code>, <code>scan</code>, <code>claim</code>, <code>finding</code>, <code>person</code>, <code>hearing</code>), <code>limit</code> (1 to 50, default 25) and <code>page</code> (1 to 20). returns <code>total</code> for the active filter plus global <code>counts</code> by kind. use <code>kind=scan</code> to search Project Blue Book OCR pages.</td>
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
        </div>
      </section>

      <section className="block" id="mcp">
        <h2 data-n="02">mcp server</h2>
        <div className="method">
          <p>
            a zero-dependency, read-only Model Context Protocol (MCP) stdio server (<a href="https://github.com/conficked/the-disclosure-problem/tree/master/mcp" rel="noreferrer"><code>mcp/tdp_mcp.py</code></a>) is included in the public repository. it uses only the Python 3.10+ standard library (no install or API key needed) and exposes 7 tools: <code>tdp_search</code>, <code>tdp_list_records</code>, <code>tdp_get_record</code>, <code>tdp_get_record_text</code>, <code>tdp_list_claims</code>, <code>tdp_get_claim</code>, and <code>tdp_get_person</code>.
          </p>
          <pre><code>{`{
  "mcpServers": {
    "the-disclosure-problem": {
      "command": "python3",
      "args": ["/path/to/the-disclosure-problem/mcp/tdp_mcp.py"]
    }
  }
}`}</code></pre>
        </div>
      </section>

      <section className="block">
        <h2 data-n="03">examples</h2>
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
        <h2 data-n="04">data conventions</h2>
        <div className="method">
          <p>
            <strong>corrected vs. published dates:</strong> always cite <code>incidentDate</code> (and <code>incidentYear</code>), never <code>incidentDatePublished</code>, as the event date. some war.gov PURSUE CSV rows were published with century-pivot typos (for example, 1952 records published as <code>2052-*</code>). TDP preserves the raw published string in <code>incidentDatePublished</code> for provenance, stores the corrected date in <code>incidentDate</code>, and sets <code>incidentDateStatus</code> to <code>&quot;pivot_fixed&quot;</code>.
          </p>
          <p>
            <strong>strict filter validation:</strong> unknown query parameters or invalid values (such as <code>status=maybe</code>, <code>year=abc</code>, or <code>page=0</code>) return HTTP <code>400</code> with a JSON <code>error</code> message instead of silently falling back. list responses echo the applied <code>filters</code> object. <code>agency</code> matching is case-insensitive.
          </p>
        </div>
      </section>

      <section className="block">
        <h2 data-n="05">limits and caching</h2>
        <div className="method">
          <p>
            API responses are cached for 5 minutes at the edge (<code>Cache-Control: public, max-age=300</code>), include weak <code>ETag</code> headers supporting conditional <code>If-None-Match</code> polling (<code>304 Not Modified</code>), and allow cross-origin reads and <code>OPTIONS</code> preflights (<code>Access-Control-Allow-Origin: *</code>). the RSS feed is cached for 1 hour.
          </p>
          <p>
            requests are rate-limited to 30 per 10 seconds per IP. please identify your script with a descriptive <code>User-Agent</code> and avoid hammering uncached search combinations.
          </p>
        </div>
      </section>
    </main>
  );
}
