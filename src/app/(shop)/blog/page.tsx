import { desc, eq } from "drizzle-orm";
import { PostCard } from "@/components/post";
import { Empty } from "@/components/ui";
import { getDb, posts } from "@/db";
export const metadata = { title: "Blog on men's cloth and tailoring", description: "Advice from Royale on choosing cloth, sizes and stitching for men's clothes.", alternates: { canonical: "/blog" } };
export default async function Blog() {
  const rows = await (await getDb()).select().from(posts).where(eq(posts.published, true)).orderBy(desc(posts.publishedAt)).limit(60);
  return <div className="wrap page stack-lg"><h1>Blog</h1>{rows.length ? <ul className="duo">{rows.map((p) => <PostCard key={p.id} p={p} />)}</ul> : <Empty text="No posts yet." href="/shop" action="Go to the shop" />}</div>;
}
