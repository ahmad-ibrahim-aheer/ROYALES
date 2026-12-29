import { eq } from "drizzle-orm";
import sharp from "sharp";
import { z } from "zod";
import { getDb, images } from "@/db";
export async function GET(request: Request, { params }: { params: Promise<{ id: string }> }) {
  const id = z.uuid().safeParse((await params).id);
  if (!id.success) return new Response(null, { status: 404 });
  const [row] = await (await getDb()).select().from(images).where(eq(images.id, id.data));
  if (!row) return new Response(null, { status: 404 });
  // Only these sizes exist, so nobody can make the server draw thousands of others
  const width = [480, 800].find((w) => String(w) === new URL(request.url).searchParams.get("w"));
  const data = width ? await sharp(row.data).resize(width, undefined, { withoutEnlargement: true }).webp({ quality: 76 }).toBuffer() : row.data;
  return new Response(new Uint8Array(data), { headers: { "Content-Type": "image/webp", "Cache-Control": "public, max-age=31536000, s-maxage=31536000, immutable", "Content-Security-Policy": "default-src 'none'" } });
}
