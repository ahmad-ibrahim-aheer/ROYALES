import { sql } from "drizzle-orm";
import { Empty, ProductGrid } from "@/components/ui";
import { pageUser } from "@/lib/auth";
import { listProducts } from "@/lib/catalog";
import { likedIds } from "@/lib/mine";
export default async function Likes() {
  const user = await pageUser("customer", "/account/likes");
  const items = await listProducts({ limit: 200, where: sql`exists (select 1 from likes x where x.product_id = "products"."id" and x.user_id = ${user.id})` });
  return <div className="stack-lg"><h1>Items you like</h1>{items.length ? <ProductGrid items={items} liked={await likedIds()} /> : <Empty text="Tap the heart on an item to keep it here." href="/shop" action="Go to the shop" />}</div>;
}
