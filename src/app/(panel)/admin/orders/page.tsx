import { OrderTable } from "@/components/order-desk";
import { pageUser } from "@/lib/auth";
export default async function Orders({ searchParams }: { searchParams: Promise<{ show?: string }> }) {
  const me = await pageUser("admin");
  return <OrderTable me={me} base="/admin/orders" asked={(await searchParams).show} />;
}
