import type { Metadata, Viewport } from "next";
import { Abril_Fatface, Host_Grotesk } from "next/font/google";
import { cookies } from "next/headers";
import { LiquidGlass } from "@/components/glass";
import { ZoneFade } from "@/components/motion";
import { siteUrl } from "@/lib/changed";
import "./globals.css";

const font = Host_Grotesk({ subsets: ["latin"], variable: "--font", display: "swap" });
/** Headings of the shop, in the style of the Poster font on Instagram. */
const poster = Abril_Fatface({ subsets: ["latin"], weight: "400", variable: "--poster", display: "swap" });
export const metadata: Metadata = {
  metadataBase: new URL(siteUrl()),
  title: { default: "Royale | Unstitched suits and shalwar qameez for men", template: "%s | Royale" },
  description: "Royale, also called The Royale: unstitched suits and clothes for a men's shalwar qameez, with tailoring. Cash on delivery in Sargodha and all over Pakistan.",
  verification: { google: "eEL8VaAuqxqRalVxhq7XC6l_lEW4JTLFH_VPmq8Sjr0" },
};
export const viewport: Viewport = { themeColor: [{ media: "(prefers-color-scheme: light)", color: "#e6e6e3" }, { media: "(prefers-color-scheme: dark)", color: "#070707" }] };

export default async function Root({ children }: { children: React.ReactNode }) {
  const theme = (await cookies()).get("theme")?.value;
  return <html lang="en" className={`${font.variable} ${poster.variable}`} data-theme={theme === "light" || theme === "dark" ? theme : undefined} suppressHydrationWarning><body><ZoneFade>{children}</ZoneFade><LiquidGlass /></body></html>;
}
