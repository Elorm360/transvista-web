# Prompts to paste into Claude Code

First, unzip this package and copy the whole `transvista-rebrand` folder into the **root of each repository** as `brand/` (website repo and app repo). Then open Claude Code in that repository and paste the matching prompt.

---

## Website

```
We are rebranding TransVista Africa. Everything you need is in the brand/ folder:
- brand/BRAND_GUIDE.md: the brand rules (logo, colors, fonts, accessibility)
- brand/WEBSITE.md: the step-by-step implementation brief for this website
- brand/tokens/: tokens.css (drop-in :root variables), tokens.json
- brand/logo/: final SVG and PNG logo, favicon, app icon and OG image files

Please:
1. Read brand/BRAND_GUIDE.md and brand/WEBSITE.md fully.
2. Create a branch called rebrand/indigo-sunrise.
3. Do Step 1 (the audit) and show me the list before changing anything.
4. Then work through Steps 2–6 in order. Keep all copy, layout, routes and functionality the same, and only change the visual identity as the brief describes.
5. Run the dev server and check the result at 375px and 1440px widths.
6. Finish with the Step 7 checklist, before/after screenshots and a summary of changed files.

Do not push to main or deploy. Ask me if anything in the brief conflicts with the code.
```

---

## Mobile app

```
We are rebranding the TransVista Africa mobile app. Everything you need is in the brand/ folder:
- brand/BRAND_GUIDE.md: the brand rules (logo, colors, fonts, accessibility)
- brand/MOBILE_APP.md: the step-by-step implementation brief for this app
- brand/tokens/: theme.ts (theme module), tokens.json (all values)
- brand/logo/: app icon, Android adaptive icon, splash and in-app logo files

Please:
1. Read brand/BRAND_GUIDE.md and brand/MOBILE_APP.md fully.
2. Create a branch called rebrand/indigo-sunrise.
3. Do Step 1 (detect the stack and audit) and show me the list before changing anything.
4. Then work through Steps 2–5 in order. Keep all logic, navigation and API behaviour the same.
5. Run the app on a simulator/emulator and check a small and a large screen.
6. Finish with the Step 6 checklist, before/after screenshots and a summary of changed files.

Do not publish builds or upload anything to the app stores. Ask me if anything in the brief conflicts with the code.
```

---

## Tips

- Let Claude Code finish the audit (Step 1) and read it before you say "continue". It's your chance to catch surprises.
- Review the branch in a preview deployment (e.g. Vercel preview) before merging to the live site.
- If you don't have a mobile app yet, use the MOBILE_APP.md brief as the design spec when you start building one.
