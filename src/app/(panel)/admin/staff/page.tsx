import { asc, ne } from "drizzle-orm";
import { addStaff } from "@/app/actions/admin";
import { AccountActions } from "@/components/account-actions";
import { ActionForm } from "@/components/client";
import { Field } from "@/components/ui";
import { getDb, users } from "@/db";
import { pageUser } from "@/lib/auth";
export default async function Team() {
  const me = await pageUser("admin"), rows = await (await getDb()).select().from(users).where(ne(users.role, "customer")).orderBy(asc(users.createdAt));
  return <div className="stack-lg"><h1>Team</h1><section className="box stack"><h2>Add a person</h2><ActionForm action={addStaff} submit="Add to team" clear><div className="two"><Field label="Name" name="name" required /><Field label="Email" name="email" type="email" autoComplete="off" required /><Field label="First password" name="password" type="password" autoComplete="new-password" minLength={10} hint="At least 10 characters." required />
    <div className="field"><label htmlFor="f-role">Access</label><select id="f-role" name="role" defaultValue="staff"><option value="staff">Staff: orders, items, sales, customers and reviews</option><option value="admin">Admin, everything</option></select></div></div></ActionForm></section>
    <ul className="lines">{rows.map((u) => <li key={u.id} style={{ flexWrap: "wrap" }}><div className="grow"><h3>{u.name} {u.disabled && <span className="status bad">Blocked</span>}</h3><p className="muted small">{u.role === "admin" ? "Admin" : "Staff"}, {u.email}, two-step login {u.totpSecret ? "on" : "off"}</p></div>{u.id !== me.id && <AccountActions id={u.id} name={u.name} disabled={u.disabled} remove />}</li>)}</ul></div>;
}
