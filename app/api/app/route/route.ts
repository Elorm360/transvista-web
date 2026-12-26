import { toActionResult } from "@/lib/actions/result";
import { readPoints, roadLine } from "@/lib/transport/route";
import { appUser } from "@/lib/transport/server";

/**
 * The road between places, for the ride maps in the app.
 *
 * POST { points: [[lat, lng], ...] } with the app's sign-in as a Bearer token.
 * Signed-in people only, because each request counts towards our Google limit.
 */
export async function POST(request: Request) {
  const body = (await request.json().catch(() => null)) as { points?: unknown } | null;
  const result = await toActionResult(async () => {
    const points = readPoints(body?.points);
    if (!points) throw new Error("Please choose the places again.");
    if (!(await appUser())) throw new Error("Please sign in.");
    return roadLine(points);
  });
  return Response.json(result, { headers: { "Cache-Control": "no-store" } });
}
