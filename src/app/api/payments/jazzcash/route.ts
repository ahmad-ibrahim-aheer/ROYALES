import { getDb } from "@/db";
import { finishPayment } from "@/lib/jazzcash";
import { bumpVersion } from "@/lib/settings";
import { siteUrl } from "@/lib/changed";

/** JazzCash sends the customer back here with a signed result. Only a valid signature is trusted. */
export async function POST(req: Request) {
  const fd = await req.formData().catch(() => null);
  if (!fd) return new Response("Bad request", { status: 400 });
  const fields = Object.fromEntries([...fd].filter((e): e is [string, string] => typeof e[1] === "string").slice(0, 80));
  const { orderId, result } = await finishPayment(await getDb(), fields);
  if (result === "invalid") return new Response("This payment answer is not valid.", { status: 400 });
  if (result === "paid") await bumpVersion();
  return Response.redirect(`${siteUrl()}/account/orders/${orderId}?pay=${result}`, 303);
}
