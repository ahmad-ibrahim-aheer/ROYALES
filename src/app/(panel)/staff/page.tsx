import Link from "next/link";
import { desc, eq } from "drizzle-orm";
import { Empty } from "@/components/ui";
import { getDb, posts, users } from "@/db";
import { pageUser } from "@/lib/auth";
import { dayTime } from "@/lib/format";
export default async function Posts() {
  await pageUser("staff");
  const rows = await (await getDb()).select({ p: posts, author: users.name }).from(posts).innerJoin(users, eq(users.id, posts.authorId)).orderBy(desc(posts.updatedAt)).limit(300);
  return <div className="stack-lg"><div className="row between"><h1>All posts</h1><Link className="btn" href="/staff/posts/new">Write a post</Link></div>
    {rows.length ? <div className="scroll"><table><thead><tr><th>Title</th><th>Writer</th><th>State</th><th>Last change</th></tr></thead><tbody>{rows.map(({ p, author }) => <tr key={p.id}><td><Link href={`/staff/posts/${p.id}`}>{p.title}</Link></td><td>{author}</td><td><span className={`status ${p.published ? "good" : ""}`}>{p.published ? "Published" : "Draft"}</span></td><td>{dayTime(p.updatedAt)}</td></tr>)}</tbody></table></div> : <Empty text="There are no posts yet." href="/staff/posts/new" action="Write the first post" />}</div>;
}
