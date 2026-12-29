import { TrackForm } from "@/components/track";
export const metadata = { title: "Track your order", description: "See where your Royale order is, with your order number and mobile number.", alternates: { canonical: "/track" } };
export default async function Track({ searchParams }: { searchParams: Promise<{ order?: string }> }) {
  const { order } = await searchParams;
  return <div className="wrap page stack-lg"><div className="stack" style={{ gap: ".4rem" }}><h1>Track your order</h1><p className="muted">The order number is in your email and in your account.</p></div><TrackForm order={typeof order === "string" ? order.slice(0, 20) : undefined} /></div>;
}
