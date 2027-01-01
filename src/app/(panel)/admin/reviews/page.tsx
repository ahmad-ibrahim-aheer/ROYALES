import Link from "next/link";
import { asc, desc, eq } from "drizzle-orm";
import { approveReview, deleteReview } from "@/app/actions/reviews";
import { ActionForm } from "@/components/client";
import { Stars, Words } from "@/components/reviews";
import { Empty } from "@/components/ui";
import { getDb, products, reviews } from "@/db";
import { pageUser } from "@/lib/auth";
import { dayTime } from "@/lib/format";
export default async function Reviews() {
  await pageUser("staff");
  const rows = await (await getDb()).select({ r: reviews, item: products.name, slug: products.slug }).from(reviews).innerJoin(products, eq(products.id, reviews.productId)).orderBy(asc(reviews.approved), desc(reviews.id)).limit(300);
  return <div className="stack-lg"><div className="stack" style={{ gap: ".4rem" }}><h1>Reviews</h1><p className="muted">A review shows on the home page and under its item after you approve it. Approve honest reviews with few stars too, so that customers can trust them.</p></div>
    {rows.length ? <ul className="stack">{rows.map(({ r, item, slug }) => <li key={r.id} className="box stack" style={{ gap: ".6rem" }}>
      <div className="row between"><div className="row"><Stars n={r.rating} /><span className={`status ${r.approved ? "good" : "wait"}`}>{r.approved ? "Shown" : "Waiting"}</span></div><span className="small muted">{dayTime(r.createdAt)}</span></div>
      <p><strong>{r.name}</strong> about <Link href={`/p/${slug}`}>{item}</Link></p><Words text={r.text} language={r.language} />
      <div className="row"><ActionForm action={approveReview} submit={r.approved ? "Hide" : "Approve"} kind={`btn sm ${r.approved ? "line" : ""}`} className=""><input type="hidden" name="id" value={r.id} /><input type="hidden" name="show" value={r.approved ? "0" : "1"} /><input type="hidden" name="written" value={r.createdAt.toISOString()} /></ActionForm>
        <ActionForm action={deleteReview} submit="Delete" kind="link bad" className="" confirm={`Delete the review by ${r.name}? This cannot be undone.`}><input type="hidden" name="id" value={r.id} /></ActionForm></div></li>)}</ul> : <Empty text="No reviews yet. Customers can write one after their order is delivered." />}</div>;
}
