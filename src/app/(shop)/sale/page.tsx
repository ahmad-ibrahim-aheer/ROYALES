import { ShopList } from "@/components/shop-list";
export const metadata = { title: "Sale" };
export default async function Sale({ searchParams }: { searchParams: Promise<Record<string, string>> }) { return <ShopList query={await searchParams} sale />; }
