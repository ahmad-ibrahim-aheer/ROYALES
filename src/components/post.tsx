import Link from "next/link";
import type { posts } from "@/db";
import { day } from "@/lib/format";
import { Window } from "./art";
export const PostCard = ({ p }: { p: typeof posts.$inferSelect }) => (
  <li className="card" style={{ gridTemplateColumns: "110px 1fr", gap: "1.1rem", alignItems: "center" }}>
    <Window art={p.art} imageId={p.imageId} name="" />
    <div className="stack" style={{ gap: ".35rem" }}><h3><Link href={`/blog/${p.slug}`}>{p.title}</Link></h3><p className="muted">{p.excerpt}</p>{p.publishedAt && <p className="small muted">{day(p.publishedAt)}</p>}</div>
  </li>
);
