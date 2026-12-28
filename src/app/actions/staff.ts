"use server";
import { redirect } from "next/navigation";
import { and, eq } from "drizzle-orm";
import { z } from "zod";
import { getDb, posts } from "@/db";
import { actionUser, type User } from "@/lib/auth";
import { changed } from "@/lib/changed";
import { token } from "@/lib/crypto";
import { UserError } from "@/lib/errors";
import { f, parse, safe } from "@/lib/form";
import { slugify } from "@/lib/format";
import { saveImage } from "@/lib/images";

/** Staff can only touch their own posts. Admins can touch all. */
const mine = (me: User, id: number) => and(eq(posts.id, id), me.role === "admin" ? undefined : eq(posts.authorId, me.id));

export const savePost = safe(async (fd) => {
  const me = await actionUser("staff");
  const id = fd.get("id") ? f.id.parse(fd.get("id")) : undefined;
  const v = parse(z.object({ title: f.text("Title", 140), excerpt: f.optional("Short summary", 240), body: f.text("Post", 30_000), publish: z.enum(["0", "1"]) }), fd);
  const db = await getDb();
  const [old] = id ? await db.select().from(posts).where(mine(me, id)) : [];
  if (id && !old) throw new UserError("Post not found, or it belongs to someone else.");
  const imageId = await saveImage(fd.get("image"));
  const published = v.publish === "1";
  const values = {
    title: v.title, excerpt: v.excerpt, body: v.body, published, updatedAt: new Date(),
    publishedAt: published ? (old?.publishedAt ?? new Date()) : (old?.publishedAt ?? null), ...(imageId ? { imageId, art: null } : {}),
  };
  let postId = id;
  if (old) await db.update(posts).set(values).where(eq(posts.id, old.id));
  else {
    const base = slugify(v.title);
    const [taken] = await db.select({ id: posts.id }).from(posts).where(eq(posts.slug, base));
    const [row] = await db.insert(posts).values({ ...values, authorId: me.id, slug: taken ? `${base}-${token(3).toLowerCase().replace(/[^a-z0-9]/g, "x")}` : base }).returning();
    postId = row.id;
  }
  await changed(me, `${published ? "Published" : "Saved draft of"} post ${v.title}`);
  if (!id) redirect(`/staff/posts/${postId}?saved=1`);
  return { ok: published ? "Published on the blog." : "Draft saved. Readers cannot see it." };
});
export const deletePost = safe(async (fd) => {
  const me = await actionUser("staff");
  const [row] = await (await getDb()).delete(posts).where(mine(me, f.id.parse(fd.get("id")))).returning();
  if (!row) throw new UserError("Post not found, or it belongs to someone else.");
  await changed(me, `Deleted post ${row.title}`);
  redirect("/staff");
});
