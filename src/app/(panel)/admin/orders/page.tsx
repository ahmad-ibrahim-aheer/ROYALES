import { OrderTable } from "@/components/order-desk";
import { pageUser } from "@/lib/auth";
export default async function Orders({ searchParams }: { searchParams: Promise<{ show?: string }> }) {
  await pageUser("admin");
  return <OrderTable base="/admin/orders" asked={(await searchParams).show} />;
}
