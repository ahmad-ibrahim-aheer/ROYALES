import Link from "next/link";
import { notFound } from "next/navigation";
import { and, eq } from "drizzle-orm";
import { cache } from "react";
import { Window } from "@/components/art";
import { Post } from "@/components/markdown";
import { getDb, posts, users } from "@/db";
import { Facts } from "@/components/facts";
import { siteUrl } from "@/lib/changed";
import { day } from "@/lib/format";
const get = cache(async (slug: string) => (await (await getDb()).select({ post: posts, author: users.name }).from(posts).innerJoin(users, eq(users.id, posts.authorId)).where(and(eq(posts.slug, slug), eq(posts.published, true))))[0]);
type Props = { params: Promise<{ slug: string }> };
export async function generateMetadata({ params }: Props) { const r = await get((await params).slug); return r ? { title: r.post.title, description: r.post.excerpt, alternates: { canonical: `/blog/${r.post.slug}` } } : {}; }
export default async function PostPage({ params }: Props) {
  const r = await get((await params).slug);
  if (!r) notFound();
  return <article className="wrap page stack-lg" style={{ maxWidth: 720 }}>
    <Facts data={{ "@context": "https://schema.org", "@type": "BlogPosting", headline: r.post.title, description: r.post.excerpt, url: `${siteUrl()}/blog/${r.post.slug}`, datePublished: r.post.publishedAt?.toISOString(), author: { "@type": "Person", name: r.author }, publisher: { "@type": "Organization", name: "Royale" }, ...(r.post.imageId && { image: `${siteUrl()}/img/${r.post.imageId}` }) }} />
    <div className="stack"><Link className="small" href="/blog">All posts</Link><h1>{r.post.title}</h1><p className="muted">By {r.author}{r.post.publishedAt && `, ${day(r.post.publishedAt)}`}</p></div>
    {(r.post.imageId || r.post.art) && <div style={{ maxWidth: 320 }}><Window art={r.post.art} imageId={r.post.imageId} name={r.post.title} /></div>}
    <Post body={r.post.body} />
  </article>;
}
