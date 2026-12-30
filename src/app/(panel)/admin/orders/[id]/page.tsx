import { OrderDesk } from "@/components/order-desk";
import { pageUser } from "@/lib/auth";
export default async function Order({ params }: { params: Promise<{ id: string }> }) {
  const me = await pageUser("admin");
  return <OrderDesk me={me} base="/admin/orders" param={(await params).id} />;
}
