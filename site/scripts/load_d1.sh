#!/usr/bin/env bash
# Rebuild the D1 database from build/sql. Summaries are re-imported from
# data/site/summaries.jsonl, the committed source of truth for generated text.
# Usage: scripts/load_d1.sh [--local|--remote]
set -euo pipefail

ROOT="$(cd "$(dirname "$0")/.." && pwd)"
DB="${D1_NAME:-disclosure-problem}"
TARGET="${1:---local}"
case "$TARGET" in
  --local|--remote) ;;
  *) echo "usage: $0 [--local|--remote]" >&2; exit 2 ;;
esac

MIGRATION="$ROOT/src/db/migrations/0001_init.sql"
SQL_DIR="$ROOT/build/sql"
SUMMARIES="$ROOT/data/site/summaries.jsonl"
[ -d "$SQL_DIR" ] || { echo "missing $SQL_DIR; run scripts/prepare_site_data.py" >&2; exit 1; }

python3 -I "$ROOT/scripts/verify_site_data.py"

TMP="$(mktemp -d)"
trap 'rm -rf "$TMP"' EXIT

python3 -I - "$MIGRATION" "$SUMMARIES" "$TMP" <<'PY'
import json, re, sys
from pathlib import Path
migration, summaries, tmp = Path(sys.argv[1]), Path(sys.argv[2]), Path(sys.argv[3])
schema = migration.read_text()
tables = re.findall(r"CREATE (?:VIRTUAL )?TABLE (\w+)", schema)
refs = {m.group(1): set(re.findall(r"REFERENCES (\w+)", m.group(2)))
        for m in re.finditer(r"CREATE (?:VIRTUAL )?TABLE (\w+)(.*?)(?=CREATE (?:VIRTUAL )?TABLE |\Z)", schema, re.S)}
# Remote D1 rejects dropping a table that rows elsewhere still reference, even with deferred keys,
# so drop every referencing table before the table it points to (creation order alone is not enough).
order = []
def visit(t):
    if t in order: return
    for child in (c for c in tables if t in refs.get(c, ())): visit(child)
    order.append(t)
for t in reversed(tables): visit(t)
(tmp / "000_drop.sql").write_text("PRAGMA defer_foreign_keys = true;\n" + "".join(f"DROP TABLE IF EXISTS {t};\n" for t in order))
lit = lambda v: "NULL" if v is None else "'" + str(v).replace("'", "''") + "'"
cols = ["subject_type", "subject_id", "summary", "model", "generated_at", "source_hash", "scope", "status"]
out = []
if summaries.exists():
    for line in summaries.read_text().splitlines():
        if line.strip():
            s = json.loads(line)
            out.append(f"INSERT INTO summaries ({', '.join(cols)}) VALUES ({', '.join(lit(s.get(c)) for c in cols)});\n")
(tmp / "999_summaries.sql").write_text("".join(out))
PY

run() { npx wrangler d1 execute "$DB" "$TARGET" --yes --file "$1" >/dev/null; echo "applied $(basename "$1")"; }

run "$TMP/000_drop.sql"
run "$MIGRATION"
for f in "$SQL_DIR"/*.sql; do run "$f"; done
[ -s "$TMP/999_summaries.sql" ] && run "$TMP/999_summaries.sql"
echo "loaded $DB ($TARGET)"
