import type { Metadata, Viewport } from "next";
import { Host_Grotesk } from "next/font/google";
import { cookies } from "next/headers";
import { LiquidGlass } from "@/components/glass";
import { ZoneFade } from "@/components/motion";
import { siteUrl } from "@/lib/changed";
import "./globals.css";

const font = Host_Grotesk({ subsets: ["latin"], variable: "--font", display: "swap" });
export const metadata: Metadata = {
  metadataBase: new URL(siteUrl()),
  title: { default: "Royale | Men's wear and unstitched cloth in Pakistan", template: "%s | Royale" },
  description: "Royale, also known as The Royales: men's wear and unstitched cloth, with tailoring. Delivery to Sargodha, all of Punjab and all over Pakistan.",
  verification: { google: "eEL8VaAuqxqRalVxhq7XC6l_lEW4JTLFH_VPmq8Sjr0" },
};
export const viewport: Viewport = { themeColor: [{ media: "(prefers-color-scheme: light)", color: "#e6e6e3" }, { media: "(prefers-color-scheme: dark)", color: "#070707" }] };

export default async function Root({ children }: { children: React.ReactNode }) {
  const theme = (await cookies()).get("theme")?.value;
  return <html lang="en" className={font.variable} data-theme={theme === "light" || theme === "dark" ? theme : undefined} suppressHydrationWarning><body><ZoneFade>{children}</ZoneFade><LiquidGlass /></body></html>;
}
