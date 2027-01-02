export const rs = (n: number) => `Rs ${Math.round(n).toLocaleString("en-US")}`;
export const num = (n: number) => n.toLocaleString("en-US");
const zone = "Asia/Karachi";
export const day = (d: Date) => new Intl.DateTimeFormat("en-GB", { day: "numeric", month: "short", year: "numeric", timeZone: zone }).format(d);
export const dayTime = (d: Date) => new Intl.DateTimeFormat("en-GB", { day: "numeric", month: "short", hour: "numeric", minute: "2-digit", hour12: true, timeZone: zone }).format(d);
/** "5 min ago", "3 hours ago" or a date. */
export const ago = (d: Date) => { const m = Math.max(0, Math.round((Date.now() - d.getTime()) / 60000)); return m < 1 ? "Just now" : m < 60 ? `${m} min ago` : m < 1440 ? plural(Math.round(m / 60), "hour") + " ago" : m < 10080 ? plural(Math.round(m / 1440), "day") + " ago" : day(d); };
/** YYYY-MM-DD in Pakistan time, for date inputs. */
export const isoDay = (d: Date) => new Intl.DateTimeFormat("en-CA", { timeZone: zone }).format(d);
export const slugify = (s: string) =>
  s.normalize("NFKD").toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-+|-+$/g, "").slice(0, 70) || "item";
/** "Navy #22304f,Gold #c8952e" to names and dyes. */
export const colourList = (s: string) => sizeList(s).map((x) => ({ name: x.slice(0, -8), hex: x.slice(-7) }));
/** "S, M, L" to a clean list: no blanks, no repeats. */
export const sizeList = (s: string) => [...new Set(s.split(",").map((x) => x.trim()).filter(Boolean))];
export const plural = (n: number, one: string, many = `${one}s`) => `${num(n)} ${n === 1 ? one : many}`;
export const statusLabel: Record<string, string> = {
  pending: "Pending", confirmed: "Confirmed", shipped: "Shipped", delivered: "Delivered", cancelled: "Cancelled",
  unpaid: "Not paid", submitted: "Checking payment", paid: "Paid", rejected: "Payment not found",
  cod: "Cash on delivery", jazzcash_transfer: "JazzCash transfer", jazzcash_gateway: "JazzCash online", bank_transfer: "Bank transfer",
};
export const isTransfer = (method: string) => method === "jazzcash_transfer" || method === "bank_transfer";
/** An order number as people type it, such as "ry 7k3m9qxt" or only "7K3M9QXT", in the way it is saved. */
export const orderNo = (s: string) => `RY-${s.toUpperCase().replace(/[^A-Z0-9]/g, "").slice(-8)}`;
/** Opens a WhatsApp chat with a Pakistani mobile number such as 03001234567. */
export const whatsapp = (phone: string, text?: string) => `https://wa.me/92${phone.slice(1)}${text ? `?text=${encodeURIComponent(text)}` : ""}`;
/** An item that is not in stock can still be ordered when the shop takes pre-orders for it. */
export const stockState = (p: { stock: number; preorder: boolean }) => (p.stock > 0 ? "In stock" : p.preorder ? "Pre-order" : "Sold out");
export const cities = [
  "Karachi", "Lahore", "Islamabad", "Rawalpindi", "Faisalabad", "Multan", "Peshawar", "Quetta", "Hyderabad", "Sialkot",
  "Gujranwala", "Bahawalpur", "Sargodha", "Sukkur", "Abbottabad", "Mardan", "Rahim Yar Khan", "Gujrat", "Jhelum",
  "Sahiwal", "Okara", "Mirpur", "Muzaffarabad", "Gilgit", "Larkana", "Dera Ghazi Khan", "Other",
] as const;
