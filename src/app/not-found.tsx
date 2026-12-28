import Link from "next/link";
import { Crown } from "@/components/logo";
export default function NotFound() {
  return <main className="wrap page stack" style={{ placeItems: "center", textAlign: "center", paddingTop: "5rem" }}><Crown size={90} /><h1>This page is not here</h1><p className="muted">The item or page may have been removed.</p><Link className="btn" href="/shop">Go to the shop</Link></main>;
}
