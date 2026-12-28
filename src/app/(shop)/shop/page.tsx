import { ShopList } from "@/components/shop-list";
export const metadata = { title: "Shop" };
export default async function Shop({ searchParams }: { searchParams: Promise<Record<string, string>> }) { return <ShopList query={await searchParams} />; }
