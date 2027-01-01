"use client";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useRef, useState } from "react";
import type { Review } from "@/lib/reviews";
import type { startWall } from "@/scene/wall";
import { ReviewCard } from "./reviews";

const said = (r: Review) => r.rating ? `${r.name}, ${r.rating} out of 5 stars: ${r.text} About ${r.product}.` : `${r.name}: ${r.text}`, to = (r: Review) => r.href ?? `/p/${r.slug}`;
const Cards = ({ reviews }: { reviews: Review[] }) => <ul className="wrap review-row">{reviews.map((r) => <ReviewCard key={r.id} r={r}><Link className="small" href={to(r)}>{r.product}</Link></ReviewCard>)}</ul>;
/** What customers say: a wall of glass under a lens from 5 reviews on, and a row of cards with fewer or when the wall cannot run. */
export function ReviewWall({ reviews }: { reviews: Review[] }) {
  const box = useRef<HTMLDivElement>(null), canvas = useRef<HTMLCanvasElement>(null), wall = useRef<ReturnType<typeof startWall>>(undefined), now = useRef(reviews), router = useRouter();
  const [ready, setReady] = useState(false), [failed, setFailed] = useState(false), [turn, setTurn] = useState(""), small = failed || reviews.length < 5;
  const same = JSON.stringify(reviews);
  useEffect(() => { now.current = JSON.parse(same); if (now.current.length >= 5) wall.current?.renew(now.current); }, [same]);
  useEffect(() => {
    const el = box.current; if (small || !el) return; let gone = false;
    const near = new IntersectionObserver(([x]) => { if (!x.isIntersecting) return; near.disconnect();
      import("@/scene/wall").then(({ startWall }) => { if (!gone && canvas.current) wall.current = startWall(el, canvas.current, [...el.querySelectorAll<HTMLElement>(".wall-label")], { reviews: now.current, onOpen: (r) => router.push(to(r)), onTurn: (r) => setTurn(said(r)), onReady: () => setReady(true), onFail: () => setFailed(true) }); }).catch(() => { if (!gone) setFailed(true); });
    }, { rootMargin: "700px" });
    near.observe(el); return () => { gone = true; near.disconnect(); wall.current?.stop(); wall.current = undefined; };
  }, [small, router]);
  if (small) return <Cards reviews={reviews} />;
  return <>
    <div ref={box} className="wall" data-ready={ready || undefined} role="group" aria-label="Wall of reviews. Use the arrow keys to move to another review and Enter to see its product." tabIndex={0}>
      <canvas key="canvas" ref={canvas} aria-hidden="true" /><div className="wall-hold" aria-hidden="true" />
      <div aria-hidden="true">{Array.from({ length: 16 }, (_, i) => <div className="wall-label" key={i}><div><span className="stars" /><b /></div><div><span className="stars" /><b /><p /><small /></div></div>)}</div>
    </div>
    <p className="wrap muted small wall-hint">{reviews.every((r) => r.rating) ? "Swipe any way on the reviews to explore. Tap the open review to see its product." : "Swipe any way on the cards to explore, and tap the open card to read more. Reviews from our customers show here too."}</p>
    <p className="sr" role="status">{turn}</p>
    <ul className="sr">{reviews.map((r) => <li key={r.id}><span>{r.name}{r.rating > 0 && `, ${r.rating} out of 5 stars`}. </span><span lang={r.language}>{r.text} </span><Link tabIndex={-1} href={to(r)}>{r.product}</Link></li>)}</ul>
  </>;
}
