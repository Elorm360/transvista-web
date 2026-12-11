# TransVista Africa — Brand Guide

**Version 1.0 · December 2026 · Palette: Indigo & Sunrise**

This is the reference for anyone building with the TransVista Africa brand: web developers, app developers, designers, printers. Tokens live in `tokens/`, logo files in `logo/`.

---

## 1. Brand in one line

**Thoughtfully planned travel, starting in Ghana.**
TransVista plans complete journeys (experiences, transport and stays) for diaspora and international travellers first, then domestic travellers, business teams and students. We start in Ghana and grow across Africa.

**Personality:** warm, trustworthy, calm, quietly premium, proudly African. Never loud, never "cheap tour operator", never "bus company".

---

## 2. The logo: Rising Sun V

A single, rounded **V** (for *Vista*, and a valley) holding a **half-sun rising on the horizon**. It stands for a new view, arrival and a new beginning.

### Construction (100 × 100 grid)
| Part | Spec |
|---|---|
| V | Polyline `18,22 → 50,80 → 82,22`, stroke **11**, round caps and joins |
| Sun | Half-disc, centre `(50, 44)`, radius **11**, flat side down (the horizon) |
| Small-size version (≤ 24 px) | Same, stroke **13** (`transvista-mark-small-color.svg`) |

Always use the supplied SVG files. **Never redraw, retype or rebuild the logo.** The wordmark in every file is already converted to outlines.

### Versions
| File | Use |
|---|---|
| `transvista-logo-horizontal-*` | **Default.** Website header, email signatures, documents |
| `transvista-logo-stacked-*` | Centred layouts, social posts, splash screens, merch |
| `transvista-mark-*` | Symbol alone, when the name is already visible nearby |
| `app-icon.svg` / `app-icon-1024.png` | iOS/Android app icon (full-bleed square; the OS rounds corners) |
| `app-icon-rounded.svg` | Web app manifest icons (pre-rounded) |
| `social-avatar` | WhatsApp, Instagram, Facebook, LinkedIn profile pictures (circle crop) |
| `favicon.svg` + PNGs | Browser tab |
| `og-image-1200x630.png` | Link previews (WhatsApp, X, LinkedIn, Facebook) |

### Color schemes
| Scheme | On | V | Sun | Name | "AFRICA" |
|---|---|---|---|---|---|
| `color` | Ivory, white, light photos | Indigo | Sunrise | Indigo | Sunrise-text `#A64B12` |
| `reversed` | Indigo, dark photos | Ivory | Sunrise | Ivory | Sunrise |
| `mono-indigo` | One-color print, stamps, embroidery | Indigo | Indigo | Indigo | Indigo |
| `mono-white` | Single-color on dark or on photos | White | White | White | White |

### Rules
- **Clear space:** keep empty space around the logo equal to the **height of the sun** on every side.
- **Minimum size:** horizontal logo **120 px** wide (30 mm in print); mark alone **16 px** (use the small version below 24 px).
- **Don't:** stretch, rotate, outline, add shadows or gradients, change colors outside the four schemes, put the sun outside the V, place the color version on busy photos (use `mono-white` or add an indigo overlay), or use the old bus logo anywhere.

---

## 3. Colors: Indigo & Sunrise

Indigo comes from West Africa's indigo-dyed cloth tradition. Sunrise is the savannah sunrise. Kente gold is used only as a rare touch.

| Name | Hex | Role |
|---|---|---|
| **Indigo** | `#1B2A5E` | Primary. Headings, nav, dark sections, secondary buttons |
| **Indigo Deep** | `#131E45` | Hero, footer, hover on indigo, **text on Sunrise buttons** |
| Indigo Light | `#34478A` | Hover tints, links on dark |
| **Sunrise** | `#F28A2E` | Signature accent. The sun, primary CTA buttons, highlights |
| Sunrise Hover | `#E07A1F` | Pressed/hover Sunrise |
| **Sunrise Text** | `#A64B12` | Orange **as text** on light backgrounds (eyebrows, links, "AFRICA") |
| Kente Gold | `#E3B23C` | Rare accent on indigo only (eyebrows, icons, badges) |
| **Ivory** | `#F7F2E8` | Page background, text on indigo |
| Sand | `#EFE7D8` | Alternate section background |
| Baobab | `#6E5D4E` | Warm secondary text, captions |
| White | `#FFFFFF` | Cards on ivory |
| Ink | `#1F2640` | Body text |
| Body | `#3E4558` | Paragraph text |
| Muted | `#5B6273` | Muted text, inactive icons |
| Border | `#E6DECF` | Borders, dividers |

### The 60 / 30 / 8 / 2 rule
**60% Ivory** (backgrounds) · **30% Indigo** (text, headers, buttons, dark bands) · **8% Sunrise** (the sun, primary buttons, key highlights) · **2% Gold** (tiny special touches).
Using the colors in these proportions is what makes the brand look premium. Don't use them in equal amounts.

### Accessibility rules (WCAG AA)
- **Sunrise buttons use Indigo Deep text, never white.** White on `#F28A2E` is 2.5:1 and fails; Indigo Deep on Sunrise is 6.5:1 and passes.
- **Never use `#F28A2E` or Gold for small text on light backgrounds.** Use Sunrise Text `#A64B12` instead.
- Ivory text on Indigo or Indigo Deep passes for all sizes.
- Body text: Ink or Body on Ivory/White.

### Pan-African colors
Red, gold, green and black are **not** part of the core palette. They may appear as a small accent in heritage campaigns (e.g. Independence Day, Emancipation Day, PANAFEST), never in the logo or UI.

---

## 4. Typography

| Role | Font | Weights | Notes |
|---|---|---|---|
| Display | **Fraunces** | 600 (500 for long titles) | Headings, wordmark, quotes, big numbers. Italic 500 for one emphasised word, e.g. "*thoughtfully*" |
| Body / UI | **Geist** | 400, 500, 600 | Paragraphs, buttons, navigation, forms, eyebrows |

Both are free Google Fonts. On the website, load them with `next/font/google` (`Fraunces`, `Geist`).

**Scale (web):** Hero `clamp(44px, 6vw, 76px)` / 1.02 · H2 `clamp(34px, 4vw, 48px)` / 1.1 · H3 24px / 1.2 · Body large 18px / 1.6 · Body 16px / 1.6 · Small 14px · **Eyebrow** 13px, Geist 600, uppercase, letter-spacing 0.16em.

**One emphasis per headline:** a single word in Fraunces italic, colored Sunrise on dark backgrounds and Indigo (or Sunrise Text) on light ones.

---

## 5. UI building blocks

| Element | Spec |
|---|---|
| **Primary button** | Sunrise bg, Indigo Deep text, Geist 600 16px, padding 15 × 26, pill radius. Hover: Sunrise Hover |
| **Secondary button** | Indigo bg, Ivory text. Hover: Indigo Deep |
| **Outline button** | 1.5px Indigo border, Indigo text (on dark: Ivory at 70% border, Ivory text) |
| **Card** | White on Ivory, 1px Border, radius 18–20px, padding 24–28px; soft shadow optional |
| **Eyebrow** | Sunrise Text on light, Gold on indigo |
| **Icons** | Line icons, 1.8px stroke, round caps (e.g. Lucide). Indigo on light, Gold or Ivory on indigo, Sunrise Text inside icon tiles |
| **Photos** | Real TransVista trip photos. On hero, use an Indigo Deep overlay at 55–70% so text stays readable |
| **Focus ring** | 3px Sunrise outline, 2px offset |
| **Touch targets** | Minimum 44 × 44 px |

---

## 6. Voice

Warm, clear, confident. Short sentences. Talk to one person ("your trip"). Promise only what we deliver: *one clear proposal within 48 hours*, *vetted partners*, *one clear price before you pay*.
Use "Akwaaba" (welcome) as a warm Ghanaian touch, sparingly. As we expand, use the welcome word of each country.

---

## 7. Before launch (not code)

- Run a reverse image search (Google Lens, TinEye) and a **WIPO Global Brand Database** image search on the mark.
- Have a trademark lawyer search and register the logo and name with Ghana's Registrar-General's Department, and ask about protection in the US, UK and EU.
- Optionally have a professional designer do a final refinement pass on the vector files.
