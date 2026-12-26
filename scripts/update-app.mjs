/**
 * Copies a fresh browser build of the traveller app into this project.
 *
 * In transvista-mobile/apps/flutter_mobile first run:
 *   flutter build web --release --base-href=/app/ --no-web-resources-cdn --dart-define=MAPS_ENABLED=true
 * then here:
 *   node scripts/update-app.mjs ../transvista-mobile/apps/flutter_mobile/build/web
 */
import { cp, readFile, rm, writeFile } from "node:fs/promises";
import path from "node:path";

const from = process.argv[2];
if (!from) throw new Error("Say where the build is, for example ../transvista-mobile/apps/flutter_mobile/build/web");

const page = await readFile(path.join(from, "index.html"), "utf8");
if (!page.includes('key=MAPS_KEY') || !page.includes('href="/app/"')) throw new Error("This build is not made for /app. See the command at the top of this file.");
// The first MAPS_KEY must be the one in the address, not in a comment.
await writeFile("content/app-page.html", page.replace(/\s*<!--[\s\S]*?-->/g, ""));

// Only the drawing engine the app starts with; the build brings several.
const engine = new Set(["canvaskit", "canvaskit/canvaskit.js", "canvaskit/canvaskit.wasm"]);
await rm("public/app", { recursive: true, force: true });
await cp(from, "public/app", {
  recursive: true,
  filter: (file) => {
    const name = path.relative(from, file).replaceAll("\\", "/");
    if (name === "index.html" || name.startsWith(".")) return false;
    return !name.startsWith("canvaskit") || engine.has(name);
  },
});
console.log("The app is in public/app.");
