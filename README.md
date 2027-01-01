# ArcBoard

**See the Year, You're Building.**  
ArcBoard turns your 2027 goals into clean pinboards, scrapbooks, mood walls, and gallery frames sized for your phone lock screen, laptop wallpaper, social posts, and landscape room prints.

Live app: **[arcboard.archid.tech](https://arcboard.archid.tech/)**

---

## Features

- **4 Board Layouts (switch anytime without losing goals)**
  - **Pinboard** — tactile drafting grid with pushpins, polaroids, boarding passes, race bibs, plaques, and notes
  - **Scrapbook** — multiple journal paper themes (`Vintage Linen`, `Dark Botanical`, `Sunlit Craft`, `Film Contact`, `Air Mail`, `Midnight Zine`) with torn paper edges, masking tape strips, polaroids, and cut-paper lettering
  - **Mood Wall** — edge-to-edge editorial mosaic combining photos, custom reminders, and bold single-word tiles
  - **Gallery Frame** — warm framed wall collage with a serif centerpiece year card and calm word cards
- **8 Pinboard Surfaces** — Gallery White, Charcoal Grid, Obsidian Grid, Cutting Mat, Warm Linen, Walnut Cork, Terracotta Grid, and Oxblood Leather
- **Realistic Card Styles & Artistic Cut-outs** — Die-cut vinyl stickers, Polaroids, Posters, Boarding Passes, Race Bibs, Plaques, and Note cards with in-browser subject cutout and cycling Auto Photo search
- **Movable Title & Cards** — drag the board title plaque/banner and goal cards freely on both phone and laptop previews while keeping the lock screen clock area clear
- **Blur Now, Reveal Later** — destructive pixel downscale before applying **Paint Smear**, **Frosted Glass**, or **Pixel** overlays (`1:1`, `4:5`, `9:16`) plus `.ics` calendar reveal reminders
- **No-Login Saved Pins Vault** — every visit opens a fresh canvas with an unsaved-changes reload warning, while text-only pins persist privately in browser storage (`localStorage` + 1-year cookie backup) so returning users can restore goals anytime

---

## Export Specs

| Format | Resolution / Size | Type |
| --- | --- | --- |
| Phone Lock Screen | `1206 × 2622 px` | PNG |
| Laptop HD Wallpaper | `2560 × 1440 px` | PNG |
| Blurred Teaser | `1080 × 1080` / `1350` / `1920 px` | PNG |
| Instagram Story | `1080 × 1920 px` | PNG |
| X Post & Carousel | `1200 × 675 px` (single or 2 swipeable slides) | PNG |
| Wall Print Poster | `297 × 210 mm` (A4 landscape) | PDF |

---

## Tech Stack

- **Frontend:** React 19, TypeScript, Vite 8, Tailwind CSS 4, Lucide icons, `react-day-picker`, `date-fns`, `jspdf`
- **Server:** Express (`server.ts`), `tsx` in dev
- **Testing:** Node built-in test runner (`node:test`) via `tsx --test`

---

## Getting Started

```bash
# 1. Install dependencies
npm install

# 2. Copy environment variables
cp .env.example .env

# 3. Start the dev server (http://localhost:3000)
npm run dev
```

### Scripts

| Command | Description |
| --- | --- |
| `npm run dev` | Start development server (`tsx server.ts`) on port `3000` |
| `npm run build` | Build production frontend into `dist/` |
| `npm run start` | Run production Express server (`node server.ts`) |
| `npm run lint` | Type-check the codebase (`tsc --noEmit`) |

### Unit Tests

```bash
npx tsx --test src/utils/*.test.ts
```

---

## Privacy

- User-uploaded photos stay inside your browser storage on your device.
- Auto-fetched web images load in browser memory only and clear on refresh.
- The **Saved Pins Vault** stores text-only goal pins locally (`localStorage` + 1-year cookie backup).

---

## Project Structure

```text
├── server.ts                  # Express + Vite middleware
├── index.html                 # Metadata, Open Graph / X Card tags, favicons
├── metadata.json              # App name and description
├── public/                    # Static icons, manifest, and assets
└── src/
    ├── App.tsx                # Main landing page, header, hero, studio & FAQ
    ├── types.ts               # Core board, goal, layout, scrapbook & surface types
    ├── data/                  # Presets, scrapbook themes & starter templates
    ├── components/            # BoardCanvas, DatePicker, GoalEditorPanel, NewYearTicker, etc.
    └── utils/                 # Canvas/PDF/blur exporters, cutouts, layout engine & tests
```

---

## Author

Developed & Designed by **Ujjwal Subedi** — [@Ujjwal733417](https://x.com/Ujjwal733417)
