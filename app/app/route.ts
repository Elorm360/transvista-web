import { readFile } from "node:fs/promises";
import path from "node:path";

export const dynamic = "force-static";

/**
 * The traveller app in a browser, so iPhones can join the team test.
 *
 * The app itself is built from the transvista-mobile project and copied to
 * public/app by scripts/update-app.mjs. This page only starts it and adds the
 * map key, which is kept out of the repository.
 */
export async function GET() {
  const page = await readFile(path.join(process.cwd(), "content/app-page.html"), "utf8");
  return new Response(page.replace("MAPS_KEY", encodeURIComponent(process.env.NEXT_PUBLIC_GOOGLE_MAPS_KEY ?? "")), {
    headers: { "Content-Type": "text/html; charset=utf-8", "X-Robots-Tag": "noindex" },
  });
}
