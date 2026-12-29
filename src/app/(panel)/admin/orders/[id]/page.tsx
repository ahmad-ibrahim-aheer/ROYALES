import { OrderDesk } from "@/components/order-desk";
import { pageUser } from "@/lib/auth";
export default async function Order({ params }: { params: Promise<{ id: string }> }) {
  await pageUser("admin");
  return <OrderDesk base="/admin/orders" param={(await params).id} customers />;
}
