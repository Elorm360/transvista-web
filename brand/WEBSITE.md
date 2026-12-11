# Website rebrand: implementation brief

**Site:** https://www.transvistaafrica.com (Next.js, uses `next/image`, Fraunces + Geist already loaded, brand colors in `:root` CSS variables).
**Goal:** apply the new TransVista identity (Rising Sun V logo + Indigo & Sunrise palette) across the whole site **without changing the layout, routes, copy or functionality**, except where this brief says so.

Read `BRAND_GUIDE.md` first. Use `tokens/tokens.css` and the files in `logo/`.

---

## Ground rules

1. **Work on a new branch** (`rebrand/indigo-sunrise`). Don't push to main or deploy.
2. **Keep all copy, page structure, routes, forms, data fetching and integrations (WhatsApp button, analytics, CMS) exactly as they are.**
3. **Change the visual layer only:** colors, logo, icons, button styles, backgrounds, section treatments.
4. Prefer changing **token values** over editing components. Hard-code a hex only where a component already hard-codes one, and replace it with a variable.
5. If something in this brief conflicts with what you find in the code, stop and explain the conflict instead of guessing.

---

## Step 1: Audit (report before changing anything)

Search the codebase and list every place that will need to change:

- Old colors: `1a3a9c`, `152f80`, `3760c7`, `f47b20`, `rgb(245, 133, 48)`, `rgb(200, 95, 22)`, `#0f172a`, `#f8fafc`, `#e2e8f0`, `#475569`, `#64748b`, plus Tailwind classes such as `blue-*`, `orange-*`, `slate-*` if Tailwind is used.
- The old orange **gradient** on buttons (`linear-gradient(... rgb(245,133,48) ... rgb(200,95,22))`).
- Old logo references: `transvista-logo.png`, `/images/hero/transvista-logo.png`, and any favicon, apple-touch-icon, manifest or OG image files.
- `metadata` / `<head>` setup: `icons`, `manifest`, `themeColor`, `openGraph.images`, `twitter.images`.
- Where Tailwind's theme or `globals.css` defines colors and fonts.

Share the list, then continue.

## Step 2: Tokens

- Replace the `:root` block in the global stylesheet with `tokens/tokens.css`. Variable **names are unchanged**, so existing usage updates automatically. Keep any variables the site has that aren't in the file.
- If Tailwind is used, map the theme to the variables (e.g. `primary: 'var(--tv-indigo)'`, `accent: 'var(--tv-sunrise)'`, `ivory`, `sand`, `gold`, `sunrise-text`, `indigo-deep`). Replace hard-coded `blue-*` and `orange-*` classes with these.
- Body background becomes **Ivory `#F7F2E8`**. Cards stay **white**.

## Step 3: Logo and icons

Copy into `/public/brand/`:
- `logo/svg/transvista-logo-horizontal-color.svg` and `-reversed.svg`
- `logo/svg/transvista-logo-stacked-color.svg` and `-reversed.svg`
- `logo/svg/transvista-mark-color.svg`

Copy into `/public/` (or `app/` if using App Router file conventions):
- `favicon.svg`, `favicon-16.png`, `favicon-32.png`, `favicon-48.png` (also generate a multi-size `favicon.ico` from the PNGs)
- `apple-touch-icon-180.png` → `apple-touch-icon.png`
- `android-chrome-192.png`, `android-chrome-512.png`
- `og-image-1200x630.png`

Then:
- **Header:** replace the old 48 × 48 bus logo with the **horizontal color** logo, height **44 px** on desktop and **36 px** on mobile (width auto). Use `<img>` or `next/image` with `unoptimized` for SVG. Alt text: `TransVista Africa`. Link to `/`.
- **Footer:** horizontal **reversed** logo, height 48 px.
- **Metadata:** `icons` (svg + png + apple), `manifest` with name "TransVista Africa", `theme_color` `#1B2A5E`, `background_color` `#F7F2E8`, icons 192/512; `themeColor: '#1B2A5E'`; `openGraph.images` and `twitter.images` pointing to `/og-image-1200x630.png`.
- Delete the old logo, favicon and OG files once nothing references them.

## Step 4: Global components

| Component | New style |
|---|---|
| Primary button (Plan my trip, Explore Past Events, etc.) | **Remove the gradient.** Solid `--tv-sunrise` bg, **`--tv-on-accent` (Indigo Deep) text**, Geist 600, pill radius. Hover `--tv-sunrise-hover`. |
| Secondary / outline button | On light: 1.5px Indigo border, Indigo text. On dark: Ivory border at 70%, Ivory text. |
| Header | White bg, 1px `--tv-border` bottom, nav links Indigo, "Plan My Trip" = primary button. |
| Eyebrows ("EXPLORE GHANA", "WHAT WE PLAN"…) | Geist 600, 13px, 0.16em tracking. **Sunrise Text `#A64B12`** on light, **Gold `#E3B23C`** on indigo. |
| Headings | Fraunces 600, Indigo. Emphasised italic word: Sunrise on dark, Indigo on light. |
| Cards | White, 1px `--tv-border`, radius 18–20px. |
| Icon tiles (What We Plan) | Ivory tile, icon in Sunrise Text. |
| Links | Sunrise Text, hover Indigo. |
| Focus ring | 3px Sunrise outline (already in tokens.css). |
| WhatsApp floating button | Leave WhatsApp green: it's a recognised third-party button. |

## Step 5: Homepage, section by section

Keep the existing order and copy. Treatment per section:

1. **Header**: as above.
2. **Hero**: keep the photo carousel/background. Overlay **Indigo Deep at ~65%** instead of the current navy. Eyebrow in Gold. Headline Ivory with "*thoughtfully*" in **Sunrise italic**. Paragraph Ivory at 88% opacity. "Plan my trip →" = primary; "Explore destinations" = outline on dark. Trust row: small shield/check icons in Gold, text Ivory 85%. "Recent TransVista experience" card: **Ivory card**, Indigo text, eyebrow Sunrise Text, "View past event" as outline button.
3. **Explore Ghana**: Ivory section bg. White destination cards. Category pill on photo: Ivory bg, Indigo text. "Explore →" in Sunrise Text. "See all 6 destinations" = outline button.
4. **Latest past event**: left panel **Indigo** (eyebrow Gold, title Ivory); icon tile Sunrise with Indigo Deep icon. Right panel white. Button = primary.
5. **What We Plan**: Ivory bg, white cards, Ivory icon tiles with Sunrise Text icons.
6. **How It Works**: **Sand `#EFE7D8`** bg. Step numbers "01–04" in Fraunces 600, Sunrise Text. Top rule on each step: first step Sunrise, others Indigo.
7. **Why TransVista**: **Indigo** bg. Eyebrow Gold, heading Ivory, paragraph Ivory 85%. Cards with Ivory at 6% fill and 16% border, icons in Gold, titles Ivory.
8. **Photo strip / gallery**: unchanged except captions (Ivory on dark scrim, or Body on light).
9. **Traveller stories**: Ivory bg, white quote cards, opening quote mark in Sunrise, quote text Fraunces Indigo, name Indigo 600, meta Body.
10. **Closing CTA (if present, or add one above the footer)**: Sunrise band, Indigo Deep heading and text, button = Indigo Deep bg with Ivory text. Copy: "Ready when you are." / "One request, one clear proposal within 48 hours." / "Plan my trip →". *This is the one allowed content addition.*
11. **Footer**: **Indigo Deep** bg, reversed logo, column headings Gold, links Ivory.

## Step 6: Every other page

Apply the same treatments to destination pages, past events, stories, the plan-my-trip form, the feedback form and any admin or confirmation pages:
- Form inputs: white bg, 1px Border, radius 12px, 52px tall, Indigo text, Muted placeholder, focus ring Sunrise.
- Selected chips/toggles: Indigo bg + Ivory text. Unselected: white + Border + Indigo text.
- Progress bars: Border track, Sunrise fill.
- Success state: `--success`; errors: `--destructive` + message text, never color alone.

## Step 7: QA and acceptance criteria

- [ ] No old hex values or the old logo remain (re-run the Step 1 search; it should come back empty).
- [ ] Logo is sharp at all sizes, never stretched, with clear space, on every page and in the footer.
- [ ] Favicon shows in light and dark browser tabs; link previews show the new OG image (test with a WhatsApp link preview after deploy).
- [ ] **Contrast:** all text passes WCAG AA. Specifically: no white text on Sunrise, no `#F28A2E` or Gold small text on light backgrounds.
- [ ] Works at 375px, 768px, 1280px and 1440px widths: header wraps cleanly, no horizontal scroll.
- [ ] Lighthouse accessibility ≥ 95, and performance not worse than before.
- [ ] All forms, links, the WhatsApp button and analytics still work.
- [ ] Provide before/after screenshots of the homepage (desktop + mobile) and one inner page, plus a summary of every file changed.
