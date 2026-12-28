import { desc, eq } from "drizzle-orm";
import { Empty } from "@/components/ui";
import { auditLog, getDb, users } from "@/db";
import { pageUser } from "@/lib/auth";
import { dayTime } from "@/lib/format";
export default async function Activity() {
  await pageUser("admin");
  const rows = await (await getDb()).select({ a: auditLog, name: users.name }).from(auditLog).leftJoin(users, eq(users.id, auditLog.actorId)).orderBy(desc(auditLog.id)).limit(300);
  return <div className="stack-lg"><h1>Activity log</h1>{rows.length ? <div className="scroll"><table><thead><tr><th>When</th><th>Who</th><th>What</th></tr></thead><tbody>{rows.map((r) => <tr key={r.a.id}><td style={{ whiteSpace: "nowrap" }}>{dayTime(r.a.createdAt)}</td><td>{r.name ?? "Deleted account"}</td><td>{r.a.action}</td></tr>)}</tbody></table></div> : <Empty text="Changes made in the panels will show here." />}</div>;
}
