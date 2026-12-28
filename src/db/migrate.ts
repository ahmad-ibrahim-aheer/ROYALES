import { existsSync } from "node:fs";
if (existsSync(".env.local")) process.loadEnvFile(".env.local");

export async function runMigrations() {
  const url = process.env.DATABASE_URL && (process.env.DATABASE_URL_UNPOOLED || process.env.DATABASE_URL);
  if (!url) return; // the built-in database updates itself when it opens
  const { drizzle } = await import("drizzle-orm/node-postgres");
  const { migrate } = await import("drizzle-orm/node-postgres/migrator");
  const { Pool } = await import("pg");
  const pool = new Pool({ connectionString: url });
  await migrate(drizzle(pool), { migrationsFolder: "./drizzle" });
  await pool.end();
}
if (process.argv[1]?.endsWith("migrate.ts")) {
  await runMigrations();
  console.log("Database is up to date.");
}
