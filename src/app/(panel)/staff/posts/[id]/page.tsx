import Link from "next/link";
import { notFound } from "next/navigation";
import { and, eq } from "drizzle-orm";
import { deletePost, savePost } from "@/app/actions/staff";
import { ActionForm } from "@/components/client";
import { Post } from "@/components/markdown";
import { Field } from "@/components/ui";
import { getDb, posts } from "@/db";
import { pageUser } from "@/lib/auth";
export default async function Edit({ params, searchParams }: { params: Promise<{ id: string }>; searchParams: Promise<{ saved?: string }> }) {
  const me = await pageUser("staff"), { id } = await params, n = Number(id);
  const [p] = id !== "new" && Number.isSafeInteger(n) && n < 2 ** 31 ? await (await getDb()).select().from(posts).where(and(eq(posts.id, n), me.role === "admin" ? undefined : eq(posts.authorId, me.id))) : [];
  if (id !== "new" && !p) notFound();
  const { saved } = await searchParams;
  return <div className="stack-lg"><div className="row between"><h1>{p ? "Edit post" : "Write a post"}</h1>{p?.published && <Link href={`/blog/${p.slug}`}>See it on the blog</Link>}</div>
    <div className="duo"><ActionForm action={savePost} first={saved && p ? (p.published ? "Published on the blog." : "Draft saved. Readers cannot see it.") : undefined}>{p && <input type="hidden" name="id" value={p.id} />}
      <Field label="Title" name="title" defaultValue={p?.title} maxLength={140} required /><Field label="Short summary" name="excerpt" defaultValue={p?.excerpt} maxLength={240} />
      <Field label="Post" name="body" as="textarea" defaultValue={p?.body} hint="Use ## for a heading, **bold**, - for a list, and [text](link) for a link." style={{ minHeight: "22rem" }} required />
      <Field label={p?.imageId ? "Change picture" : "Picture (optional)"} name="image" type="file" accept="image/jpeg,image/png,image/webp" hint="JPG, PNG or WebP, up to 3.5 MB." />
      <div className="row"><button className="btn" name="publish" value="1">{p?.published ? "Save and keep published" : "Publish"}</button><button className="btn line" name="publish" value="0">{p?.published ? "Take off the blog" : "Save draft"}</button></div></ActionForm>
      {p && <aside className="stack"><h2>Saved version</h2><div className="box"><Post body={p.body} /></div><ActionForm action={deletePost} submit="Delete post" kind="btn line sm" confirm="Delete this post? This cannot be undone."><input type="hidden" name="id" value={p.id} /></ActionForm></aside>}</div></div>;
}
