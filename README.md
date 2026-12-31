# ArcBoard

**See the Year, You're Building.**  
ArcBoard turns your 2027 goals into clean pinboards, scrapbooks, mood walls, and gallery frames sized for your phone lock screen, laptop wallpaper, social posts, and landscape room prints.

Live app: **[arcboard.archid.tech](https://arcboard.archid.tech/)**

---

## Features

- **4 Board Layouts (switch anytime without losing goals)**
  - **Pinboard** — tactile drafting grid with pushpins, polaroids, boarding passes, race bibs, plaques, and notes
  - **Scrapbook** — torn paper edges, masking tape strips, tilted polaroids, and cut-paper lettering
  - **Mood Wall** — edge-to-edge editorial mosaic combining photos, custom reminders, and bold single-word tiles
  - **Gallery Frame** — warm framed wall collage with a serif centerpiece year card and calm word cards
- **8 Studio Surfaces** — Gallery White, Charcoal Grid, Obsidian Grid, Cutting Mat, Warm Linen, Walnut Cork, Terracotta Grid, and Oxblood Leather
- **Realistic Card Styles & Auto Photo Search** — Cut-out, Polaroid, Poster, Boarding Pass, Race Bib, Plaque, and Note cards with in-browser subject cutout and auto-fetched web imagery
- **Free-Roam Phone & Laptop Arrangement** — arrange cards freely around the lock screen clock zone with safe corner padding, resize, rotate, reorder layers, and undo/redo
- **Blur Now, Reveal Later** — destructive pixel downscale before applying **Paint Smear**, **Frosted Glass**, or **Pixel** overlays (`1:1`, `4:5`, `9:16`) plus `.ics` calendar reveal reminders
- **No-Login Saved Pins Vault** — every visit opens a fresh canvas with an unsaved-changes reload warning, while text-only pins persist privately in browser storage (`localStorage` + 1-year cookie backup) so returning users can restore goals anytime
- **One-Time Dodo Payments Checkout** — Starter access plus one-time unlocks verified server-side via Dodo Payments and signed `HttpOnly` cookies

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

## Pricing Model

| Tier | Price | Includes |
| --- | --- | --- |
| **Starter** | `$0` | Pinboard (`Gallery White` & `Charcoal Grid`), up to **2 HD downloads**, live preview of all 4 layouts & 8 surfaces |
| **Full Access (2027)** | `$2.99` one-time | Unlocks **all 4 layouts**, **all 8 studio surfaces**, **unlimited exports**, and **Google sign-in sync** so returning buyers keep access permanently |

---

## Tech Stack

- **Frontend:** React 19, TypeScript, Vite 8, Tailwind CSS 4, Lucide icons, `jspdf`
- **Backend:** Express (`server.ts`), `tsx` in dev, `dodopayments` SDK, `standardwebhooks`
- **Testing:** Node built-in test runner (`node:test`) via `tsx --test`

---

## Getting Started

```bash
# 1. Install dependencies
bun install
# or: npm install

# 2. Copy environment variables
cp .env.example .env

# 3. Start the dev server (serves Vite + Express API on http://localhost:3000)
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

## Dodo Payments Setup

Configure these server-side environment variables in your host's Secrets manager (or local `.env`, never commit real keys):

```env
APP_URL="https://arcboard.archid.tech"
DODO_PAYMENTS_API_KEY="your_api_key"
DODO_PAYMENTS_PRODUCT_ID_BUNDLE="pdt_bundle_299"
DODO_PAYMENTS_WEBHOOK_KEY="whsec_your_secret"
DODO_PAYMENTS_ENV="test_mode"                      # switch to "live_mode" for production
```

### Webhook Endpoint

Point your Dodo Payments webhook to:

```text
POST https://<your-domain>/api/webhooks/dodo
```

All webhook payloads are verified using the raw request body via `standardwebhooks`, with bounded in-memory `webhook-id` deduplication.

### API Endpoints

| Method | Path | Purpose |
| --- | --- | --- |
| `GET` | `/api/checkout/config` | Public checkout readiness and plan metadata (never exposes secrets) |
| `GET` | `/api/entitlement` | Verifies the caller's signed `HttpOnly` cookie or bearer token |
| `POST` | `/api/entitlement/sync-account` | Verifies a Firebase Auth ID token and automatically restores past Dodo Payments purchases |
| `POST` | `/api/checkout/dodo` | Creates a Dodo Payments checkout session (`$2.99` one-time) |
| `GET` | `/api/checkout/verify?payment_id=...` | Verifies a completed payment on return and issues a signed cookie |
| `POST` | `/api/license/restore` | Restores a previous purchase using receipt email + Payment ID |
| `POST` | `/api/webhooks/dodo` | Verifies incoming Standard Webhooks events from Dodo Payments |

---

## Privacy

- User-uploaded photos stay inside your browser storage on your device.
- Auto-fetched web images load in browser memory only and clear on refresh.
- The **Saved Pins Vault** stores text-only goal pins locally (`localStorage` + 1-year cookie backup).
- Payment keys, webhook secrets, and product IDs stay strictly on the server.

---

## Project Structure

```text
├── server.ts                  # Express + Vite middleware + Dodo Payments routes
├── index.html                 # Metadata, Open Graph / X Card tags, favicons
├── metadata.json              # App name and description
├── public/                    # Static icons, manifest, and assets
└── src/
    ├── App.tsx                # Main landing page, header, hero, studio, pricing & FAQ
    ├── types.ts               # Core board, goal, layout, and surface types
    ├── data/                  # Presets and starter templates
    ├── components/            # BoardCanvas, PaywallModal, PricingSection, NewYearTicker, etc.
    └── utils/                 # Canvas/PDF/blur exporters, cutouts, layout engine, entitlement & tests
```

---

## Author

Developed by **Ujjwal Subedi** — [@Ujjwal733417](https://x.com/Ujjwal733417)
