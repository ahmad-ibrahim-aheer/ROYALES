import { is, sql } from "drizzle-orm";
import { getTableConfig, PgTable } from "drizzle-orm/pg-core";
import type { DB } from "./index";
import * as schema from "./schema";

/** Every table, with the ones that others point to first. */
export function tablesInOrder() {
  const left = new Set(Object.values(schema as Record<string, unknown>).filter((t): t is PgTable => is(t, PgTable))), done: PgTable[] = [];
  while (left.size) {
    const next = [...left].filter((t) => getTableConfig(t).foreignKeys.every((k) => { const to = k.reference().foreignTable; return to === t || !left.has(to); }));
    if (!next.length) throw new Error("Tables point to each other in a circle.");
    for (const t of next) { left.delete(t); done.push(t); }
  }
  return done;
}
/** Copies the whole shop into an empty database. It happens completely or not at all, and the old database is only read. */
export async function copyShop(from: DB, to: DB, say: (line: string) => void = () => {}) {
  const tables = tablesInOrder();
  for (const t of tables) if (await to.$count(t)) throw new Error(`The new database is not empty: ${getTableConfig(t).name} has rows. Nothing was copied.`);
  await from.transaction((old) => to.transaction(async (fresh) => {
    for (const t of tables) {
      let n = 0;
      for (;;) { const rows = await old.select().from(t).orderBy(sql`ctid`).limit(40).offset(n); if (!rows.length) break; await fresh.insert(t).values(rows); n += rows.length; }
      const { name, columns } = getTableConfig(t);
      for (const c of columns) if (c.columnType === "PgSerial" && n) await fresh.execute(sql`select setval(pg_get_serial_sequence(${name}, ${c.name}), (select max(${sql.identifier(c.name)}) from ${sql.identifier(name)}))`);
      say(`${name}: ${n}`);
    }
  }), { isolationLevel: "repeatable read", accessMode: "read only" });
}

if (process.argv[1]?.endsWith("copy.ts")) {
  const { runMigrations } = await import("./migrate"), url = process.env.NEW_DATABASE_URL;
  if (!url) throw new Error("Set NEW_DATABASE_URL to the address of the new database first.");
  await runMigrations(url);
  const { getDb } = await import("./index"), { drizzle } = await import("drizzle-orm/node-postgres"), { Pool } = await import("pg"), pool = new Pool({ connectionString: url, max: 1 });
  await copyShop(await getDb(), drizzle(pool, { schema }) as unknown as DB, console.log);
  console.log("Copied. Now set DATABASE_URL to the new database."); process.exit(0);
}
