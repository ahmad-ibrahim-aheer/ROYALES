import { Panel } from "@/components/panel";
import { ordersToDo } from "@/components/order-desk";
import { StaffPanel } from "@/components/staff-panel";
import { pageUser } from "@/lib/auth";
import { reviewsToDo } from "@/lib/reviews";
export const metadata = { title: "Admin", robots: { index: false } };
export default async function AdminLayout({ children }: { children: React.ReactNode }) {
  // Staff may use some of these pages. Every page checks by itself who may see it.
  const user = await pageUser("staff");
  if (user.role !== "admin") return <StaffPanel user={user}>{children}</StaffPanel>;
  const [todo, waiting] = await Promise.all([ordersToDo(), reviewsToDo()]);
  return <Panel user={user} title="Admin" exact="/admin" settings="/admin/settings" search links={[{ href: "/admin", label: "Home", icon: "home" }, { href: "/admin/orders", label: "Orders", icon: "box", count: todo }]}
    group={{ label: "Catalogue", links: [{ href: "/admin/products", label: "Products", icon: "shirt" }, { href: "/admin/categories", label: "Categories", icon: "grid" }, { href: "/admin/tailors", label: "Tailors", icon: "scissors" }, { href: "/admin/sales", label: "Sales", icon: "sale" }] }}
    more={[{ href: "/admin/customers", label: "Customers", icon: "people" }, { href: "/admin/reviews", label: "Reviews", icon: "pen", count: waiting }, { href: "/admin/staff", label: "Team", icon: "team" }, { href: "/admin/activity", label: "Activity log", icon: "clock" }]}>{children}</Panel>;
}
