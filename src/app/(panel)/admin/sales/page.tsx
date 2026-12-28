import { asc, desc, eq } from "drizzle-orm";
import { deleteSale, saveSale, toggleSale } from "@/app/actions/admin";
import { ActionForm } from "@/components/client";
import { Empty, Field } from "@/components/ui";
import { categories, getDb, products, sales } from "@/db";
import { pageUser } from "@/lib/auth";
import { day, isoDay } from "@/lib/format";
export default async function Sales() {
  await pageUser("admin");
  const db = await getDb(), now = new Date();
  const [rows, cats, items] = await Promise.all([db.select({ s: sales, c: categories.name, p: products.name }).from(sales).leftJoin(categories, eq(categories.id, sales.categoryId)).leftJoin(products, eq(products.id, sales.productId)).orderBy(desc(sales.id)), db.select().from(categories).orderBy(asc(categories.name)), db.select({ id: products.id, name: products.name }).from(products).orderBy(asc(products.name))]);
  const state = (s: typeof sales.$inferSelect) => !s.active ? ["Off", ""] : s.startsAt > now ? ["Starts later", ""] : s.endsAt <= now ? ["Ended", ""] : ["Running", "good"];
  return <div className="stack-lg"><h1>Sales</h1>
    <section className="box stack"><div><h2>Add a sale</h2><p className="muted small">If two sales cover the same item, customers get the bigger discount.</p></div><ActionForm action={saveSale} submit="Add sale" clear><div className="two"><Field label="Name" name="name" placeholder="Eid sale" required maxLength={80} /><Field label="Discount in percent" name="percent" type="number" min={1} max={90} required />
      <div className="field"><label htmlFor="f-target">What is on sale</label><select id="f-target" name="target" defaultValue="all"><option value="all">Everything</option><optgroup label="Categories">{cats.map((c) => <option key={c.id} value={`c:${c.id}`}>{c.name}</option>)}</optgroup><optgroup label="Products">{items.map((p) => <option key={p.id} value={`p:${p.id}`}>{p.name}</option>)}</optgroup></select></div>
      <Field label="First day" name="from" type="date" defaultValue={isoDay(now)} required /><Field label="Last day" name="to" type="date" defaultValue={isoDay(new Date(now.getTime() + 7 * 864e5))} required /></div></ActionForm></section>
    {rows.length ? <div className="scroll"><table><thead><tr><th>Sale</th><th>Discount</th><th>On</th><th>Dates</th><th>State</th><th /></tr></thead><tbody>{rows.map(({ s, c, p }) => { const [label, tone] = state(s); return <tr key={s.id}><td>{s.name}</td><td>{s.percent}%</td><td>{p ?? c ?? "Everything"}</td><td>{day(s.startsAt)} to {day(new Date(s.endsAt.getTime() - 1))}</td><td><span className={`status ${tone}`}>{label}</span></td><td><div className="row" style={{ flexWrap: "nowrap", justifyContent: "end" }}><ActionForm action={toggleSale} submit={s.active ? "Turn off" : "Turn on"} kind="link" className=""><input type="hidden" name="id" value={s.id} /><input type="hidden" name="active" value={s.active ? "0" : "1"} /></ActionForm><ActionForm action={deleteSale} submit="Delete" kind="link bad" className="" confirm={`Delete the sale ${s.name}?`}><input type="hidden" name="id" value={s.id} /></ActionForm></div></td></tr>; })}</tbody></table></div> : <Empty text="No sales yet. Add one above." />}</div>;
}
