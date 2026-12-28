import { sql } from "drizzle-orm";
import { getDb } from "@/db";
import { sha256 } from "./crypto";

/** Counts a hit. Returns false once `max` hits were made inside the window. */
export async function allow(name: string, id: string, max: number, seconds: number) {
  const db = await getDb();
  const key = `${name}:${sha256(id).slice(0, 32)}`;
  const { rows } = await db.execute<{ count: number }>(sql`
    insert into rate_limits (key, count, reset_at) values (${key}, 1, now() + ${seconds} * interval '1 second')
    on conflict (key) do update set
      count = case when rate_limits.reset_at < now() then 1 else rate_limits.count + 1 end,
      reset_at = case when rate_limits.reset_at < now() then excluded.reset_at else rate_limits.reset_at end
    returning count`);
  if (Math.random() < 0.01) await db.execute(sql`delete from rate_limits where reset_at < now()`);
  return Number(rows[0].count) <= max;
}
