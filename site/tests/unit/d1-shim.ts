import { DatabaseSync } from "node:sqlite";
import { drizzle } from "drizzle-orm/d1";
import * as schema from "../../src/db/schema";

// Minimal D1Database over node:sqlite so query modules run against build/site.db or in-memory DBs in tests.
function wrapSqlite(db: DatabaseSync) {
  const prepare = (query: string) => {
    let params: unknown[] = [];
    const stmt = {
      bind(...p: unknown[]) {
        params = p;
        return stmt;
      },
      async all() {
        return { results: db.prepare(query).all(...(params as never[])), success: true, meta: {} };
      },
      async raw() {
        const s = db.prepare(query);
        s.setReturnArrays(true);
        return s.all(...(params as never[]));
      },
      async first(col?: string) {
        const row = db.prepare(query).get(...(params as never[])) as Record<string, unknown> | undefined;
        return row ? (col ? row[col] : row) : null;
      },
      async run() {
        db.prepare(query).run(...(params as never[]));
        return { success: true, meta: {} };
      },
    };
    return stmt;
  };
  return { prepare, batch: async (stmts: { all(): Promise<unknown> }[]) => Promise.all(stmts.map((s) => s.all())) };
}

export function testDb(path = new URL("../../build/site.db", import.meta.url).pathname) {
  return drizzle(wrapSqlite(new DatabaseSync(path, { readOnly: true })) as unknown as D1Database, { schema });
}

export function memoryDb(setup: (db: DatabaseSync) => void) {
  const raw = new DatabaseSync(":memory:");
  setup(raw);
  return drizzle(wrapSqlite(raw) as unknown as D1Database, { schema });
}
