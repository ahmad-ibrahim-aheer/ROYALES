import { sql } from "drizzle-orm";
import {
  bigserial, boolean, customType, index, integer, jsonb, pgEnum, pgTable, primaryKey, serial, text, timestamp, uniqueIndex, uuid, check,
} from "drizzle-orm/pg-core";

const bytea = customType<{ data: Buffer; driverData: Uint8Array }>({
  dataType: () => "bytea",
  fromDriver: (v) => Buffer.from(v),
});
const at = (name: string) => timestamp(name, { withTimezone: true });
const created = () => at("created_at").notNull().defaultNow();

export const roleEnum = pgEnum("role", ["customer", "staff", "admin"]);
export const orderStatus = pgEnum("order_status", ["pending", "confirmed", "shipped", "delivered", "cancelled"]);
export const payMethod = pgEnum("payment_method", ["cod", "jazzcash_transfer", "jazzcash_gateway", "bank_transfer"]);
export const payStatus = pgEnum("payment_status", ["unpaid", "submitted", "paid", "rejected"]);
export const saleScope = pgEnum("sale_scope", ["all", "category", "product"]);

/** Everyone who can log in: customers, staff and admins. */
export const users = pgTable("users", {
  id: uuid("id").primaryKey().defaultRandom(),
  role: roleEnum("role").notNull().default("customer"),
  name: text("name").notNull(),
  email: text("email").notNull().unique(),
  passwordHash: text("password_hash").notNull(),
  phone: text("phone").notNull().default(""),
  city: text("city").notNull().default("Other"),
  address: text("address").notNull().default(""),
  totpSecret: text("totp_secret"),
  totpLastStep: integer("totp_last_step").notNull().default(0),
  disabled: boolean("disabled").notNull().default(false),
  createdAt: created(),
}, (t) => [index("users_role_idx").on(t.role)]);

/** Which person of the team looks after which customer. */
export const customerHandlers = pgTable("customer_handlers", {
  customerId: uuid("customer_id").primaryKey().references(() => users.id, { onDelete: "cascade" }),
  staffId: uuid("staff_id").notNull().references(() => users.id, { onDelete: "cascade" }),
  since: at("since").notNull().defaultNow(),
});

/** Logged-in devices. Only a hash of the cookie is stored. */
export const sessions = pgTable("sessions", {
  id: text("id").primaryKey(),
  userId: uuid("user_id").notNull().references(() => users.id, { onDelete: "cascade" }),
  device: text("device").notNull().default(""),
  expiresAt: at("expires_at").notNull(),
  createdAt: created(),
}, (t) => [index("sessions_user_idx").on(t.userId)]);

export const passwordResets = pgTable("password_resets", {
  id: text("id").primaryKey(),
  userId: uuid("user_id").notNull().references(() => users.id, { onDelete: "cascade" }),
  expiresAt: at("expires_at").notNull(),
});

export const rateLimits = pgTable("rate_limits", {
  key: text("key").primaryKey(),
  count: integer("count").notNull(),
  resetAt: at("reset_at").notNull(),
});

export const images = pgTable("images", {
  id: uuid("id").primaryKey().defaultRandom(),
  data: bytea("data").notNull(),
  createdAt: created(),
});

export const categories = pgTable("categories", {
  id: serial("id").primaryKey(),
  slug: text("slug").notNull().unique(),
  name: text("name").notNull(),
  description: text("description").notNull().default(""),
  position: integer("position").notNull().default(0),
  /** Items without photos are shown as folded cloth. Turn it off for shoes, watches and so on. */
  cloth: boolean("cloth").notNull().default(true),
  hidden: boolean("hidden").notNull().default(false),
});

/** Prices are whole rupees. */
export const products = pgTable("products", {
  id: serial("id").primaryKey(),
  slug: text("slug").notNull().unique(),
  name: text("name").notNull(),
  description: text("description").notNull().default(""),
  price: integer("price").notNull(),
  stock: integer("stock").notNull().default(0),
  /** Customers can still order it when the stock is not enough. */
  preorder: boolean("preorder").notNull().default(false),
  /** Sizes on sale, separated by commas, such as "S,M,L". Empty means the item has no sizes. Stock is counted for all sizes together. */
  sizes: text("sizes").notNull().default(""),
  /** Colours of a cloth, each with its dye, such as "Navy #22304f,Gold #c8952e". */
  colours: text("colours").notNull().default(""),
  materials: text("materials").notNull().default(""),
  /** Sold as cloth that a tailor can stitch. The sizes are then only asked for with stitching. */
  stitch: boolean("stitch").notNull().default(false),
  categoryId: integer("category_id").notNull().references(() => categories.id, { onDelete: "restrict" }),
  imageId: uuid("image_id").references(() => images.id, { onDelete: "set null" }),
  /** More photos, shown after the first one. */
  photos: uuid("photos").array().notNull().default([]),
  /** The photo that moves as silk. Without a choice it is the first one. */
  silkId: uuid("silk_id").references(() => images.id, { onDelete: "set null" }),
  art: text("art"),
  featured: boolean("featured").notNull().default(false),
  hidden: boolean("hidden").notNull().default(false),
  createdAt: created(),
}, (t) => [
  index("products_category_idx").on(t.categoryId),
  check("products_price_ok", sql`${t.price} > 0`),
  check("products_stock_ok", sql`${t.stock} >= 0`),
]);

export const sales = pgTable("sales", {
  id: serial("id").primaryKey(),
  name: text("name").notNull(),
  percent: integer("percent").notNull(),
  scope: saleScope("scope").notNull(),
  categoryId: integer("category_id").references(() => categories.id, { onDelete: "cascade" }),
  productId: integer("product_id").references(() => products.id, { onDelete: "cascade" }),
  startsAt: at("starts_at").notNull(),
  endsAt: at("ends_at").notNull(),
  active: boolean("active").notNull().default(true),
}, (t) => [check("sales_percent_ok", sql`${t.percent} between 1 and 90`)]);

export const cartItems = pgTable("cart_items", {
  id: serial("id").primaryKey(),
  /** The customer, or the visitor (a hash of their cookie) who has not logged in yet. */
  userId: uuid("user_id").references(() => users.id, { onDelete: "cascade" }),
  guestId: text("guest_id"),
  productId: integer("product_id").notNull().references(() => products.id, { onDelete: "cascade" }),
  size: text("size").notNull().default(""),
  colour: text("colour").notNull().default(""),
  material: text("material").notNull().default(""),
  /** The tailor who stitches it. Empty means the cloth is sent unstitched. */
  tailor: text("tailor").notNull().default(""),
  qty: integer("qty").notNull().default(1),
  saved: boolean("saved").notNull().default(false),
  createdAt: created(),
}, (t) => [uniqueIndex("cart_items_choice").on(t.userId, t.productId, t.size, t.colour, t.material, t.tailor), uniqueIndex("cart_items_guest_choice").on(t.guestId, t.productId, t.size, t.colour, t.material, t.tailor), check("cart_items_owner", sql`(${t.userId} is null) <> (${t.guestId} is null)`)]);

export const likes = pgTable("likes", {
  userId: uuid("user_id").notNull().references(() => users.id, { onDelete: "cascade" }),
  productId: integer("product_id").notNull().references(() => products.id, { onDelete: "cascade" }),
  createdAt: created(),
}, (t) => [primaryKey({ columns: [t.userId, t.productId] }), index("likes_product_idx").on(t.productId)]);

/** Browsing history. user_id is empty for visitors who are not logged in. */
export const views = pgTable("views", {
  id: bigserial("id", { mode: "number" }).primaryKey(),
  productId: integer("product_id").notNull().references(() => products.id, { onDelete: "cascade" }),
  userId: uuid("user_id").references(() => users.id, { onDelete: "set null" }),
  createdAt: created(),
}, (t) => [index("views_user_idx").on(t.userId, t.createdAt), index("views_product_idx").on(t.productId)]);

export const shares = pgTable("shares", {
  code: text("code").primaryKey(),
  userId: uuid("user_id").notNull().references(() => users.id, { onDelete: "cascade" }),
  productId: integer("product_id").notNull().references(() => products.id, { onDelete: "cascade" }),
  channel: text("channel").notNull(),
  visits: integer("visits").notNull().default(0),
  createdAt: created(),
}, (t) => [index("shares_user_idx").on(t.userId)]);

export const orders = pgTable("orders", {
  id: serial("id").primaryKey(),
  publicId: text("public_id").notNull().unique(),
  /** Empty after the account was removed. The order keeps its own name, phone and address. */
  userId: uuid("user_id").references(() => users.id, { onDelete: "set null" }),
  status: orderStatus("status").notNull().default("pending"),
  paymentMethod: payMethod("payment_method").notNull(),
  paymentStatus: payStatus("payment_status").notNull().default("unpaid"),
  /** Transaction ID typed by the customer after a JazzCash or bank transfer. */
  transferId: text("transfer_id").unique(),
  subtotal: integer("subtotal").notNull(),
  shipping: integer("shipping").notNull(),
  total: integer("total").notNull(),
  name: text("name").notNull(),
  phone: text("phone").notNull(),
  city: text("city").notNull(),
  address: text("address").notNull(),
  note: text("note").notNull().default(""),
  /** Where the order emails go. Empty in old orders, which use the email of the account. */
  email: text("email").notNull().default(""),
  courier: text("courier").notNull().default(""),
  trackingNumber: text("tracking_number").notNull().default(""),
  createdAt: created(),
}, (t) => [index("orders_user_idx").on(t.userId), index("orders_created_idx").on(t.createdAt)]);

export const orderItems = pgTable("order_items", {
  id: serial("id").primaryKey(),
  orderId: integer("order_id").notNull().references(() => orders.id, { onDelete: "cascade" }),
  productId: integer("product_id").references(() => products.id, { onDelete: "set null" }),
  name: text("name").notNull(),
  size: text("size").notNull().default(""),
  colour: text("colour").notNull().default(""),
  material: text("material").notNull().default(""),
  tailor: text("tailor").notNull().default(""),
  unitPrice: integer("unit_price").notNull(),
  /** Tailoring for one piece, on top of the unit price. */
  stitching: integer("stitching").notNull().default(0),
  qty: integer("qty").notNull(),
  /** Ordered without enough stock, so nothing was taken from the stock. */
  preorder: boolean("preorder").notNull().default(false),
}, (t) => [index("order_items_order_idx").on(t.orderId)]);

/** One row per attempt to pay through the JazzCash merchant gateway. */
export const payments = pgTable("payments", {
  ref: text("ref").primaryKey(),
  orderId: integer("order_id").notNull().references(() => orders.id, { onDelete: "cascade" }),
  amount: integer("amount").notNull(),
  status: text("status").notNull().default("started"),
  responseCode: text("response_code"),
  response: jsonb("response"),
  createdAt: created(),
});

/** Emails about orders. An empty error means it was sent. */
export const orderEmails = pgTable("order_emails", {
  id: serial("id").primaryKey(),
  orderId: integer("order_id").notNull().references(() => orders.id, { onDelete: "cascade" }),
  status: orderStatus("status").notNull(),
  error: text("error").notNull().default(""),
  createdAt: created(),
}, (t) => [index("order_emails_order_idx").on(t.orderId)]);

/** What customers say about an item they received. Only approved reviews are public. A review stays when the account is deleted. */
export const reviews = pgTable("reviews", {
  id: serial("id").primaryKey(),
  productId: integer("product_id").notNull().references(() => products.id, { onDelete: "cascade" }),
  userId: uuid("user_id").references(() => users.id, { onDelete: "set null" }),
  /** The name the customer chose to show. */
  name: text("name").notNull(),
  rating: integer("rating").notNull(),
  text: text("text").notNull(),
  language: text("language").notNull().default("en"),
  approved: boolean("approved").notNull().default(false),
  createdAt: created(),
}, (t) => [uniqueIndex("reviews_user_product").on(t.userId, t.productId), index("reviews_product_idx").on(t.productId, t.approved), check("reviews_rating", sql`${t.rating} between 1 and 5`)]);

export const settings = pgTable("settings", { key: text("key").primaryKey(), value: text("value").notNull() });

/** Who changed what in the admin and staff panels. */
export const auditLog = pgTable("audit_log", {
  id: serial("id").primaryKey(),
  actorId: uuid("actor_id").references(() => users.id, { onDelete: "set null" }),
  action: text("action").notNull(),
  createdAt: created(),
});
