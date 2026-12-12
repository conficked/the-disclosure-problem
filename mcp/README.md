# The Disclosure Problem MCP Server

A zero-dependency, read-only Model Context Protocol (MCP) stdio server for [thedisclosureproblem.com](https://thedisclosureproblem.com). It queries the public `/api/v1` endpoints so AI assistants can search official UAP/UFO records, 110k+ Project Blue Book OCR pages, and the claims scoreboard.

## Tools
- `tdp_search`: Full-text search across records, OCR documents, claims, findings, people, hearings, and Blue Book scans (`kind="scan"`).
- `tdp_list_records`: Filterable records ledger (`collection`, `agency`, `tranche`, `year`, `page`).
- `tdp_get_record`: Full record metadata, hosted R2 URLs, SHA-256 hashes, linked claims, and cross-referenced records.
- `tdp_get_record_text`: Indexed full text or Blue Book OCR pages for a record without downloading the PDF.
- `tdp_list_claims`: Filterable claims scoreboard (`status`, `person`, `evidenceState`, `page`).
- `tdp_get_claim`: Single claim with word-for-word verified primary evidence and archived copy links.
- `tdp_get_person`: Tracked official, witness, or journalist profile with claims and hearing appearances.

## Setup (Claude Desktop, Cursor, Antigravity)

Requires Python 3.10+ (no `pip install` needed):

```json
{
  "mcpServers": {
    "the-disclosure-problem": {
      "command": "python3",
      "args": ["/path/to/the-disclosure-problem/mcp/tdp_mcp.py"]
    }
  }
}
```
