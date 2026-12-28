import { and, eq, ne, or } from "drizzle-orm";
import { Panel } from "@/components/panel";
import { getDb, orders } from "@/db";
import { pageUser } from "@/lib/auth";
export const metadata = { title: "Admin", robots: { index: false } };
export default async function AdminLayout({ children }: { children: React.ReactNode }) {
  const user = await pageUser("admin");
  const todo = await (await getDb()).$count(orders, and(ne(orders.status, "cancelled"), or(eq(orders.status, "pending"), eq(orders.paymentStatus, "submitted"))));
  return <Panel user={user} title="Admin" exact="/admin" settings="/admin/settings" search links={[{ href: "/admin", label: "Home", icon: "home" }, { href: "/admin/orders", label: "Orders", icon: "box", count: todo }]}
    group={{ label: "Catalogue", links: [{ href: "/admin/products", label: "Products", icon: "shirt" }, { href: "/admin/categories", label: "Categories", icon: "grid" }, { href: "/admin/sales", label: "Sales", icon: "sale" }] }}
    more={[{ href: "/admin/customers", label: "Customers", icon: "people" }, { href: "/staff", label: "Blog", icon: "pen" }, { href: "/admin/staff", label: "Team", icon: "team" }, { href: "/admin/activity", label: "Activity log", icon: "clock" }]}>{children}</Panel>;
}
