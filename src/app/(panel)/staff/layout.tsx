import { ordersToDo } from "@/components/order-desk";
import { Panel } from "@/components/panel";
import { pageUser } from "@/lib/auth";
export const metadata = { title: "Staff panel", robots: { index: false } };
export default async function StaffLayout({ children }: { children: React.ReactNode }) {
  const user = await pageUser("staff"), todo = await ordersToDo();
  return <Panel user={user} title="Staff panel" exact="/staff" settings={user.role === "admin" ? "/admin/settings" : "/staff/security"} links={[{ href: "/staff/orders", label: "Orders", icon: "box", count: todo }, { href: "/staff", label: "Posts", icon: "pen" }, { href: "/staff/posts/new", label: "Write a post", icon: "plus" }, ...(user.role === "admin" ? [{ href: "/admin", label: "Back to admin", icon: "home" as const }] : [{ href: "/staff/security", label: "Password and login", icon: "team" as const }])]}>{children}</Panel>;
}
