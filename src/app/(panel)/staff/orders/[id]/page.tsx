import { OrderDesk } from "@/components/order-desk";
import { pageUser } from "@/lib/auth";
export default async function Order({ params }: { params: Promise<{ id: string }> }) {
  const me = await pageUser("staff");
  return <OrderDesk me={me} base="/staff/orders" param={(await params).id} />;
}
