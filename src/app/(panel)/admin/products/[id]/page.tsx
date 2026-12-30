import Link from "next/link";
import { notFound } from "next/navigation";
import { asc, eq } from "drizzle-orm";
import { addPhoto, deleteProduct, removePhoto, setSilk } from "@/app/actions/admin";
import { silkOf, Window } from "@/components/art";
import { ActionForm } from "@/components/client";
import { ProductForm } from "@/components/product-form";
import { Bars, Field } from "@/components/ui";
import { categories, getDb, likes, products, users } from "@/db";
import { count, desc } from "drizzle-orm";
import { pageUser } from "@/lib/auth";
export default async function EditProduct({ params }: { params: Promise<{ id: string }> }) {
  const me = await pageUser("staff");
  const id = Number((await params).id), db = await getDb();
  const [p] = Number.isSafeInteger(id) && id < 2 ** 31 ? await db.select().from(products).where(eq(products.id, id)) : [];
  if (!p) notFound();
  const cats = await db.select().from(categories).orderBy(asc(categories.position));
  const areas = await db.select({ label: users.city, value: count() }).from(likes).innerJoin(users, eq(users.id, likes.userId)).where(eq(likes.productId, id)).groupBy(users.city).orderBy(desc(count())).limit(10);
  const silk = silkOf({ ...p, cloth: cats.find((c) => c.id === p.categoryId)?.cloth ?? false });
  return <div className="stack-lg"><div className="stack"><Link className="small" href="/admin/products">All products</Link><h1>{p.name}</h1></div>
    <div className="cols"><ProductForm p={p} cats={cats} /><aside className="stack"><div style={{ maxWidth: 220 }}><Window art={p.art} imageId={p.imageId} colours={p.colours} name={p.name} /></div><Link href={`/p/${p.slug}`}>See it in the shop</Link>
      <div className="box stack"><h3>Photos</h3><p className="small muted">Customers slide through them on the page of the item. Up to 8.{silk !== undefined && " One of them can also be seen as moving silk."}</p>
        {[p.imageId, ...p.photos].some(Boolean) && <ul className="photos">{[p.imageId, ...p.photos].map((x, i) => x && <li key={x}><Window imageId={x} name={`Photo ${i + 1}`} />{silk !== undefined && (x === silk ? <p><strong>Silk view</strong></p> : <ActionForm action={setSilk} className="" submit="Use as silk" kind="link"><input type="hidden" name="id" value={p.id} /><input type="hidden" name="photo" value={x} /></ActionForm>)}<ActionForm action={removePhoto} className="" submit="Remove" kind="link bad" confirm="Remove this photo?"><input type="hidden" name="id" value={p.id} /><input type="hidden" name="photo" value={x} /></ActionForm></li>)}</ul>}
        <ActionForm action={addPhoto} submit="Add photo" kind="btn line sm" clear><input type="hidden" name="id" value={p.id} /><Field label="New photo" name="photo" type="file" accept="image/jpeg,image/png,image/webp" hint="JPG, PNG or WebP, up to 3.5 MB." required /></ActionForm></div>
      {me.role === "admin" && <div className="box stack"><h3>Likes by area, all time</h3><Bars unit="like" rows={areas} /></div>}
      <ActionForm action={deleteProduct} submit="Delete product" kind="btn line sm" confirm={`Delete ${p.name}? Its likes and history are deleted too. This cannot be undone. To keep them, hide it instead.`}><input type="hidden" name="id" value={p.id} /></ActionForm></aside></div></div>;
}
