import { getVersion } from "@/lib/settings";
export const dynamic = "force-dynamic";
export async function GET() {
  // Vercel's network answers most of these, so many open pages do not load the database.
  return new Response(await getVersion(), { headers: { "Cache-Control": "public, max-age=0, s-maxage=10" } });
}
