import { notFound } from "next/navigation";
import { PolicyLinks } from "@/components/ui";
import { Post } from "@/components/markdown";
import { policy } from "@/lib/policies";
import { getSettings } from "@/lib/settings";
type Props = { params: Promise<{ slug: string }> };
export async function generateMetadata({ params }: Props) {
  const { slug } = await params, p = policy(slug, await getSettings());
  return p ? { title: p.title, description: p.about, alternates: { canonical: `/policies/${slug}` } } : {};
}
export default async function Policy({ params }: Props) {
  const p = policy((await params).slug, await getSettings());
  if (!p) notFound();
  return <div className="wrap page stack-lg"><h1>{p.title}</h1><Post body={p.body} /><PolicyLinks /></div>;
}
