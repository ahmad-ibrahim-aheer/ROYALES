import { createCipheriv, createDecipheriv, createHash, createHmac, randomBytes, scrypt, timingSafeEqual } from "node:crypto";

const N = 65536, r = 8, p = 2;
const derive = (password: string, salt: Buffer, n = N, rr = r, pp = p) =>
  new Promise<Buffer>((ok, bad) =>
    scrypt(password.normalize("NFKC"), salt, 32, { N: n, r: rr, p: pp, maxmem: 256 * n * rr }, (e, k) => (e ? bad(e) : ok(k))));

export async function hashPassword(password: string) {
  const salt = randomBytes(16);
  return `scrypt$${N}$${r}$${p}$${salt.toString("base64")}$${(await derive(password, salt)).toString("base64")}`;
}
/** With no stored hash it still does the same work, so timing does not reveal which emails exist. */
export async function verifyPassword(password: string, stored: string | undefined) {
  const [kind, n, rr, pp, salt, hash] = (stored ?? "").split("$");
  if (kind !== "scrypt") {
    await derive(password, randomBytes(16));
    return false;
  }
  const want = Buffer.from(hash, "base64");
  return timingSafeEqual(await derive(password, Buffer.from(salt, "base64"), +n, +rr, +pp), want);
}
export const token = (bytes = 32) => randomBytes(bytes).toString("base64url");
export const sha256 = (s: string) => createHash("sha256").update(s).digest("hex");

function key() {
  const secret = process.env.AUTH_SECRET;
  if (!secret || secret.length < 32) throw new Error("AUTH_SECRET must be set to at least 32 random characters.");
  return createHash("sha256").update(secret).digest();
}
export function encrypt(text: string) {
  const iv = randomBytes(12);
  const c = createCipheriv("aes-256-gcm", key(), iv);
  const body = Buffer.concat([c.update(text, "utf8"), c.final()]);
  return Buffer.concat([iv, c.getAuthTag(), body]).toString("base64");
}
export function decrypt(text: string) {
  const raw = Buffer.from(text, "base64");
  const d = createDecipheriv("aes-256-gcm", key(), raw.subarray(0, 12));
  d.setAuthTag(raw.subarray(12, 28));
  return Buffer.concat([d.update(raw.subarray(28)), d.final()]).toString("utf8");
}

/* Time-based codes for authenticator apps (RFC 6238). */
const alphabet = "ABCDEFGHIJKLMNOPQRSTUVWXYZ234567";
export function newTotpSecret() {
  return [...randomBytes(32)].map((b) => alphabet[b & 31]).join("");
}
export function totpCode(secret: string, step: number) {
  let bits = "";
  for (const ch of secret) bits += alphabet.indexOf(ch).toString(2).padStart(5, "0");
  const bytes = Buffer.from((bits.match(/.{8}/g) ?? []).map((b) => parseInt(b, 2)));
  const msg = Buffer.alloc(8);
  msg.writeBigUInt64BE(BigInt(step));
  const h = createHmac("sha1", bytes).update(msg).digest();
  const o = h[19] & 15;
  return String((h.readUInt32BE(o) & 0x7fffffff) % 1_000_000).padStart(6, "0");
}
/** Returns the time step that matched, or null. A step can only be used once. */
export function checkTotp(secret: string, code: string, lastStep: number, now = Date.now()) {
  const current = Math.floor(now / 30_000);
  for (const step of [current, current - 1, current + 1])
    if (step > lastStep && code.length === 6 && timingSafeEqual(Buffer.from(totpCode(secret, step)), Buffer.from(code.replace(/\D/g, "0")))) return step;
  return null;
}
