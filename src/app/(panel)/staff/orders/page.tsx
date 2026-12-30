import { OrderTable } from "@/components/order-desk";
import { pageUser } from "@/lib/auth";
export default async function Orders({ searchParams }: { searchParams: Promise<{ show?: string }> }) {
  const me = await pageUser("staff");
  return <OrderTable me={me} base="/staff/orders" asked={(await searchParams).show} />;
}
