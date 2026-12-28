import Link from "next/link";
import { cookies } from "next/headers";
import { logOut } from "@/app/actions/auth";
import type { User } from "@/lib/auth";
import { LiveRefresh, LogOutButton, ThemeSwitch, type NavLink } from "./client";
import { Icon } from "./icons";
import { Logo } from "./logo";
import { PageFade } from "./motion";
import { SettingsLink, Side } from "./side";
export async function Panel({ user, settings, children, ...menu }: { user: User; settings: string; title: string; links: NavLink[]; group?: { label: string; links: NavLink[] }; more?: NavLink[]; exact: string; search?: boolean; children: React.ReactNode }) {
  const jar = await cookies();
  return <div className="desk"><a className="skip" href="#main">Skip to content</a><div className="panel">
    <Side {...menu} slim={jar.get("slim")?.value === "1"} logo={<Link href="/" aria-label="Royale shop"><Logo height={16} /></Link>}
      me={<><div className="who"><span className="avatar" aria-hidden="true">{user.name[0]}</span><div><p>{user.name}</p><p className="small muted">{user.email}</p></div></div><ThemeSwitch value={jar.get("theme")?.value ?? "system"} /><SettingsLink href={settings} /><form action={logOut}><LogOutButton><Icon name="out" /></LogOutButton></form></>} />
    <main id="main" className="sheet"><PageFade>{children}</PageFade></main></div><LiveRefresh /></div>;
}
