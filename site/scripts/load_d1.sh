#!/usr/bin/env bash
# Rebuild the D1 database from build/sql. Summaries are re-imported from
# data/site/summaries.jsonl, the committed source of truth for generated text.
# Usage: scripts/load_d1.sh [--local|--remote] [--only table[,table...]]
# --only replaces just those tables' rows, for changes that touch nothing else (a full load rewrites every
# row, which counts against D1's daily write limit). It writes to the live database, so those tables are
# briefly empty.
# A full --remote load fills the standby database (the one the site is not using), checks it, then points
# wrangler.jsonc at it and deploys, so the live site never reads a half-loaded database.
set -euo pipefail

ROOT="$(cd "$(dirname "$0")/.." && pwd)"
WRANGLER="$ROOT/wrangler.jsonc"
declare -A D1_IDS=([disclosure-problem]=87d4a51f-916b-4005-9664-3dfca40f36c0 [disclosure-problem-b]=3ca91b3b-ec1a-4136-9d53-1ae90c40ec24)
# The first D1 binding (DB) is the site database; the Blue Book text database (BB) is loaded separately.
ACTIVE="$(grep -o '"database_name": "[^"]*"' "$WRANGLER" | head -1 | cut -d'"' -f4)"
DB="${D1_NAME:-$ACTIVE}"
TARGET="${1:---local}"
ONLY=""
case "$TARGET" in
  --local|--remote) ;;
  *) echo "usage: $0 [--local|--remote] [--only table[,table...]]" >&2; exit 2 ;;
esac
if [ "${2:-}" = "--only" ]; then
  ONLY="${3:?--only needs a comma-separated table list}"
fi

MIGRATION="$ROOT/src/db/migrations/0001_init.sql"
SQL_DIR="$ROOT/build/sql"
SUMMARIES="$ROOT/data/site/summaries.jsonl"
[ -d "$SQL_DIR" ] || { echo "missing $SQL_DIR; run scripts/prepare_site_data.py" >&2; exit 1; }

python3 -I "$ROOT/scripts/verify_site_data.py"

run() { npx wrangler d1 execute "$DB" "$TARGET" --yes --file "$1" >/dev/null; echo "applied $(basename "$1")"; }

if [ -n "$ONLY" ]; then
  TMP="$(mktemp -d)"
  trap 'rm -rf "$TMP"' EXIT
  for t in ${ONLY//,/ }; do
    files=("$SQL_DIR"/[0-9][0-9][0-9]_"$t".sql "$SQL_DIR"/[0-9][0-9][0-9]_"$t"_[0-9]*.sql)
    files=($(ls "${files[@]}" 2>/dev/null || true))
    [ ${#files[@]} -gt 0 ] || { echo "no SQL files for table $t" >&2; exit 1; }
    echo "DELETE FROM $t;" > "$TMP/000_clear_$t.sql"
    run "$TMP/000_clear_$t.sql"
    for f in "${files[@]}"; do run "$f"; done
  done
  echo "loaded $ONLY into $DB ($TARGET)"
  exit 0
fi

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

if [ "$TARGET" = --remote ] && [ -z "${D1_NAME:-}" ]; then
  for name in "${!D1_IDS[@]}"; do [ "$name" != "$ACTIVE" ] && DB="$name"; done
  echo "site reads $ACTIVE; loading standby $DB"
fi

run "$TMP/000_drop.sql"
run "$MIGRATION"
for f in "$SQL_DIR"/*.sql; do run "$f"; done
[ -s "$TMP/999_summaries.sql" ] && run "$TMP/999_summaries.sql"
echo "loaded $DB ($TARGET)"

if [ "$TARGET" = --remote ] && [ "$DB" != "$ACTIVE" ]; then
  python3 -I - "$ROOT/build/site.db" "$DB" <<'PY'
import json, sqlite3, subprocess, sys
site, db = sys.argv[1], sys.argv[2]
local = sqlite3.connect(site)
for t in ("records", "media", "record_media", "search_fts", "claims"):
    want = local.execute(f"SELECT count(*) FROM {t}").fetchone()[0]
    out = subprocess.run(["npx", "wrangler", "d1", "execute", db, "--remote", "--json", "--command", f"SELECT count(*) AS n FROM {t}"],
                         capture_output=True, text=True, check=True).stdout
    got = json.loads(out)[0]["results"][0]["n"]
    if got != want:
        sys.exit(f"{db}.{t} has {got} rows, expected {want}; not switching")
print(f"{db} matches build/site.db")
PY
  python3 -I - "$WRANGLER" "$ACTIVE" "${D1_IDS[$ACTIVE]}" "$DB" "${D1_IDS[$DB]}" <<'PY'
import sys
from pathlib import Path
p, old_name, old_id, new_name, new_id = Path(sys.argv[1]), *sys.argv[2:]
s = p.read_text()
for a, b in ((f'"database_name": "{old_name}"', f'"database_name": "{new_name}"'), (f'"database_id": "{old_id}"', f'"database_id": "{new_id}"')):
    if s.count(a) != 1:
        sys.exit(f"wrangler.jsonc: expected one {a}")
    s = s.replace(a, b)
p.write_text(s)
PY
  echo "wrangler.jsonc now points at $DB; deploying"
  cd "$ROOT"
  if ! { npm run build >"$TMP/build.log" 2>&1 && npm run deploy >"$TMP/deploy.log" 2>&1; }; then
    tail -20 "$TMP"/*.log >&2
    sed -i "s/\"database_name\": \"$DB\"/\"database_name\": \"$ACTIVE\"/; s/\"database_id\": \"${D1_IDS[$DB]}\"/\"database_id\": \"${D1_IDS[$ACTIVE]}\"/" "$WRANGLER"
    echo "deploy failed; wrangler.jsonc restored to $ACTIVE, the live site was not switched" >&2
    exit 1
  fi
  echo "live site now reads $DB"
fi
