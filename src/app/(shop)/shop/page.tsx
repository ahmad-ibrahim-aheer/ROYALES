import { ShopList, shopMeta } from "@/components/shop-list";
export const generateMetadata = async ({ searchParams }: { searchParams: Promise<Record<string, string>> }) => shopMeta(await searchParams);
export default async function Shop({ searchParams }: { searchParams: Promise<Record<string, string>> }) { return <ShopList query={await searchParams} />; }
