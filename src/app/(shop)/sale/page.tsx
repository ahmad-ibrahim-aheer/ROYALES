import { ShopList } from "@/components/shop-list";
export const metadata = { title: "Men's wear and cloth on sale in Pakistan", description: "Lower prices on men's wear and unstitched cloth at Royale. Delivery to Sargodha, all of Punjab and all over Pakistan.", alternates: { canonical: "/sale" } };
export default async function Sale({ searchParams }: { searchParams: Promise<Record<string, string>> }) { return <ShopList query={await searchParams} sale />; }
