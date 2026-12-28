import type { MetadataRoute } from "next";
import { siteUrl } from "@/lib/changed";
// The address of the shop is known when the page is asked for, not when it is built.
export const dynamic = "force-dynamic";
export default function robots(): MetadataRoute.Robots {
  return { rules: { userAgent: "*", allow: "/", disallow: ["/api/", "/admin", "/staff", "/account", "/cart", "/checkout", "/reset/"] }, sitemap: `${siteUrl()}/sitemap.xml` };
}
