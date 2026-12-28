import type { Metadata, Viewport } from "next";
import { Geist_Mono, Host_Grotesk } from "next/font/google";
import { cookies } from "next/headers";
import { LiquidGlass } from "@/components/glass";
import { ZoneFade } from "@/components/motion";
import { siteUrl } from "@/lib/changed";
import "./globals.css";

const font = Host_Grotesk({ subsets: ["latin"], variable: "--font", display: "swap" });
const mono = Geist_Mono({ subsets: ["latin"], variable: "--mono", display: "swap" });
export const metadata: Metadata = {
  metadataBase: new URL(siteUrl()),
  title: { default: "Royale, unstitched cloth and tailoring", template: "%s | Royale" },
  description: "Shop suits, eastern wear and casual clothes at Royale. Delivery all over Pakistan, with cash on delivery or JazzCash.",
};
export const viewport: Viewport = { themeColor: [{ media: "(prefers-color-scheme: light)", color: "#e6e6e3" }, { media: "(prefers-color-scheme: dark)", color: "#070707" }] };

export default async function Root({ children }: { children: React.ReactNode }) {
  const theme = (await cookies()).get("theme")?.value;
  return <html lang="en" className={`${font.variable} ${mono.variable}`} data-theme={theme === "light" || theme === "dark" ? theme : undefined} suppressHydrationWarning><body><ZoneFade>{children}</ZoneFade><LiquidGlass /></body></html>;
}
