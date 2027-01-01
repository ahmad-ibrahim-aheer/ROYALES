import type { reviews } from "@/db";
import { saveReview } from "@/app/actions/reviews";
import { ActionForm } from "./client";
import { Field } from "./ui";
export const Stars = ({ n }: { n: number }) => <span className="stars" role="img" aria-label={`${n} out of 5 stars`} style={{ "--n": n } as React.CSSProperties} />;
/** Urdu runs from right to left and needs taller lines. */
export const Words = ({ text, language }: { text: string; language: string }) => <p className="words" lang={language} dir={language === "ur" ? "rtl" : undefined}>{text}</p>;
export const ReviewCard = ({ r, children }: { r: { name: string; rating: number; text: string; language: string }; children?: React.ReactNode }) => <li className="review glass">{r.rating > 0 && <Stars n={r.rating} />}<h3>{r.name}</h3><Words text={r.text} language={r.language} />{children}</li>;
export const ReviewForm = ({ productId, name, old }: { productId: number; name: string; old?: typeof reviews.$inferSelect }) => <ActionForm action={saveReview} submit={old ? "Save changes" : "Send review"}>
  <input type="hidden" name="productId" value={productId} />
  <fieldset className="rate"><legend>Stars</legend>{[1, 2, 3, 4, 5].map((n) => <label key={n}><input type="radio" name="rating" value={n} defaultChecked={old?.rating === n} required aria-label={`${n} ${n === 1 ? "star" : "stars"}`} /></label>)}</fieldset>
  <Field label="Your review" name="text" as="textarea" defaultValue={old?.text} minLength={5} maxLength={500} hint="In English or Urdu, up to 500 characters." dir="auto" required />
  <Field label="Name to show" name="name" defaultValue={old?.name ?? name} minLength={2} maxLength={40} hint="Everyone can see this name." required />
</ActionForm>;
