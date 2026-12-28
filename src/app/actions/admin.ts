"use server";
import { redirect } from "next/navigation";
import { and, eq, ne } from "drizzle-orm";
import { z } from "zod";
import { categories, getDb, images, orders, passwordResets, products, sales, sessions, users } from "@/db";
import { actionUser } from "@/lib/auth";
import { changed, siteUrl } from "@/lib/changed";
import { moveOrder } from "@/lib/checkout";
import { hashPassword, sha256, token } from "@/lib/crypto";
import { UserError } from "@/lib/errors";
import { f, parse, safe } from "@/lib/form";
import { colourList, rs, sizeList, slugify, statusLabel } from "@/lib/format";
import { saveImage } from "@/lib/images";
import { saveSettings } from "@/lib/settings";

const list = (label: string, total: number, each: number) => f.optional(label, total).transform((s) => sizeList(s).join(",")).refine((s) => sizeList(s).every((x) => x.length <= each), `Each of the ${label.toLowerCase()} can have at most ${each} characters.`);
const idOf = (fd: FormData) => (fd.get("id") ? f.id.parse(fd.get("id")) : undefined);

export const saveProduct = safe(async (fd) => {
  const me = await actionUser("admin");
  const id = idOf(fd);
  const v = parse(z.object({
    name: f.text("Name", 100), description: f.optional("Description", 3000), price: f.int("Price", 1, 10_000_000),
    stock: f.int("Stock", 0, 1_000_000), sizes: list("Sizes", 200, 20), materials: list("Materials", 400, 40), stitch: f.check,
    colours: list("Colours", 1000, 38).refine((s) => sizeList(s).every((x) => /^[^#]*[^#\s] #[0-9a-f]{6}$/i.test(x)), "Give every colour a name.").refine((s) => new Set(colourList(s).map((c) => c.name)).size === colourList(s).length, "Two colours have the same name."), categoryId: z.coerce.number("Choose a category.").int().positive("Choose a category."), featured: f.check, hidden: f.check,
  }).refine((x) => !x.stitch || x.sizes, "Add the sizes that a tailor can stitch."), fd);
  const imageId = id ? await saveImage(fd.get("image")) : undefined;
  const values = { ...v, ...(imageId ? { imageId, art: null } : {}) };
  const db = await getDb();
  if (id) await db.update(products).set(values).where(eq(products.id, id));
  else {
    const files = fd.getAll("images").filter((x) => x instanceof File && x.size > 0), ids: string[] = [];
    if (files.length > 8) throw new UserError("An item can have 8 photos.");
    for (const x of files) ids.push((await saveImage(x))!);
    const base = slugify(v.name);
    const [taken] = await db.select({ id: products.id }).from(products).where(eq(products.slug, base));
    await db.insert(products).values({ ...values, imageId: ids[0], photos: ids.slice(1), silkId: ids[Number(fd.get("silk"))], slug: taken ? `${base}-${token(3).toLowerCase().replace(/[^a-z0-9]/g, "x")}` : base });
  }
  await changed(me, `${id ? "Edited" : "Added"} product ${v.name} (${rs(v.price)}, ${v.stock} in stock)`);
  if (!id) redirect("/admin/products?saved=1");
  return { ok: "Saved. The shop is updated." };
});
const photosOf = (p: { imageId: string | null; photos: string[] }) => [p.imageId, ...p.photos].filter((x) => x !== null);
export const addPhoto = safe(async (fd) => {
  const me = await actionUser("admin"), id = f.id.parse(fd.get("id")), db = await getDb();
  const [p] = await db.select().from(products).where(eq(products.id, id));
  if (!p) throw new UserError("Product not found.");
  if (photosOf(p).length >= 8) throw new UserError("An item can have 8 photos. Remove one first.");
  const photo = await saveImage(fd.get("photo"));
  if (!photo) throw new UserError("Choose a photo first.");
  await db.update(products).set(p.imageId ? { photos: [...p.photos, photo] } : { imageId: photo, art: null }).where(eq(products.id, id));
  await changed(me, `Added a photo to ${p.name}`);
  return { ok: "Photo added." };
});
/** Chooses the photo that moves as silk on the page of the item. */
export const setSilk = safe(async (fd) => {
  const me = await actionUser("admin"), id = f.id.parse(fd.get("id")), photo = f.uuid.parse(fd.get("photo")), db = await getDb();
  const [p] = await db.select().from(products).where(eq(products.id, id));
  if (!p || !photosOf(p).includes(photo)) throw new UserError("This photo is already removed.");
  await db.update(products).set({ silkId: photo }).where(eq(products.id, id));
  await changed(me, `Chose the silk picture of ${p.name}`);
});
export const removePhoto = safe(async (fd) => {
  const me = await actionUser("admin"), id = f.id.parse(fd.get("id")), photo = f.uuid.parse(fd.get("photo")), db = await getDb();
  const [p] = await db.select().from(products).where(eq(products.id, id));
  if (!p || !photosOf(p).includes(photo)) throw new UserError("This photo is already removed.");
  const [imageId = null, ...photos] = photosOf(p).filter((x) => x !== photo);
  await db.update(products).set({ imageId, photos }).where(eq(products.id, id));
  await db.delete(images).where(eq(images.id, photo));
  await changed(me, `Removed a photo from ${p.name}`);
});
export const deleteProduct = safe(async (fd) => {
  const me = await actionUser("admin");
  const [row] = await (await getDb()).delete(products).where(eq(products.id, f.id.parse(fd.get("id")))).returning();
  if (row) await changed(me, `Deleted product ${row.name}`);
  redirect("/admin/products");
});

export const saveCategory = safe(async (fd) => {
  const me = await actionUser("admin");
  const id = idOf(fd);
  const v = parse(z.object({ name: f.text("Name", 60), description: f.optional("Description", 300), position: z.coerce.number().int().min(0).max(999).default(0), cloth: f.check, hidden: f.check }), fd);
  const db = await getDb();
  const slug = slugify(v.name);
  const [taken] = await db.select({ id: categories.id }).from(categories).where(and(eq(categories.slug, slug), id ? ne(categories.id, id) : undefined));
  if (taken) throw new UserError("A category with this name already exists.");
  if (id) await db.update(categories).set(v).where(eq(categories.id, id));
  else await db.insert(categories).values({ ...v, slug });
  await changed(me, `${id ? "Edited" : "Added"} category ${v.name}`);
  return { ok: id ? "Saved." : "Category added." };
});
export const deleteCategory = safe(async (fd) => {
  const me = await actionUser("admin");
  const id = f.id.parse(fd.get("id"));
  const db = await getDb();
  if (await db.$count(products, eq(products.categoryId, id))) throw new UserError("Move or delete the products in this category first.");
  const [row] = await db.delete(categories).where(eq(categories.id, id)).returning();
  if (row) await changed(me, `Deleted category ${row.name}`);
  return { ok: "Category deleted." };
});

const dateOnly = (label: string) => z.string().regex(/^\d{4}-\d{2}-\d{2}$/, `${label} is missing.`);
export const saveSale = safe(async (fd) => {
  const me = await actionUser("admin");
  const v = parse(z.object({ name: f.text("Name", 80), percent: f.int("Discount", 1, 90), target: z.string().regex(/^(all|c:\d+|p:\d+)$/, "Choose what is on sale."), from: dateOnly("Start date"), to: dateOnly("End date") }), fd);
  const startsAt = new Date(`${v.from}T00:00:00+05:00`);
  const endsAt = new Date(new Date(`${v.to}T00:00:00+05:00`).getTime() + 24 * 3600_000); // the last day is included
  if (endsAt <= startsAt) throw new UserError("The end date is before the start date.");
  const [kind, target] = v.target.split(":");
  await (await getDb()).insert(sales).values({
    name: v.name, percent: v.percent, startsAt, endsAt, scope: kind === "c" ? "category" : kind === "p" ? "product" : "all",
    categoryId: kind === "c" ? +target : null, productId: kind === "p" ? +target : null,
  });
  await changed(me, `Added sale ${v.name} (${v.percent}% off)`);
  return { ok: "Sale added. Shop prices are updated." };
});
export const toggleSale = safe(async (fd) => {
  const me = await actionUser("admin");
  const active = fd.get("active") === "1";
  const [row] = await (await getDb()).update(sales).set({ active }).where(eq(sales.id, f.id.parse(fd.get("id")))).returning();
  if (row) await changed(me, `${active ? "Turned on" : "Turned off"} sale ${row.name}`);
});
export const deleteSale = safe(async (fd) => {
  const me = await actionUser("admin");
  const [row] = await (await getDb()).delete(sales).where(eq(sales.id, f.id.parse(fd.get("id")))).returning();
  if (row) await changed(me, `Deleted sale ${row.name}`);
});

export const setOrderStatus = safe(async (fd) => {
  const me = await actionUser("admin");
  const v = parse(z.object({ id: f.id, to: z.enum(["confirmed", "shipped", "delivered", "cancelled"]) }), fd);
  const order = await moveOrder(await getDb(), v.id, v.to);
  await changed(me, `Order ${order.publicId}: ${statusLabel[order.status]} to ${statusLabel[v.to]}`);
  return { ok: `Order is now ${statusLabel[v.to].toLowerCase()}.` };
});
export const checkTransfer = safe(async (fd) => {
  const me = await actionUser("admin");
  const v = parse(z.object({ id: f.id, result: z.enum(["paid", "rejected"]) }), fd);
  const [order] = await (await getDb()).update(orders).set({ paymentStatus: v.result })
    .where(and(eq(orders.id, v.id), eq(orders.paymentMethod, "jazzcash_transfer"), eq(orders.paymentStatus, "submitted"))).returning();
  if (!order) throw new UserError("There is no payment to check on this order.");
  await changed(me, `Order ${order.publicId}: transfer ${order.transferId} marked ${statusLabel[v.result].toLowerCase()}`);
  return { ok: v.result === "paid" ? "Payment confirmed." : "Marked as not found. The customer can send the ID again." };
});

export const addStaff = safe(async (fd) => {
  const me = await actionUser("admin");
  const v = parse(z.object({ name: f.text("Name", 80), email: f.email, role: z.enum(["staff", "admin"]), password: f.password }), fd);
  const { password, ...rest } = v;
  const [row] = await (await getDb()).insert(users).values({ ...rest, passwordHash: await hashPassword(password) }).onConflictDoNothing().returning();
  if (!row) throw new UserError("This email already has an account.");
  await changed(me, `Added ${v.role} account for ${v.name}`);
  return { ok: `${v.name} can now log in at /staff/login.` };
});
export const setDisabled = safe(async (fd) => {
  const me = await actionUser("admin");
  const v = parse(z.object({ id: f.uuid, disabled: z.enum(["0", "1"]) }), fd);
  if (v.id === me.id) throw new UserError("You cannot block your own account.");
  const db = await getDb();
  const [row] = await db.update(users).set({ disabled: v.disabled === "1" }).where(eq(users.id, v.id)).returning();
  if (!row) throw new UserError("Account not found.");
  await db.delete(sessions).where(eq(sessions.userId, v.id));
  await changed(me, `${row.disabled ? "Blocked" : "Unblocked"} ${row.role} ${row.name}`);
  return { ok: row.disabled ? "Account blocked and logged out." : "Account unblocked." };
});
export const makeResetLink = safe(async (fd) => {
  const me = await actionUser("admin");
  const id = f.uuid.parse(fd.get("id"));
  const db = await getDb();
  const [user] = await db.select().from(users).where(eq(users.id, id));
  if (!user) throw new UserError("Account not found.");
  const value = token();
  await db.delete(passwordResets).where(eq(passwordResets.userId, id));
  await db.insert(passwordResets).values({ id: sha256(value), userId: id, expiresAt: new Date(Date.now() + 3600_000) });
  await changed(me, `Made a password reset link for ${user.name}`);
  return { ok: "Send this link to the person privately. It works once, for 1 hour.", link: `${siteUrl()}/reset/${value}` };
});

const money = (label: string) => f.int(label, 0, 1_000_000).transform(String);
export const saveShopSettings = safe(async (fd) => {
  const me = await actionUser("admin");
  const phone = z.union([z.literal(""), f.phone], "Enter a mobile number like 0300 1234567.");
  const v = parse(z.object({
    announcement: f.optional("Announcement", 140), shipping: money("Delivery fee"), freeShippingOver: money("Free delivery amount"), stitching: money("Tailoring price"), tailors: list("Tailors", 600, 60),
    instagram: f.optional("Instagram", 60).transform((s) => s.replace(/^https?:\/\/(www\.)?instagram\.com\//, "").replace(/^@/, "").replace(/[/?].*$/, "")).pipe(z.string().regex(/^[\w.]*$/, "Enter only the Instagram name, like the_royales.4.")), whatsapp: phone, contactPhone: phone, contactEmail: z.union([z.literal(""), f.email], "Enter a valid email address."),
    jazzcashNumber: phone, jazzcashTitle: f.optional("Account name", 80),
  }), fd);
  await saveSettings(v);
  await changed(me, `Changed shop settings${v.jazzcashNumber ? ` (JazzCash number ends in ${v.jazzcashNumber.slice(-4)})` : ""}`);
  return { ok: "Saved. The shop is updated." };
});
