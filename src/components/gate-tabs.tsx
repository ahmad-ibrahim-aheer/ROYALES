"use client";
import Link from "next/link";
import { usePathname, useSearchParams } from "next/navigation";
import { Liquid } from "./liquid";
export function GateTabs() {
  const path = usePathname(), next = useSearchParams().get("next"), q = next ? `?next=${encodeURIComponent(next)}` : "";
  if (path !== "/login" && path !== "/signup") return null;
  return <Liquid className="gate-tabs" label="Log in or join">{[["/login", "Log in"], ["/signup", "Join"]].map(([href, label]) => <Link key={href} href={href + q} replace aria-current={path === href ? "page" : undefined}>{label}</Link>)}</Liquid>;
}
