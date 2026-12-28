import Link from "next/link";
import { Suspense } from "react";
import { GateTabs } from "@/components/gate-tabs";
import { Icon } from "@/components/icons";
import { GateBack } from "@/components/masjid";
import { PageFade } from "@/components/motion";
/** Login pages: a glass card over the Badshahi Masjid. The card stays in place when you switch between them. */
export default function GateLayout({ children }: { children: React.ReactNode }) {
  return <main className="gate"><GateBack /><div className="gate-card lens" data-blur="16"><Link className="icon gate-x" href="/" aria-label="Back to the shop"><Icon name="x" /></Link><Suspense><GateTabs /></Suspense><PageFade>{children}</PageFade></div></main>;
}
