#!/usr/bin/env python3
"""Build the Blue Book scan-text database from the OCR in uap-media-staging/bluebook-ocr.

One row per page with readable text, its rowid naid * 10000 + page (pages under 20 characters are blank backs,
photos and covers, and are left out). The text lives in its own D1 database, apart from the main site
database, so the main deploys never reload it. Writes build/bluebook.db for local checks and
build/bluebook-sql/*.sql for loading, each INSERT kept under D1's 100 KB statement limit.
usage: prepare_bluebook_text.py
"""
import gzip, json, re, sqlite3
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
OCR = ROOT.parent.parent / "uap-media-staging" / "bluebook-ocr"
MEDIA = ROOT / "data" / "site" / "bluebook_media.json"
SCHEMA = ROOT / "src" / "db" / "migrations" / "bluebook.sql"
DB = ROOT / "build" / "bluebook.db"
SQL = ROOT / "build" / "bluebook-sql"
STATEMENT_BYTES = 90_000
FILE_BYTES = 20_000_000


def pages():
    for item in json.loads(MEDIA.read_text()):
        f = OCR / f"{item['naid']}.txt.gz"
        if not f.exists():
            raise SystemExit(f"missing OCR for {item['naid']}")
        for n, text in enumerate(gzip.open(f, "rt", encoding="utf-8").read().split("\f"), 1):
            text = re.sub(r"\s+", " ", text).strip()
            if len(text) >= 20:
                yield item["naid"], n, text


def main():
    DB.unlink(missing_ok=True)
    SQL.mkdir(parents=True, exist_ok=True)
    for old in SQL.glob("*.sql"):
        old.unlink()
    con = sqlite3.connect(DB)
    con.executescript(SCHEMA.read_text())
    rows = list(pages())
    con.executemany("INSERT INTO bluebook_fts (rowid, body) VALUES (?, ?)", [(naid * 10000 + n, t) for naid, n, t in rows])
    con.commit()
    con.execute("INSERT INTO bluebook_fts (bluebook_fts) VALUES ('optimize')")
    con.commit()
    con.execute("VACUUM")
    con.close()

    lit = lambda s: "'" + s.replace("'", "''") + "'"
    files, out, size, stmt = 0, [], 0, []

    def flush_stmt():
        nonlocal size
        if stmt:
            s = "INSERT INTO bluebook_fts (rowid, body) VALUES " + ",".join(stmt) + ";\n"
            out.append(s)
            size += len(s.encode())
            stmt.clear()

    def flush_file():
        nonlocal files, size
        flush_stmt()
        if out:
            files += 1
            (SQL / f"{files:03d}.sql").write_text("".join(out))
            out.clear()
            size = 0

    stmt_bytes = 0
    for naid, n, text in rows:
        v = f"({naid * 10000 + n},{lit(text)})"
        if stmt and stmt_bytes + len(v.encode()) > STATEMENT_BYTES:
            flush_stmt()
            stmt_bytes = 0
            if size > FILE_BYTES:
                flush_file()
        stmt.append(v)
        stmt_bytes += len(v.encode())
    flush_file()
    print(f"{len(rows)} pages, {sum(len(r[2]) for r in rows) / 2**20:.0f} MiB text, "
          f"{DB.stat().st_size / 2**20:.0f} MiB database, {files} SQL files")


if __name__ == "__main__":
    main()
