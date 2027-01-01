import { gatewayConfig } from "./jazzcash";
import type { Settings } from "./settings";
/** The ways to pay that the admin turned on and that are set up. The first one is chosen at the checkout. */
export const payWays = (s: Settings) => ([["cod", s.payCod], ["jazzcash_transfer", s.payJazzcash], ["bank_transfer", s.payBank && s.bankAccount], ["jazzcash_gateway", s.payOnline && gatewayConfig()]] as const).filter(([, on]) => on).map(([way]) => way);
/** False when customers could order but not pay, for example with only JazzCash and no number. */
export const canPay = (s: Settings) => payWays(s).some((w) => w !== "jazzcash_transfer" || s.jazzcashNumber);
/** "JazzCash or bank transfer", for the texts of the shop. Empty when there is only cash on delivery. */
export const inAdvance = (s: Settings) => { const w = payWays(s); return [w.some((x) => x.startsWith("jazz")) && "JazzCash", w.includes("bank_transfer") && "bank transfer"].filter(Boolean).join(" or "); };
export const payText = (s: Settings) => [s.payCod && "cash on delivery", ...inAdvance(s).split(" or ")].filter(Boolean).join(", ").replace(/, ([^,]*)$/, " or $1");
