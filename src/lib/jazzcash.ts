import { createHmac, randomInt, timingSafeEqual } from "node:crypto";
import { eq } from "drizzle-orm";
import { orders, payments, type DB } from "@/db";

type Fields = Record<string, string>;

export function gatewayConfig() {
  const { JAZZCASH_MERCHANT_ID: id, JAZZCASH_PASSWORD: password, JAZZCASH_INTEGRITY_SALT: salt, JAZZCASH_MODE: mode } = process.env;
  if (!id || !password || !salt) return null;
  const host = mode === "live" ? "https://payments.jazzcash.com.pk" : "https://sandbox.jazzcash.com.pk";
  return { id, password, salt, live: mode === "live", url: `${host}/CustomerPortal/transactionmanagement/merchantform/` };
}

/** JazzCash signature: the salt and all non-empty pp fields sorted by name, joined with &, HMAC-SHA256. */
export function sign(fields: Fields, salt: string) {
  const values = Object.keys(fields)
    .filter((k) => k.toLowerCase().startsWith("pp") && k !== "pp_SecureHash" && fields[k] !== "")
    .sort((a, b) => (a < b ? -1 : 1)).map((k) => fields[k]);
  return createHmac("sha256", salt).update([salt, ...values].join("&")).digest("hex").toUpperCase();
}
export function signatureOk(fields: Fields, salt: string) {
  const want = Buffer.from(sign(fields, salt));
  const got = Buffer.from((fields.pp_SecureHash ?? "").toUpperCase());
  return want.length === got.length && timingSafeEqual(want, got);
}
/** yyyyMMddHHmmss in Pakistan time (UTC+5, no daylight saving). */
const stamp = (d: Date) => new Date(d.getTime() + 5 * 3600_000).toISOString().replace(/\D/g, "").slice(0, 14);

export async function startPayment(db: DB, order: typeof orders.$inferSelect, returnUrl: string) {
  const c = gatewayConfig();
  if (!c) return null;
  const now = new Date();
  const ref = `T${stamp(now)}${randomInt(1000, 9999)}`;
  await db.insert(payments).values({ ref, orderId: order.id, amount: order.total });
  const fields: Fields = {
    pp_Version: "1.1", pp_TxnType: "", pp_Language: "EN", pp_MerchantID: c.id, pp_SubMerchantID: "", pp_Password: c.password,
    pp_BankID: "", pp_ProductID: "", pp_TxnRefNo: ref, pp_Amount: String(order.total * 100), pp_TxnCurrency: "PKR",
    pp_TxnDateTime: stamp(now), pp_BillReference: order.publicId.replace(/\W/g, ""), pp_Description: "Royale order",
    pp_TxnExpiryDateTime: stamp(new Date(now.getTime() + 24 * 3600_000)), pp_ReturnURL: returnUrl,
    ppmpf_1: "", ppmpf_2: "", ppmpf_3: "", ppmpf_4: "", ppmpf_5: "",
  };
  return { url: c.url, fields: { ...fields, pp_SecureHash: sign(fields, c.salt) } as Fields };
}

/** Checks JazzCash's answer and records it. Safe to call twice with the same answer. */
export async function finishPayment(db: DB, fields: Fields): Promise<{ orderId?: string; result: "paid" | "pending" | "failed" | "invalid" }> {
  const c = gatewayConfig();
  if (!c || !signatureOk(fields, c.salt) || fields.pp_MerchantID !== c.id) return { result: "invalid" };
  return db.transaction(async (tx) => {
    const [payment] = await tx.select().from(payments).where(eq(payments.ref, fields.pp_TxnRefNo ?? "")).for("update");
    if (!payment) return { result: "invalid" as const };
    const [order] = await tx.select().from(orders).where(eq(orders.id, payment.orderId)).for("update");
    const orderId = order.publicId;
    if (payment.status === "paid") return { orderId, result: "paid" as const };
    if (Number(fields.pp_Amount) !== payment.amount * 100) return { orderId, result: "invalid" as const };
    const code = fields.pp_ResponseCode;
    const result = code === "000" ? "paid" as const : code === "124" || code === "157" ? "pending" as const : "failed" as const;
    const { pp_SecureHash: _hash, pp_Password: _password, ...response } = fields;
    await tx.update(payments).set({ status: result, responseCode: code, response }).where(eq(payments.ref, payment.ref));
    if (result === "paid") await tx.update(orders).set({ paymentStatus: "paid" }).where(eq(orders.id, order.id));
    return { orderId, result };
  });
}
