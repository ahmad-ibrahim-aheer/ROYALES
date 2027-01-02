import { tailorsOf } from "./choice";
import { payText } from "./pay";
import type { Review } from "./reviews";
import type { Settings } from "./settings";
/** What the shop promises. It fills the wall on the home page until there are enough reviews. Never written as a review: no stars, and signed by the shop. */
export const shopNotes = (s: Settings): Review[] => [
  s.payCod ? ["Cash on delivery", "Pay when your suit arrives, in Sargodha and all over Pakistan.", "/sargodha-store"] : ["Pay in advance", `Pay with ${payText(s)}. We check every payment ourselves.`, "/policies/terms"],
  ["Fast delivery", `In Sargodha ${s.localDeliveryTime}. In the rest of Pakistan ${s.deliveryTime}.`, "/policies/shipping"],
  ["Colour guarantee", "If the cloth is not the colour you ordered, we exchange it or give your money back.", "/policies/returns"],
  ...(tailorsOf(s).length ? [["Stitched for you", "Choose your size and a tailor, and we send the suit ready to wear.", "/unstitched-suits"]] : []),
  ["We confirm first", "We contact you before we send your order, so nothing goes wrong.", "/policies/shipping"],
  ["Order tracking", "See where your order is with its number. You do not need to log in.", "/track"],
].map(([name, text, href], i) => ({ id: -1 - i, name, text, href, rating: 0, language: "en", product: "From Royale", slug: "" }));
