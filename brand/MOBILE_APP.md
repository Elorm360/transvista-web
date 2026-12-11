# Mobile app rebrand: implementation brief

**Goal:** apply the new TransVista identity (Rising Sun V logo + Indigo & Sunrise palette) to the mobile app, **without changing app logic, navigation structure, APIs or data**, except where this brief says so.

Read `BRAND_GUIDE.md` first. Use `tokens/theme.ts` (or `tokens/tokens.json` for non-TypeScript stacks) and the files in `logo/`.

---

## Ground rules

1. **Work on a new branch** (`rebrand/indigo-sunrise`). Don't publish builds to the stores.
2. Keep all screens, flows, business logic, API calls and analytics unchanged.
3. **Centralise:** all colors, fonts, radii and spacing come from one theme module. No raw hex values in screens.
4. If the app is not built yet, or a screen in this brief doesn't exist, say so. Don't invent features; build only what's asked.

## Step 1: Detect and audit (report first)

- Identify the stack (Expo / React Native, Flutter, Swift/Kotlin…) and the styling approach.
- List: where colors and fonts are defined, every hard-coded color, the current app icon, splash screen, status-bar handling and tab bar.
- Share the list, then continue.

## Step 2: Theme and fonts

- Add `theme.ts` as the single theme module (port the values for Flutter/native). Use the **semantic roles** (`theme.primaryButtonBg`, `theme.heading`…) in components, not raw colors.
- Load **Fraunces** (500, 600) and **Geist** (400, 500, 600). Expo: `@expo-google-fonts/fraunces` and `@expo-google-fonts/geist` (or bundle the TTFs). Wait for fonts before hiding the splash screen.
- Default screen background: **Ivory `#F7F2E8`**. Cards: white.

## Step 3: App icon and splash

| Asset | File | Notes |
|---|---|---|
| iOS app icon | `logo/png/app-icon-1024.png` | Full-bleed square. iOS rounds the corners. |
| Android adaptive icon | foreground `logo/png/android-adaptive-foreground-432.png` (or the SVG), background color `#1B2A5E` | Mark sits inside the 66% safe zone |
| Android legacy / Play Store | `app-icon-1024.png` (export 512 for the store) | |
| Splash | Background `#1B2A5E`, centred `logo/svg/transvista-logo-stacked-reversed.svg` at ~55% screen width (or the mark alone at 96pt) | Status bar light content |
| In-app logo | `transvista-logo-horizontal-color.svg` (header), `transvista-mark-color.svg` (small) | Use react-native-svg or the platform's vector support |

## Step 4: Core components

| Component | Spec |
|---|---|
| **Primary button** | Sunrise bg, **Indigo Deep text (not white)**, Geist 600 16pt, height 52–54, pill radius. Pressed: Sunrise Hover |
| **Secondary button** | Indigo bg, Ivory text |
| **Outline button** | 1.5pt Indigo border, Indigo text |
| **Card** | White, 1pt Border `#E6DECF`, radius 18 |
| **Input** | White, 1pt Border, radius 14, height 52, left icon in Muted, text Indigo, placeholder Muted |
| **Chip** | Selected: Indigo bg, Ivory text. Unselected: white, Border, Indigo text. Pill, padding 10 × 16 |
| **Eyebrow** | Geist 600 11pt uppercase, tracking 1.6. Sunrise Text on light, Gold on indigo |
| **Headings** | Fraunces 600, Indigo |
| **Tab bar** | White bg, top border, active icon + label Indigo (600), inactive Muted. Line icons 24pt |
| **Icon buttons** | 44 × 44 circle, white bg + Border (or Ivory on photos), Indigo icon, with an accessibility label |
| **Progress bar** | Border track, Sunrise fill, 6pt tall |
| **Status bar** | Dark content on Ivory screens, light content on Indigo screens or photo headers |

Minimum touch target 44 × 44. Support Dynamic Type / font scaling without clipping.

## Step 5: Reference screens

Apply to the equivalent screens in the app (names may differ):

**Home**
- Header: horizontal color logo (left), notification icon button (right).
- Greeting: "Akwaaba," (Body 15) above "Where to next?" (Fraunces 32, Indigo).
- Search input: "Search destinations or experiences".
- **Plan card:** Indigo card, radius 20; eyebrow "PLAN WITH US" in Gold; title Ivory Fraunces 24 "Tell us your trip. Get one clear proposal in 48 hours."; primary button "Plan my trip". A large faint (18% opacity) Rising Sun mark can sit in the top-right corner as decoration.
- "Start with Ghana" + "See all 6" link (Sunrise Text), then a horizontal scroll of destination cards (photo 130pt, eyebrow category in Sunrise Text, name Fraunces 19).

**Destination detail**
- Full-width photo (≈300pt) with back and save icon buttons (Ivory circles).
- Ivory content sheet with 24pt top radius overlapping the photo: eyebrow (category · region), title Fraunces 30, description, "HIGHLIGHTS" list rows with icon tiles.
- Sticky bottom bar: "From [price]" on the left, primary button "Plan this trip" on the right.

**Plan my trip (form)**
- Back button + progress bar + "1 of 3".
- Title "Plan my trip" + "Share what you know. We'll reply with one clear proposal within 48 hours."
- Fields: destination chips (multi-select, incl. "Not sure yet"), dates input, traveller stepper (− in Ivory circle, + in Indigo circle), interest chips.
- Full-width primary "Continue →" pinned above the tab bar.

## Step 6: QA and acceptance criteria

- [ ] No hard-coded colors outside the theme module; no old brand blue/orange or old logo anywhere.
- [ ] New icon on the iOS home screen and in the Android launcher (round, squircle and square masks); splash matches.
- [ ] Contrast passes WCAG AA, with no white text on Sunrise.
- [ ] Tested on a small phone (iPhone SE / 360dp Android) and a large one; with the largest system font size; light status bar only on dark screens.
- [ ] All flows, navigation and API behaviour unchanged.
- [ ] Provide before/after screenshots of each changed screen and a summary of files changed.
- [ ] Note what needs updating in the store listings (icon, screenshots, feature graphic). Don't upload anything.
