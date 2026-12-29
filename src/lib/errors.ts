/** An error whose message is safe and useful to show to the person using the site. */
export class UserError extends Error {}
/** Something worth counting in Google Analytics and Meta Pixel. */
export type Hit = { event: "view_item" | "add_to_cart" | "begin_checkout" | "purchase"; value: number; items: { id: number; name: string; qty: number }[]; order?: string };
export type State = { error?: string; ok?: string; link?: string; needCode?: boolean; hit?: Hit } | null;
