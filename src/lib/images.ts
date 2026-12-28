import sharp from "sharp";
import { getDb, images } from "@/db";
import { UserError } from "./errors";

/** Re-encodes every upload to WebP. This removes hidden data and anything that is not a real picture. */
export async function saveImage(value: FormDataEntryValue | null) {
  if (!(value instanceof File) || value.size === 0) return undefined;
  if (value.size > 3.5 * 1024 * 1024) throw new UserError("This picture is too big. Choose one under 3.5 MB.");
  let data: Buffer;
  try {
    const input = sharp(Buffer.from(await value.arrayBuffer()), { limitInputPixels: 40_000_000 });
    const { format } = await input.metadata();
    if (!["jpeg", "png", "webp"].includes(format ?? "")) throw new Error("format");
    data = await input.rotate().resize(1200, 1200, { fit: "inside", withoutEnlargement: true }).webp({ quality: 80 }).toBuffer();
  } catch {
    throw new UserError("This file is not a JPG, PNG or WebP picture.");
  }
  const [row] = await (await getDb()).insert(images).values({ data }).returning({ id: images.id });
  return row.id;
}
