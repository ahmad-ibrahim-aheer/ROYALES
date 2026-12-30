import Link from "next/link";
import { asc, desc, eq, ilike } from "drizzle-orm";
import { Window } from "@/components/art";
import { ProductForm } from "@/components/product-form";
import { Price } from "@/components/ui";
import { categories, getDb, products } from "@/db";
import { pageUser } from "@/lib/auth";
import { productFields } from "@/lib/catalog";
import { stockState } from "@/lib/format";
export default async function Products({ searchParams }: { searchParams: Promise<{ q?: string; saved?: string; add?: string }> }) {
  const me = await pageUser("staff");
  const { q, saved, add } = await searchParams, db = await getDb(), cats = await db.select().from(categories).orderBy(asc(categories.position));
  const rows = await db.select(productFields).from(products).innerJoin(categories, eq(categories.id, products.categoryId)).where(typeof q === "string" && q ? ilike(products.name, `%${q.replace(/[\\%_]/g, "\\$&")}%`) : undefined).orderBy(desc(products.id)).limit(500);
  return <div className="stack-lg"><div className="row between"><h1>Products</h1><form role="search"><input type="search" name="q" defaultValue={q} placeholder="Search products" aria-label="Search products" /></form></div>
    {saved && <p className="msg" role="status">Product added. It is in the shop now.</p>}
    <details className="box" open={!!add || undefined}><summary className="label" style={{ cursor: "pointer" }}>Add a product</summary><div style={{ marginTop: "1.25rem", maxWidth: 640 }}>{cats.length ? <ProductForm cats={cats} /> : me.role === "admin" ? <p>Add a <Link href="/admin/categories">category</Link> first.</p> : <p>There are no categories yet. Ask the admin to add one.</p>}</div></details>
    <div className="scroll"><table><thead><tr><th><span className="sr">Picture</span></th><th>Name</th><th>Category</th><th>Price</th><th>Materials</th><th>Sizes</th><th className="r">Stock</th><th className="r">Likes</th><th>Shown</th></tr></thead><tbody>{rows.map((p) => <tr key={p.id}><td><Window art={p.art} imageId={p.imageId} colours={p.colours} name="" /></td><td><Link href={`/admin/products/${p.id}`}>{p.name}</Link></td><td>{p.category}</td><td><Price p={p} /></td><td>{p.materials.replaceAll(",", ", ") || "None"}</td><td>{p.sizes.replaceAll(",", ", ") || "None"}</td><td className="r">{p.stock === 0 ? <span className={`status ${p.preorder ? "wait" : "bad"}`}>{stockState(p)}</span> : p.stock}</td><td className="r">{p.likes}</td><td>{p.hidden || p.categoryHidden ? "Hidden" : p.featured ? "Home page" : "Yes"}</td></tr>)}</tbody></table></div></div>;
}
