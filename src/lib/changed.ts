import "server-only";
import { revalidatePath } from "next/cache";
import { audit, type User } from "./auth";
import { bumpVersion } from "./settings";

/** Call after every panel change: writes the activity log and refreshes all open pages. */
export async function changed(actor: User, action: string) {
  await audit(actor, action);
  await bumpVersion();
  revalidatePath("/", "layout");
}
export const siteUrl = () =>
  process.env.SITE_URL?.replace(/\/$/, "") ||
  (process.env.VERCEL_PROJECT_PRODUCTION_URL ? `https://${process.env.VERCEL_PROJECT_PRODUCTION_URL}` : "http://localhost:3000");
