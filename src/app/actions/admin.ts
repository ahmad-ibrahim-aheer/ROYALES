"use server";
import { redirect } from "next/navigation";
import { and, eq, inArray, ne, notExists } from "drizzle-orm";
import { z } from "zod";
import { categories, getDb, images, orders, passwordResets, products, sales, sessions, users } from "@/db";
import { actionUser, type User } from "@/lib/auth";
import { changed, siteUrl } from "@/lib/changed";
import { hashPassword, sha256, token } from "@/lib/crypto";
import { UserError } from "@/lib/errors";
import { savedTailors } from "@/lib/choice";
import { f, parse, safe } from "@/lib/form";
import { colourList, rs, sizeList, slugify } from "@/lib/format";
import { saveImage } from "@/lib/images";
import { canPay } from "@/lib/pay";
import { getSettings, saveSettings } from "@/lib/settings";
import { sendMail } from "@/lib/smtp";

/* Staff look after products, sales and customers. Categories, the team and the settings are only for admins. */
/** The accounts this person may change: staff only those of customers. */
const theirs = (me: User, id: string) => and(eq(users.id, id), me.role === "admin" ? undefined : eq(users.role, "customer"));
const list = (label: string, total: number, each: number) => f.optional(label, total).transform((s) => sizeList(s).join(",")).refine((s) => sizeList(s).every((x) => x.length <= each), `Each of the ${label.toLowerCase()} can have at most ${each} characters.`);
const idOf = (fd: FormData) => (fd.get("id") ? f.id.parse(fd.get("id")) : undefined);

export const saveProduct = safe(async (fd) => {
  const me = await actionUser("staff");
  const id = idOf(fd);
  const v = parse(z.object({
    name: f.text("Name", 100), description: f.optional("Description", 3000), price: f.int("Price", 1, 10_000_000),
    stock: f.int("Stock", 0, 1_000_000), sizes: list("Sizes", 200, 20), materials: list("Materials", 400, 40), stitch: f.check, preorder: f.check,
    colours: list("Colours", 1000, 38).refine((s) => sizeList(s).every((x) => /^[^#]*[^#\s] #[0-9a-f]{6}$/i.test(x)), "Give every colour a name.").refine((s) => new Set(colourList(s).map((c) => c.name)).size === colourList(s).length, "Two colours have the same name."), categoryId: z.coerce.number("Choose a category.").int().positive("Choose a category."), featured: f.check, hidden: f.check,
  }), fd);
  if (v.stitch && !v.sizes && (await getSettings()).tailoring) throw new UserError("Add the sizes that a tailor can stitch.");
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
  const me = await actionUser("staff"), id = f.id.parse(fd.get("id")), db = await getDb();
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
  const me = await actionUser("staff"), id = f.id.parse(fd.get("id")), photo = f.uuid.parse(fd.get("photo")), db = await getDb();
  const [p] = await db.select().from(products).where(eq(products.id, id));
  if (!p || !photosOf(p).includes(photo)) throw new UserError("This photo is already removed.");
  await db.update(products).set({ silkId: photo }).where(eq(products.id, id));
  await changed(me, `Chose the silk picture of ${p.name}`);
});
export const removePhoto = safe(async (fd) => {
  const me = await actionUser("staff"), id = f.id.parse(fd.get("id")), photo = f.uuid.parse(fd.get("photo")), db = await getDb();
  const [p] = await db.select().from(products).where(eq(products.id, id));
  if (!p || !photosOf(p).includes(photo)) throw new UserError("This photo is already removed.");
  const [imageId = null, ...photos] = photosOf(p).filter((x) => x !== photo);
  await db.update(products).set({ imageId, photos }).where(eq(products.id, id));
  await db.delete(images).where(eq(images.id, photo));
  await changed(me, `Removed a photo from ${p.name}`);
});
export const deleteProduct = safe(async (fd) => {
  const me = await actionUser("staff");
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
  const me = await actionUser("staff");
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
  const me = await actionUser("staff");
  const active = fd.get("active") === "1";
  const [row] = await (await getDb()).update(sales).set({ active }).where(eq(sales.id, f.id.parse(fd.get("id")))).returning();
  if (row) await changed(me, `${active ? "Turned on" : "Turned off"} sale ${row.name}`);
});
export const deleteSale = safe(async (fd) => {
  const me = await actionUser("staff");
  const [row] = await (await getDb()).delete(sales).where(eq(sales.id, f.id.parse(fd.get("id")))).returning();
  if (row) await changed(me, `Deleted sale ${row.name}`);
});

export const addCustomer = safe(async (fd) => {
  const me = await actionUser("admin");
  const { password, ...rest } = parse(z.object({ name: f.text("Name", 80), email: f.email, phone: f.phone, city: f.city, password: f.password }), fd);
  const [row] = await (await getDb()).insert(users).values({ ...rest, passwordHash: await hashPassword(password) }).onConflictDoNothing().returning();
  if (!row) throw new UserError("This email already has an account.");
  await changed(me, `Added customer ${row.name}`);
  return { ok: `${row.name} can now log in at /login.` };
});
/** Removes an account for good. Finished orders stay, without the account. Open orders must be finished first. */
export const removeAccount = safe(async (fd) => {
  const me = await actionUser("admin"), id = f.uuid.parse(fd.get("id"));
  if (id === me.id) throw new UserError("You cannot remove your own account.");
  const db = await getDb(), open = db.select({ id: orders.id }).from(orders).where(and(eq(orders.userId, id), inArray(orders.status, ["pending", "confirmed", "shipped"])));
  const [row] = await db.delete(users).where(and(eq(users.id, id), notExists(open))).returning();
  if (!row) throw new UserError((await open).length ? "This person has an open order. Deliver or cancel it first, or block the account." : "Account not found.");
  await changed(me, `Removed ${row.role} ${row.name}`);
  if (row.role === "customer") redirect("/admin/customers");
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
  const me = await actionUser("staff");
  const v = parse(z.object({ id: f.uuid, disabled: z.enum(["0", "1"]) }), fd);
  if (v.id === me.id) throw new UserError("You cannot block your own account.");
  const db = await getDb();
  const [row] = await db.update(users).set({ disabled: v.disabled === "1" }).where(theirs(me, v.id)).returning();
  if (!row) throw new UserError("Account not found.");
  await db.delete(sessions).where(eq(sessions.userId, v.id));
  await changed(me, `${row.disabled ? "Blocked" : "Unblocked"} ${row.role} ${row.name}`);
  return { ok: row.disabled ? "Account blocked and logged out." : "Account unblocked." };
});
export const makeResetLink = safe(async (fd) => {
  const me = await actionUser("staff");
  const id = f.uuid.parse(fd.get("id"));
  const db = await getDb();
  const [user] = await db.select().from(users).where(theirs(me, id));
  if (!user) throw new UserError("Account not found.");
  const value = token();
  await db.delete(passwordResets).where(eq(passwordResets.userId, id));
  await db.insert(passwordResets).values({ id: sha256(value), userId: id, expiresAt: new Date(Date.now() + 3600_000) });
  await changed(me, `Made a password reset link for ${user.name}`);
  return { ok: "Send this link to the person privately. It works once, for 1 hour.", link: `${siteUrl()}/reset/${value}` };
});

const onOff = f.check.transform((on) => (on ? "1" : ""));
const money = (label: string) => f.int(label, 0, 1_000_000).transform(String);
export const saveShopSettings = safe(async (fd) => {
  const me = await actionUser("admin");
  const phone = z.union([z.literal(""), f.phone], "Enter a mobile number like 0300 1234567.");
  const v = parse(z.object({
    announcement: f.optional("Announcement", 140), shipping: money("Delivery fee"), freeShippingOver: money("Free delivery amount"),
    instagram: f.optional("Instagram", 60).transform((s) => s.replace(/^https?:\/\/(www\.)?instagram\.com\//, "").replace(/^@/, "").replace(/[/?].*$/, "")).pipe(z.string().regex(/^[\w.]*$/, "Enter only the Instagram name, like the_royales.4.")), whatsapp: phone, contactPhone: phone, contactEmail: z.union([z.literal(""), f.email], "Enter a valid email address."),
    payCod: onOff, payJazzcash: onOff, payBank: onOff, payOnline: onOff, jazzcashNumber: phone, jazzcashTitle: f.optional("Account name", 80),
    bankName: f.optional("Bank", 60), bankTitle: f.optional("Account name", 80), bankAccount: f.optional("Account number", 40).transform((s) => s.replace(/\s/g, "").toUpperCase()).pipe(z.string().regex(/^[A-Z0-9-]*$/, "Enter the account number or IBAN with letters and numbers only.")),
    businessName: f.text("Business name", 60), businessAddress: f.optional("Business address", 200), deliveryTime: f.text("Delivery time", 60), localDeliveryTime: f.text("Delivery time in Sargodha", 60), returnDays: f.int("Days to return", 0, 90).transform(String),
    gaId: f.optional("Google Analytics ID", 20).transform((s) => s.toUpperCase()).pipe(z.string().regex(/^(G-[A-Z0-9]{4,16})?$/, "A Google Analytics ID looks like G-AB12CD34EF.")), pixelId: f.optional("Meta Pixel ID", 20).pipe(z.string().regex(/^(\d{8,20})?$/, "A Meta Pixel ID has only numbers.")),
  }), fd);
  if (!canPay({ ...(await getSettings()), ...v })) throw new UserError("Customers need a way to pay. Turn on cash on delivery, or add a JazzCash number or a bank account and turn it on.");
  await saveSettings(v);
  await changed(me, `Changed shop settings${v.jazzcashNumber ? ` (JazzCash number ends in ${v.jazzcashNumber.slice(-4)})` : ""}`);
  return { ok: "Saved. The shop is updated." };
});
const tailorRows = z.array(z.object({ name: f.text("Name of the tailor", 60), price: z.number().int("Enter whole rupees for the tailors.").min(0, "A price cannot be below 0.").max(1_000_000, "A tailor price is too high.").nullable(), about: f.optional("Details of the tailor", 200) })).max(20, "You can add up to 20 tailors.").refine((t) => new Set(t.map((x) => x.name)).size === t.length, "Two tailors have the same name.");
export const saveTailors = safe(async (fd) => {
  const me = await actionUser("admin"), v = parse(z.object({ tailoring: onOff, stitching: money("Stitching price"), tailors: z.string().max(20_000).startsWith("[").transform((s, c) => { try { return JSON.parse(s); } catch { c.addIssue({ code: "custom", message: "Reload the page and try again." }); return z.NEVER; } }).pipe(tailorRows).transform((t) => JSON.stringify(t)) }), fd);
  if (v.tailoring && !savedTailors(v.tailors).length) throw new UserError("Add a tailor first, or turn stitching off.");
  await saveSettings(v); await changed(me, `Changed the tailors (stitching is ${v.tailoring ? "on" : "off"})`);
  return { ok: `Saved. Stitching is ${v.tailoring ? "on" : "off"} in the shop.` };
});
export const testMail = safe(async () => {
  const me = await actionUser("admin"), { businessName: from } = await getSettings(), text = "This is a test. The emails of your shop work.";
  await sendMail({ to: me.email, from, subject: `Test email from ${from}`, text, html: `<p>${text}</p>` }).catch((e: Error) => { throw new UserError(`Not sent. ${e.message}`); });
  return { ok: `Sent to ${me.email}.` };
});
