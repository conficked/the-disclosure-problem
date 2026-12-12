#!/usr/bin/env python3
"""Read-only Model Context Protocol (MCP) stdio server for thedisclosureproblem.com.

Zero third-party dependencies (Python 3.10+ stdlib only). Calls the public read-only
JSON API at https://thedisclosureproblem.com/api/v1 so AI assistants can search official
UAP/UFO records, Project Blue Book OCR pages, and the claims scoreboard.
"""
import json
import os
import sys
import urllib.error
import urllib.parse
import urllib.request

BASE = os.environ.get("TDP_API_BASE", "https://thedisclosureproblem.com/api/v1").rstrip("/")
UA = "tdp-mcp/1.0 (https://github.com/conficked/the-disclosure-problem)"

TOOLS = [
    {
        "name": "tdp_search",
        "description": "Full-text search across official UAP/UFO records, OCR documents, claims, findings, people, and congressional hearings. Set kind='scan' to search 110k+ Project Blue Book OCR pages.",
        "inputSchema": {
            "type": "object",
            "properties": {
                "q": {"type": "string", "description": "Search query (e.g. 'nimitz', 'socorro', 'AATIP')"},
                "kind": {
                    "type": "string",
                    "enum": ["record", "video", "document", "scan", "claim", "finding", "person", "hearing"],
                    "description": "Optional result type filter",
                },
                "limit": {"type": "integer", "minimum": 1, "maximum": 50, "default": 15},
                "page": {"type": "integer", "minimum": 1, "maximum": 20, "default": 1},
            },
            "required": ["q"],
        },
    },
    {
        "name": "tdp_get_record_text",
        "description": "Fetch indexed full text or OCR pages for a record without downloading the PDF. For Blue Book scans (bluebook-<naid>), pass page or from/to (max 25 pages). For other records, pass page (1..N) for text chunks.",
        "inputSchema": {
            "type": "object",
            "properties": {
                "slug": {"type": "string", "description": "Record slug"},
                "page": {"type": "integer", "minimum": 1},
                "from": {"type": "integer", "minimum": 1},
                "to": {"type": "integer", "minimum": 1},
            },
            "required": ["slug"],
        },
    },
    {
        "name": "tdp_list_records",
        "description": "List official UAP/UFO records with optional filters (collection, agency, tranche, year, decade, type, sort, page).",
        "inputSchema": {
            "type": "object",
            "properties": {
                "collection": {"type": "string", "description": "Collection slug (e.g. faa-uap, nasa-uap, osd-js-foia, cia-ufo, fbi-vault, usaf-bluebook)"},
                "agency": {"type": "string"},
                "tranche": {"type": "integer"},
                "year": {"type": "integer"},
                "page": {"type": "integer", "default": 1},
            },
        },
    },
    {
        "name": "tdp_get_record",
        "description": "Get full metadata, hosted media URLs, SHA-256 hashes, linked claims, and cross-referenced records for a single record slug.",
        "inputSchema": {
            "type": "object",
            "properties": {"slug": {"type": "string", "description": "Record slug (e.g. dow-uap-d186, nasa-uap-independent-study-team-final-report)"}},
            "required": ["slug"],
        },
    },
    {
        "name": "tdp_list_claims",
        "description": "List claims from the UAP claims scoreboard with optional filters (status, person, venue, year, evidenceState, page).",
        "inputSchema": {
            "type": "object",
            "properties": {
                "status": {"type": "string", "enum": ["corroborated", "contradicted", "unverified", "unfalsifiable"]},
                "person": {"type": "string", "description": "Person ID slug (e.g. david-grusch, luis-elizondo, jeffrey-nuccetelli)"},
                "evidenceState": {"type": "string", "enum": ["has_evidence", "contextual_only", "none"]},
                "page": {"type": "integer", "default": 1},
            },
        },
    },
    {
        "name": "tdp_get_claim",
        "description": "Get a single claim with word-for-word verified primary evidence rows, archived copy links, and related records.",
        "inputSchema": {
            "type": "object",
            "properties": {"claimId": {"type": "string", "description": "Claim ID slug"}},
            "required": ["claimId"],
        },
    },
    {
        "name": "tdp_get_person",
        "description": "Get a tracked official, witness, or journalist profile with their claims, verdict mix, hearing appearances, and cited records.",
        "inputSchema": {
            "type": "object",
            "properties": {"personId": {"type": "string", "description": "Person ID slug (e.g. david-fravor, ryan-graves)"}},
            "required": ["personId"],
        },
    },
]


def api_get(path: str, params: dict | None = None):
    qs = ""
    if params:
        clean = {k: str(v) for k, v in params.items() if v is not None and str(v).strip() != ""}
        if clean:
            qs = "?" + urllib.parse.urlencode(clean)
    url = f"{BASE}{path}{qs}"
    req = urllib.request.Request(url, headers={"User-Agent": UA, "Accept": "application/json"})
    with urllib.request.urlopen(req, timeout=20) as resp:
        return json.loads(resp.read().decode("utf-8"))


def call_tool(name: str, args: dict):
    if name == "tdp_search":
        return api_get("/search", {"q": args.get("q"), "kind": args.get("kind"), "limit": args.get("limit", 15), "page": args.get("page", 1)})
    if name == "tdp_get_record_text":
        params = {k: args[k] for k in ("page", "from", "to") if k in args and args[k] is not None}
        return api_get(f"/records/{urllib.parse.quote(args['slug'], safe='')}/text", params)
    if name == "tdp_list_records":
        return api_get("/records", args)
    if name == "tdp_get_record":
        return api_get(f"/records/{urllib.parse.quote(args['slug'], safe='')}")
    if name == "tdp_list_claims":
        return api_get("/claims", args)
    if name == "tdp_get_claim":
        return api_get(f"/claims/{urllib.parse.quote(args['claimId'], safe='')}")
    if name == "tdp_get_person":
        return api_get(f"/people/{urllib.parse.quote(args['personId'], safe='')}")
    raise ValueError(f"Unknown tool: {name}")


def send(obj: dict):
    sys.stdout.write(json.dumps(obj, ensure_ascii=False) + "\n")
    sys.stdout.flush()


def main():
    for raw in sys.stdin:
        line = raw.strip()
        if not line:
            continue
        try:
            msg = json.loads(line)
        except json.JSONDecodeError:
            continue
        mid = msg.get("id")
        method = msg.get("method")
        if method == "initialize":
            send({
                "jsonrpc": "2.0",
                "id": mid,
                "result": {
                    "protocolVersion": "2024-11-05",
                    "capabilities": {"tools": {}},
                    "serverInfo": {"name": "the-disclosure-problem", "version": "1.0.0"},
                },
            })
        elif method == "notifications/initialized":
            continue
        elif method == "tools/list":
            send({"jsonrpc": "2.0", "id": mid, "result": {"tools": TOOLS}})
        elif method == "tools/call":
            params = msg.get("params") or {}
            try:
                data = call_tool(params.get("name", ""), params.get("arguments") or {})
                send({
                    "jsonrpc": "2.0",
                    "id": mid,
                    "result": {"content": [{"type": "text", "text": json.dumps(data, indent=2, ensure_ascii=False)}]},
                })
            except urllib.error.HTTPError as e:
                send({
                    "jsonrpc": "2.0",
                    "id": mid,
                    "result": {"isError": True, "content": [{"type": "text", "text": f"HTTP {e.code}: {e.read().decode('utf-8', errors='replace')}"}]},
                })
            except Exception as e:
                send({
                    "jsonrpc": "2.0",
                    "id": mid,
                    "result": {"isError": True, "content": [{"type": "text", "text": str(e)}]},
                })
        elif mid is not None:
            send({"jsonrpc": "2.0", "id": mid, "error": {"code": -32601, "message": f"Method not found: {method}"}})


if __name__ == "__main__":
    main()
