/** An error whose message is safe and useful to show to the person using the site. */
export class UserError extends Error {}
export type State = { error?: string; ok?: string; link?: string; needCode?: boolean } | null;
