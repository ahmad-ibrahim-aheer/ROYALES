import { Liquid } from "@/components/liquid";
import { NavLinks } from "@/components/client";
import { pageUser } from "@/lib/auth";
export const metadata = { title: "Your account", robots: { index: false } };
export default async function AccountLayout({ children }: { children: React.ReactNode }) {
  await pageUser();
  return <div className="wrap page"><Liquid className="tabs" label="Your account"><NavLinks exact="/account" links={[{ href: "/account", label: "Overview" }, { href: "/account/orders", label: "Orders" }, { href: "/account/likes", label: "Likes" }, { href: "/account/history", label: "Browsing history" }, { href: "/account/shares", label: "Shares" }, { href: "/account/profile", label: "Profile" }]} /></Liquid>{children}</div>;
}
