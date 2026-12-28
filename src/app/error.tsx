"use client";
export default function Problem({ reset }: { reset: () => void }) {
  return <main className="wrap page stack" style={{ placeItems: "center", textAlign: "center", paddingTop: "5rem" }}><h1>This page did not load</h1><p className="muted">Nothing was lost. Try loading it again.</p><button className="btn" onClick={reset}>Try again</button></main>;
}
