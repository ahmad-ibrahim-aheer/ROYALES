import { sql } from "drizzle-orm";
import { getDb } from "@/db";

/** All numbers for the dashboard. Areas are the cities customers chose in their profile. */
export async function getAnalytics(days: number, city?: string) {
  const db = await getDb();
  const since = sql`now() - ${days} * interval '1 day'`;
  const here = city ? sql`and u.city = ${city}` : sql``;
  const q = async <T extends Record<string, unknown>>(s: ReturnType<typeof sql>) => (await db.execute<T>(s)).rows;
  // Built one after another on purpose: the free database plan allows few connections.
  const totalsOf = async (from: number, to: number) => {
    const during = (col: string) => sql`${sql.raw(col)} > now() - ${from} * interval '1 day' and ${sql.raw(col)} <= now() - ${to} * interval '1 day'`;
    const [t] = await q<Record<string, string>>(sql`select
      (select count(*) from users u where u.role = 'customer' ${here}) as customers,
      (select count(*) from users u where u.role = 'customer' and ${during("u.created_at")} ${here}) as new_customers,
      (select count(*) from views v ${city ? sql`join users u on u.id = v.user_id` : sql``} where ${during("v.created_at")} ${here}) as views,
      (select count(*) from likes l join users u on u.id = l.user_id where ${during("l.created_at")} ${here}) as likes,
      (select count(*) from shares s join users u on u.id = s.user_id where ${during("s.created_at")} ${here}) as shares,
      (select count(*) from orders u where u.status <> 'cancelled' and ${during("u.created_at")} ${here}) as orders,
      (select coalesce(sum(u.total), 0) from orders u where u.status <> 'cancelled' and ${during("u.created_at")} ${here}) as value`);
    return Object.fromEntries(Object.entries(t).map(([k, v]) => [k, Number(v)]));
  };
  const totals = await totalsOf(days, 0), before = await totalsOf(days * 2, days);
  // One day is shown by hour and one year by month. Everything else is by day, in Pakistan time.
  const [unit, steps, label] = days === 1 ? ["hour", 23, "FMHH12 AM"] : days === 365 ? ["month", 11, "Mon"] : ["day", days - 1, "DD Mon"];
  const u = sql.raw(`'${unit}'`), gap = sql.raw(`interval '1 ${unit}'`);
  const daily = await q<{ day: string; value: string; orders: string }>(sql`
    select to_char(d, ${sql.raw(`'${label}'`)}) as day, coalesce(sum(u.total), 0) as value, count(u.id) as orders
    from generate_series(date_trunc(${u}, now() at time zone 'Asia/Karachi') - ${steps} * ${gap}, date_trunc(${u}, now() at time zone 'Asia/Karachi'), ${gap}) d
    left join orders u on date_trunc(${u}, u.created_at at time zone 'Asia/Karachi') = d and u.status <> 'cancelled' ${here}
    group by d order by d`);
  const items = await q<{ id: number; name: string; views: string; likes: string; carts: string; shares: string; sold: string }>(sql`
    select p.id, p.name,
      (select count(*) from views v ${city ? sql`join users u on u.id = v.user_id` : sql``} where v.product_id = p.id and v.created_at > ${since} ${here}) as views,
      (select count(*) from likes l join users u on u.id = l.user_id where l.product_id = p.id and l.created_at > ${since} ${here}) as likes,
      (select count(*) from cart_items c join users u on u.id = c.user_id where c.product_id = p.id and c.created_at > ${since} ${here}) as carts,
      (select count(*) from shares s join users u on u.id = s.user_id where s.product_id = p.id and s.created_at > ${since} ${here}) as shares,
      (select coalesce(sum(i.qty), 0) from order_items i join orders u on u.id = i.order_id where i.product_id = p.id and u.status <> 'cancelled' and u.created_at > ${since} ${here}) as sold
    from products p order by likes desc, views desc, p.id limit 200`);
  const area = await q<{ id: number; name: string; city: string; likes: string }>(sql`
    select p.id, p.name, u.city, count(*) as likes from likes l join users u on u.id = l.user_id join products p on p.id = l.product_id
    where l.created_at > ${since} group by p.id, u.city order by count(*) desc, p.id`);
  const channels = await q<{ channel: string; n: string; visits: string }>(sql`
    select s.channel, count(*) as n, sum(s.visits) as visits from shares s join users u on u.id = s.user_id where s.created_at > ${since} ${here} group by s.channel order by n desc`);

  const n = (v: unknown) => Number(v ?? 0);
  const cities = new Map<string, { likes: number; top: string; topLikes: number }>();
  for (const a of area) {
    const c = cities.get(a.city) ?? { likes: 0, top: a.name, topLikes: n(a.likes) };
    c.likes += n(a.likes);
    cities.set(a.city, c);
  }
  return {
    totals, before,
    daily: daily.map((d) => ({ day: d.day, value: n(d.value), orders: n(d.orders) })),
    items: items.map((i) => ({ id: i.id, name: i.name, views: n(i.views), likes: n(i.likes), carts: n(i.carts), shares: n(i.shares), sold: n(i.sold) })),
    areas: [...cities].map(([name, c]) => ({ name, ...c })).sort((a, b) => b.likes - a.likes),
    likesIn: (id: number, name: string) => n(area.find((a) => a.id === id && a.city === name)?.likes),
    channels: channels.map((c) => ({ name: c.channel, count: n(c.n), visits: n(c.visits) })),
  };
}

/** The newest likes and orders, and what needs attention in the shop. */
export async function getShopState() {
  const db = await getDb(), q = async <T extends Record<string, unknown>>(s: ReturnType<typeof sql>) => (await db.execute<T>(s)).rows;
  const feed = await q<{ kind: "like" | "order"; who: string; what: string; at: string }>(sql`
    select * from (select 'like' as kind, u.name as who, p.name as what, l.created_at as at from likes l join users u on u.id = l.user_id join products p on p.id = l.product_id
      union all select 'order', o.name, coalesce((select string_agg(i.name, ', ') from order_items i where i.order_id = o.id), o.public_id), o.created_at from orders o where o.status <> 'cancelled') x order by at desc limit 5`);
  const [c] = await q<Record<string, string>>(sql`select count(*) filter (where not hidden and stock > 0) as active, count(*) filter (where hidden) as hidden, count(*) filter (where stock = 0 and not hidden) as sold_out, (select count(*) from orders where status = 'pending') as waiting,
    (select count(*) from sales where active and starts_at <= now() and ends_at > now()) as sales from products`);
  const low = await q<{ id: number; name: string; stock: number }>(sql`select id, name, stock from products where not hidden and stock between 1 and 5 order by stock, id limit 1`);
  return { feed: feed.map((f) => ({ ...f, at: new Date(f.at) })), counts: Object.fromEntries(Object.entries(c).map(([k, v]) => [k, Number(v)])), low: low[0] };
}
