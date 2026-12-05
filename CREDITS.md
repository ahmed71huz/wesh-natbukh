# Credits

## No third-party assets are bundled

This project ships no icon files, no photos, no CDN links and no icon font. Nothing from outside the project is
copied into the app, so no licence attribution is required and no visible credit appears in the app.

## Emoji

Food and allergen icons are emoji characters stored as text in the data files. They are drawn at runtime by the
user's own operating-system emoji font. Nothing is bundled, and the pictures look different on each system
(Apple, Google, Microsoft, Samsung). Only emoji of Unicode Emoji 12.0 or older are used (see `scripts/emoji-allowlist.json`).

## Own work

Everything below was drawn or written for this project and is released under CC0 (public domain):

- The equipment SVG glyphs in `src/components/glyphs.tsx` (air fryer, oven, microwave, pot, pan).
- The interface glyphs in `src/components/UiIcons.tsx` (back, plus, minus, check).
- `public/favicon.svg`.
- `public/robots.txt` (plain text, no creative content).

## Fonts

System fonts only: `system-ui, -apple-system, "Segoe UI", Tahoma, "Noto Naskh Arabic", "Noto Sans Arabic", Arial, sans-serif`.
No font file is bundled or downloaded.

## No supermarket names or logos

The app never shows a supermarket name or logo. Prices are approximate general values; no store is named. Some are still marked as samples.
