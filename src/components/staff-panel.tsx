import type { User } from "@/lib/auth";
import { reviewsToDo } from "@/lib/reviews";
import { ordersToDo } from "./order-desk";
import { Panel } from "./panel";
/** The menu of the staff, on their own pages and on the admin pages they may use. */
export const StaffPanel = async ({ user, children }: { user: User; children: React.ReactNode }) => <Panel user={user} title="Staff panel" exact="/admin" settings={user.role === "admin" ? "/admin/settings" : "/staff/security"} search
  links={[{ href: "/staff/orders", label: "Orders", icon: "box", count: await ordersToDo() }, { href: "/admin/products", label: "Products", icon: "shirt" }, { href: "/admin/sales", label: "Sales", icon: "sale" }, { href: "/admin/customers", label: "Customers", icon: "people" }, { href: "/admin/reviews", label: "Reviews", icon: "pen", count: await reviewsToDo() }, user.role === "admin" ? { href: "/admin", label: "Back to admin", icon: "home" } : { href: "/staff/security", label: "Password and login", icon: "team" }]}>{children}</Panel>;
