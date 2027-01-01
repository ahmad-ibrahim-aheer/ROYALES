import { expect, test, vi } from "vitest";
import { canPay, inAdvance, payText, payWays } from "../src/lib/pay";
import { shopNotes } from "../src/lib/notes";
import { policy } from "../src/lib/policies";
import { defaults } from "../src/lib/settings";
test("only the ways to pay that are on and set up are offered, and the texts follow", () => {
  vi.stubEnv("JAZZCASH_MERCHANT_ID", "");
  expect(payWays(defaults)).toEqual(["cod", "jazzcash_transfer"]); expect(payText(defaults)).toBe("cash on delivery or JazzCash");
  const all = { ...defaults, jazzcashNumber: "03001234567", bankAccount: "PK1" }; expect(payText(all)).toBe("cash on delivery, JazzCash or bank transfer"); expect(inAdvance(all)).toBe("JazzCash or bank transfer");
  const noCash = { ...all, payCod: "" }; expect(payWays(noCash)).toEqual(["jazzcash_transfer", "bank_transfer"]); expect(canPay(noCash)).toBe(true);
  expect(JSON.stringify([shopNotes(noCash), policy("shipping", noCash), policy("terms", noCash)]).toLowerCase()).not.toContain("cash on delivery"); expect(shopNotes(noCash).length).toBeGreaterThanOrEqual(5);
  expect(canPay({ ...defaults, payCod: "" })).toBe(false); expect(canPay({ ...defaults, payJazzcash: "" })).toBe(true); expect(inAdvance({ ...defaults, payJazzcash: "" })).toBe("");
});
