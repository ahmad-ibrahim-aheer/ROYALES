import { asc, count, eq } from "drizzle-orm";
import { deleteCategory, saveCategory } from "@/app/actions/admin";
import { ActionForm } from "@/components/client";
import { categories, getDb, products } from "@/db";
import { pageUser } from "@/lib/auth";
import { plural } from "@/lib/format";
type C = typeof categories.$inferSelect;
const Form = ({ c }: { c?: C }) => <ActionForm action={saveCategory} submit={c ? "Save" : "Add category"} clear={!c} kind={c ? "btn line" : "btn"}>
  {c && <input type="hidden" name="id" value={c.id} />}
  <div className="two"><label className="field">Name<input name="name" defaultValue={c?.name} maxLength={60} required /></label><label className="field">Short description<input name="description" defaultValue={c?.description} maxLength={300} /></label><label className="field">Position<input name="position" type="number" min={0} max={999} defaultValue={c?.position ?? 0} /></label></div>
  <label className="tick"><input type="checkbox" name="cloth" defaultChecked={c?.cloth ?? true} /> These items are cloth: offer the silk view, and show folded cloth until they have photos</label>
  <label className="tick"><input type="checkbox" name="hidden" defaultChecked={c?.hidden} /> Hide this category and its items</label></ActionForm>;
export default async function Categories() {
  await pageUser("admin");
  const rows = await (await getDb()).select({ c: categories, n: count(products.id) }).from(categories).leftJoin(products, eq(products.categoryId, categories.id)).groupBy(categories.id).orderBy(asc(categories.position), asc(categories.name));
  return <div className="stack-lg"><h1>Categories</h1><section className="box stack"><h2>Add a category</h2><Form /></section>
    {rows.map(({ c, n }) => <section className="box stack" key={c.id}><div className="row between"><h2>{c.name}</h2><div className="row"><span className="muted">{plural(n, "product")}</span>{n === 0 && <ActionForm action={deleteCategory} submit="Delete" kind="link bad" className="row" confirm={`Delete the category ${c.name}?`}><input type="hidden" name="id" value={c.id} /></ActionForm>}</div></div><Form c={c} /></section>)}</div>;
}
