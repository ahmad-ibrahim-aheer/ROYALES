import path from "node:path";
import type { PgliteDatabase } from "drizzle-orm/pglite";
import * as schema from "./schema";

export type DB = PgliteDatabase<typeof schema>;
const store = globalThis as unknown as { __royaleDb?: Promise<DB> };
const migrationsFolder = path.join(process.cwd(), "drizzle");

/** Online: PostgreSQL through DATABASE_URL. On your PC: a built-in PostgreSQL in .data/ */
async function connect(): Promise<DB> {
  const url = process.env.DATABASE_URL;
  if (url) {
    const { drizzle } = await import("drizzle-orm/node-postgres");
    const { Pool } = await import("pg");
    const { attachDatabasePool } = await import("@vercel/functions");
    const pool = new Pool({ connectionString: url, max: 5, idleTimeoutMillis: 5_000 });
    attachDatabasePool(pool); // closes idle connections before Vercel pauses the site
    return drizzle(pool, { schema }) as unknown as DB;
  }
  if (process.env.VERCEL) throw new Error("DATABASE_URL is missing. Add it in the Vercel project settings.");
  const { PGlite } = await import("@electric-sql/pglite");
  const { drizzle } = await import("drizzle-orm/pglite");
  const { migrate } = await import("drizzle-orm/pglite/migrator");
  // Two programs in one folder break the files, so a build never opens the folder that "npm run dev" uses
  const dir = process.env.NEXT_PHASE === "phase-production-build" ? "memory://" : process.env.PGLITE_DIR ?? path.join(process.cwd(), ".data", "db");
  if (dir !== "memory://") (await import("node:fs")).mkdirSync(dir, { recursive: true });
  const db = drizzle(new PGlite(dir), { schema });
  await migrate(db, { migrationsFolder });
  return db;
}

export function getDb(): Promise<DB> {
  return (store.__royaleDb ??= connect().catch((e) => {
    store.__royaleDb = undefined;
    throw e;
  }));
}
export * from "./schema";
