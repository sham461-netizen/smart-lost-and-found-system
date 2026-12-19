# Smart Lost & Found System — نظام المفقودات والوثائق الذكي

A fully bilingual (Arabic RTL / English LTR) web application for reuniting Egyptian citizens
with their lost official documents — passports, national IDs, and driving licenses — through
a privacy-first, weighted smart-matching workflow with verified claims, secure chat, and
OTP-confirmed physical handovers.

Built with **React 18 + TypeScript + Vite + Tailwind CSS + Lucide Icons**. All data persists
in the browser via `localStorage` (zero-config — no backend needed to demo).

---

## Design Language

| Token | Value | Usage |
|---|---|---|
| Warm Off-White | `#FAF7F2` | App background |
| Card White | `#FFFFFF` with `#E8E0D5` border | Cards & panels |
| Deep Royal Burgundy | `#6B1D2F` | Headers, primary buttons, stamps |
| Ultra-Dark Wine Charcoal | `#2D0A12` | Body text |
| Antique Gold | `#C59B27` | Match badges, trust awards |

Fonts: **IBM Plex Sans Arabic** (RTL) and **Plus Jakarta Sans** (LTR), swapped automatically
with the document direction.

---

## Features

### Bilingual Engine
- Top-navbar toggle (`العربية | EN`) instantly translates all UI text **and** mock data.
- Flips `dir="rtl" / dir="ltr"` on the root element; layouts mirror via logical properties.
- Arabic text normalization in the matcher (`أ→ا`, `ة→ه`, `ى→ي`) so names match across scripts.

### Reports + AI Privacy Redaction Studio
- Report **Lost** or **Found** documents: type, holder name, last-4 digits, city, date,
  hidden security question/answer, notes, and image upload.
- Interactive HTML5-Canvas studio: an automatic blur box is pre-placed over the sensitive
  region; users drag to add, adjust, or clear redaction boxes.
- Saving exports a JPEG with blur baked into the pixels and stamped **“AI PRIVACY PROTECTED”**.

### Weighted Smart Matching Engine (`src/services/matchingEngine.ts`)
Runs automatically upon every report submission. Score is 0–100:

| Factor | Weight |
|---|---|
| Document type | 40% |
| Holder name (token similarity) | 30% |
| City | 20% |
| Last 4 digits | 10% |

Matches ≥ 50% trigger a **gold Match Alert banner**, a notification-bell entry with unread
count, and are logged for admin analytics.

### Claim → Secure Chat → Handover OTP
1. A claimant answers the finder's **hidden security question**.
2. A correct answer verifies identity, records a claim, and unlocks the **internal Secure Chat**.
3. When the reporter approves, a **4-digit Handover OTP** is generated and shown to the reporter.
4. Entering the correct OTP at the physical meeting sets the case to **Resolved** and awards
   **+50 Civic Trust Points** to both sides, feeding badges and the leaderboard.

### Views
- **Bento-Grid listings** — live search + type/city/status filters, wide featured tiles.
- **City Hotspot Map** — stylized Egypt with proportional, pulsing bubbles per city.
- **Civic Leaderboard** — ranked users with badge tiers (Helping Hand / Doc Guardian / Civic Hero).
- **Admin Analytics & Moderation** — KPI tiles, per-city/per-type bar charts, and a moderation
  queue to remove reports.

### Auth & Demo Mode
- Demo accounts: `user / user123` and `admin / admin123` (sign-in dropdown in the navbar).
- One-click **Demo Admin Mode** toggle unlocks the admin dashboard instantly; includes a
  reset-to-seed action.

---

## Project Structure

```
src/
├── App.tsx                       # App shell, view routing, match-alert banner
├── components/
│   ├── Navbar.tsx                # Nav, language toggle, bell, auth, pills
│   ├── BentoGrid.tsx             # Searchable/filterable bento listings
│   ├── ReportForm.tsx            # Report form + Canvas Redaction Studio
│   ├── DetailView.tsx            # Claim verification, secure chat, OTP handover
│   ├── CityMap.tsx               # Interactive city hotspot map
│   ├── Leaderboard.tsx           # Civic trust ranking
│   └── AdminDashboard.tsx        # KPIs, charts, moderation
├── context/
│   └── LanguageContext.tsx       # Bilingual t()/ts() + dir management
├── i18n/
│   └── index.ts                  # Full AR/EN dictionary
├── services/
│   ├── matchingEngine.ts         # Weighted 0–100 matching (JSDoc-documented)
│   ├── store.ts                  # localStorage store (useSyncExternalStore)
│   └── seed.ts                   # 8 realistic Egyptian document records
└── types.ts                      # Shared domain types
```

## Getting Started

```bash
npm install
npm run dev      # start the dev server
npm run build    # production build
npm run typecheck
```

## Academic Notes

- Code is organized by cohesion (`components` / `services` / `i18n` / `context`) with JSDoc
  headers on every module for code defense.
- Persistence is deterministic: state seeds itself on first load and survives refreshes;
  corrupted or absent storage degrades gracefully to in-memory operation.
- The matching engine is a pure module — trivially unit-testable and swappable.
