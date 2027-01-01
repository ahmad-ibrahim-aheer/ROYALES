import { notFound } from "next/navigation";
import { ShopList } from "@/components/shop-list";
import { listProducts } from "@/lib/catalog";
import { collections } from "@/lib/collections";
import { brief } from "@/lib/seo";
import { getSettings } from "@/lib/settings";
type Props = { params: Promise<{ collection: string }>; searchParams: Promise<Record<string, string>> };
const find = async (p: Props["params"]) => { const { collection } = await p; return collections.find((c) => c.slug === collection) ?? notFound(); };
export async function generateMetadata({ params, searchParams }: Props) {
  const c = await find(params), q = await searchParams, page = Math.floor(Number(q.page)) || 1, filled = (await listProducts({ where: c.where, limit: 1 })).length > 0;
  return { title: c.title, description: brief(c.about, `${(await getSettings()).payCod ? "Cash on delivery" : "Delivery"} in Sargodha and all over Pakistan`), ...(filled && !q.colour && !q.q ? { alternates: { canonical: `/${c.slug}${page > 1 ? `?page=${page}` : ""}` } } : { robots: { index: false } }) };
}
export default async function CollectionPage({ params, searchParams }: Props) { const c = await find(params); return <ShopList query={{ ...(await searchParams), category: undefined }} collection={c} />; }
