import { OrderTable } from "@/components/order-desk";
import { pageUser } from "@/lib/auth";
export default async function Orders({ searchParams }: { searchParams: Promise<{ show?: string }> }) {
  await pageUser("staff");
  return <OrderTable base="/staff/orders" asked={(await searchParams).show} />;
}
