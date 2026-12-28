"use client";
import { usePathname } from "next/navigation";
import { ViewTransition } from "react";
const zone = (p: string) => (/^\/(login|signup|reset|staff\/login)/.test(p) ? "gate" : /^\/(admin|staff)/.test(p) ? "panel" : "shop");
/** Soft change between the shop, the login pages and the panels: used when someone logs in or out. */
export const ZoneFade = ({ children }: { children: React.ReactNode }) => <ViewTransition key={zone(usePathname())} enter="zone-in" exit="zone-out" default="none">{children}</ViewTransition>;
/** Soft change between two pages of the same part. */
export const PageFade = ({ children }: { children: React.ReactNode }) => <ViewTransition key={usePathname()} enter="page-in" exit="page-out" default="none">{children}</ViewTransition>;
