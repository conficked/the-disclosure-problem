import { useState } from "react";
import type { TdpData } from "../types";

export type ProtocolTab = "api" | "mcp" | "rss" | "llms";

interface Props {
  data: TdpData;
  activeTab: ProtocolTab;
  onTabChange: (tab: ProtocolTab) => void;
}

const MCP_CONFIG_SNIPPET = `{
  "mcpServers": {
    "the-disclosure-problem": {
      "command": "python3",
      "args": ["/path/to/the-disclosure-problem/mcp/tdp_mcp.py"]
    }
  }
}`;

export function ChapterProtocol({ data, activeTab, onTabChange }: Props) {
  const [selectedEndpoint, setSelectedEndpoint] = useState<string>("index");
  const [copiedKey, setCopiedKey] = useState<string | null>(null);

  const apiSamples = data.protocol.apiSamples;
  const activeSample = apiSamples[selectedEndpoint] || apiSamples.index;

  const copyText = (key: string, text: string) => {
    if (navigator.clipboard && navigator.clipboard.writeText) {
      navigator.clipboard.writeText(text).catch(() => {});
    }
    setCopiedKey(key);
    window.setTimeout(() => setCopiedKey((prev) => (prev === key ? null : prev)), 1800);
  };

  const rssXmlPreview = `<?xml version="1.0" encoding="UTF-8"?>
<rss version="2.0">
  <channel>
    <title>the disclosure problem</title>
    <link>https://thedisclosureproblem.com</link>
    <description>Official UAP/UFO records, claims scoreboard &amp; official findings (CC0-1.0)</description>
    <lastBuildDate>${data.meta.builtAt}</lastBuildDate>
${data.protocol.rssSampleItems
  .slice(0, 5)
  .map(
    (it) => `    <item>
      <title>${it.title.replace(/&/g, "&amp;").replace(/</g, "&lt;")}</title>
      <link>${it.link}</link>
      <guid isPermaLink="false">${it.guid}</guid>
      <category>${it.category}</category>
      <pubDate>${it.pubDate}</pubDate>
    </item>`
  )
  .join("\n")}
  </channel>
</rss>`;

  return (
    <section id="chapter-6" className="chapter">
      <div className="chapter-folio">
        <span>
          <span className="folio-num">FOLIO VI</span> — OPEN PROTOCOL &amp; AGENT HUB
        </span>
        <span>CC0-1.0 · ZERO API KEY · CORS * · ETAG 304 · 7-TOOL STDIO MCP</span>
      </div>

      <h2>VI. Consume Without a Website</h2>

      <p className="chapter-prose">
        If websites are no longer the primary place analysts, journalists, or AI agents consume
        civic records, the archive should behave like <strong>open data infrastructure first</strong>
        . Every number in this monograph is backed by a public, keyless read-only JSON API (
        <span className="mono">/api/v1</span>), an RSS 2.0 feed (<span className="mono">/rss.xml</span>
        ), a machine-readable <span className="mono">/llms.txt</span> contract, and a
        zero-dependency Python MCP server (<span className="mono">mcp/tdp_mcp.py</span>).
      </p>

      <div className="protocol-tabs" role="tablist" aria-label="Protocol and agent distribution tabs">
        <button
          type="button"
          role="tab"
          aria-selected={activeTab === "api"}
          className={`proto-tab ${activeTab === "api" ? "active" : ""}`}
          onClick={() => onTabChange("api")}
        >
          JSON API (/api/v1)
        </button>
        <button
          type="button"
          role="tab"
          aria-selected={activeTab === "mcp"}
          className={`proto-tab ${activeTab === "mcp" ? "active" : ""}`}
          onClick={() => onTabChange("mcp")}
        >
          MCP Server (7 tools)
        </button>
        <button
          type="button"
          role="tab"
          aria-selected={activeTab === "rss"}
          className={`proto-tab ${activeTab === "rss" ? "active" : ""}`}
          onClick={() => onTabChange("rss")}
        >
          RSS 2.0 (/rss.xml)
        </button>
        <button
          type="button"
          role="tab"
          aria-selected={activeTab === "llms"}
          className={`proto-tab ${activeTab === "llms" ? "active" : ""}`}
          onClick={() => onTabChange("llms")}
        >
          llms.txt (/llms.txt)
        </button>
      </div>

      {/* TAB 1: JSON API */}
      {activeTab === "api" && (
        <div className="protocol-panel">
          <div
            className="mono"
            style={{
              fontSize: 11,
              color: "var(--mid)",
              marginBottom: 10,
              display: "flex",
              flexWrap: "wrap",
              justifyContent: "space-between",
              gap: 8,
            }}
          >
            <span>
              Select an endpoint to inspect real JSON payloads generated from{" "}
              <code style={{ color: "var(--ink)" }}>site.db</code>:
            </span>
            <span style={{ color: "var(--ochre)" }}>
              Dashed pills = proposed v1.1 additions (not yet mounted on live /api/v1)
            </span>
          </div>

          <div className="endpoint-pills">
            {Object.entries(apiSamples).map(([key, sample]) => (
              <button
                key={key}
                type="button"
                className={`endpoint-pill ${
                  sample.status === "proposed" ? "proposed" : ""
                } ${selectedEndpoint === key ? "active" : ""}`}
                onClick={() => setSelectedEndpoint(key)}
              >
                {sample.endpoint}
              </button>
            ))}
          </div>

          <div className="code-shell">
            <div className="code-shell-head">
              <span>
                <span className={`tag ${activeSample.status === "proposed" ? "ochre" : "sage"}`}>
                  {activeSample.status === "proposed" ? "PROPOSED v1.1" : "LIVE 200 OK"}
                </span>{" "}
                <span style={{ color: "var(--ink)", marginLeft: 6 }}>{activeSample.endpoint}</span>
              </span>
              <button
                type="button"
                className="copy-btn"
                onClick={() =>
                  copyText("api", JSON.stringify(activeSample.payload, null, 2))
                }
              >
                {copiedKey === "api" ? "Copied ✓" : "Copy JSON"}
              </button>
            </div>
            <pre className="code-pre">
              {JSON.stringify(activeSample.payload, null, 2)}
            </pre>
          </div>

          <div
            className="mono"
            style={{
              marginTop: 12,
              fontSize: 11,
              color: "var(--dim)",
              lineHeight: 1.6,
            }}
          >
            Live contract: <code>CORS: *</code> · 5-min edge cache · weak <code>ETag</code> +{" "}
            <code>304 Not Modified</code> · strict HTTP 400 validation · 30 req / 10s / IP ·{" "}
            <code>kind=scan</code> queries 110k+ Blue Book OCR pages.{" "}
            <span style={{ color: "var(--ochre)" }}>
              Proposed v1.1 gap: mount <code>/api/v1/breakdowns</code>, <code>/api/v1/cases</code>,{" "}
              <code>/api/v1/hearings</code>, <code>/api/v1/findings</code>, and{" "}
              <code>peopleProfiles</code> monetization/filings so agents see 100% of the research.
            </span>
          </div>
        </div>
      )}

      {/* TAB 2: MCP SERVER */}
      {activeTab === "mcp" && (
        <div className="protocol-panel">
          <div className="code-shell" style={{ marginBottom: 18 }}>
            <div className="code-shell-head">
              <span>
                <span className="tag sage">ZERO-DEPENDENCY PYTHON 3.10+</span>{" "}
                <span style={{ color: "var(--ink)", marginLeft: 6 }}>
                  Claude Desktop / Cursor MCP config (mcp/tdp_mcp.py)
                </span>
              </span>
              <button
                type="button"
                className="copy-btn"
                onClick={() => copyText("mcp", MCP_CONFIG_SNIPPET)}
              >
                {copiedKey === "mcp" ? "Copied ✓" : "Copy config"}
              </button>
            </div>
            <pre className="code-pre">{MCP_CONFIG_SNIPPET}</pre>
          </div>

          <div className="mono" style={{ fontSize: 11, color: "var(--dim)", marginBottom: 8 }}>
            ALL {data.protocol.mcpTools.length} LIVE TOOLS EXPOSED BY <code>mcp/tdp_mcp.py</code>:
          </div>

          <div className="ledger-wrap">
            <table className="dossier-table" style={{ fontSize: 11.5 }}>
              <thead>
                <tr>
                  <th style={{ width: "24%" }}>Tool Name</th>
                  <th style={{ width: "24%" }}>Arguments</th>
                  <th>Description</th>
                </tr>
              </thead>
              <tbody>
                {data.protocol.mcpTools.map((t) => {
                  const props = Object.keys(t.inputSchema.properties || {});
                  const req = new Set(t.inputSchema.required || []);
                  return (
                    <tr key={t.name}>
                      <td className="cell-primary" style={{ color: "var(--sage)" }}>
                        {t.name}
                      </td>
                      <td>
                        {props.map((p) => (
                          <span
                            key={p}
                            style={{
                              display: "inline-block",
                              marginRight: 6,
                              color: req.has(p) ? "var(--ink)" : "var(--dim)",
                            }}
                          >
                            {p}
                            {req.has(p) ? "*" : ""}
                          </span>
                        ))}
                      </td>
                      <td>{t.description}</td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* TAB 3: RSS 2.0 */}
      {activeTab === "rss" && (
        <div className="protocol-panel">
          <div className="code-shell">
            <div className="code-shell-head">
              <span>
                <span className="tag sage">LIVE RSS 2.0</span>{" "}
                <span style={{ color: "var(--ink)", marginLeft: 6 }}>
                  GET https://thedisclosureproblem.com/rss.xml (top 40 sorted items · 1h cache ·
                  ETag)
                </span>
              </span>
              <button
                type="button"
                className="copy-btn"
                onClick={() => copyText("rss", "https://thedisclosureproblem.com/rss.xml")}
              >
                {copiedKey === "rss" ? "Copied URL ✓" : "Copy Feed URL"}
              </button>
            </div>
            <pre className="code-pre">{rssXmlPreview}</pre>
          </div>
        </div>
      )}

      {/* TAB 4: llms.txt */}
      {activeTab === "llms" && (
        <div className="protocol-panel">
          <div className="code-shell">
            <div className="code-shell-head">
              <span>
                <span className="tag sage">VERBATIM CONTRACT</span>{" "}
                <span style={{ color: "var(--ink)", marginLeft: 6 }}>
                  GET https://thedisclosureproblem.com/llms.txt (24h cache)
                </span>
              </span>
              <button
                type="button"
                className="copy-btn"
                onClick={() => copyText("llms", data.protocol.llmsTxt)}
              >
                {copiedKey === "llms" ? "Copied ✓" : "Copy llms.txt"}
              </button>
            </div>
            <pre className="code-pre" style={{ whiteSpace: "pre-wrap" }}>
              {data.protocol.llmsTxt}
            </pre>
          </div>
        </div>
      )}
    </section>
  );
}
