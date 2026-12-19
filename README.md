# Smart Lost & Found System — نظام المفقودات والوثائق الذكي

A bilingual (Arabic RTL / English LTR) web app that helps people recover lost official
documents (passports, national IDs, driving licenses, bank cards, certificates...) through
privacy-first reporting, smart matching, a security-question check, secure chat and a
handover OTP.

Built with **React 18 + TypeScript + Vite + Tailwind CSS + Lucide Icons**.
Data is stored in **Supabase** (REST API). Deployed on **Vercel**.

## Features

- **Lost / Found reports** with document type, holder name, last 4 digits, city, date and a
  hidden security question and answer.
- **AI privacy shield**: on image upload, Tesseract.js OCR (Arabic + English) reads the text
  in the browser, blurs every word except the holder's first and last name, and blurs the
  portrait and MRZ zones. The image is stamped "AI PRIVACY SHIELD". If OCR is unavailable,
  the user is warned that only the main zones were blurred.
- **Smart matching** (0–100) between lost and found reports:
  document type 40, holder name 30, city 20, last 4 digits 10. Pairs scoring 85 or more
  are shown as match alerts, and only to the signed-in user who owns one of the two reports.
- **Claim flow**: the claimant answers the security question (normalized exact match) to
  unlock the in-platform chat, then the reporter's 4-digit OTP confirms the physical
  handover and marks the case as resolved.
- **Admin panel**: verify or delete reports, view statistics.
- **Bilingual UI** with automatic RTL/LTR switching and responsive layout.

## Project structure

```
src/
├── App.tsx        # Whole application: UI, Supabase calls, matching, OCR privacy shield
├── main.tsx       # React entry point
├── index.css      # Tailwind layers and shared component classes
└── vite-env.d.ts
```

## Run locally

```bash
npm install
npm run dev        # development server
npm run build      # production build
npm run typecheck
```

## Known limitations (future work)

This project is an academic prototype. Verification logic runs in the browser:

- Security answers and OTPs are stored in the database and loaded by the client. A
  production version should verify them in a server-side function (e.g. a Supabase Edge
  Function) and never send them to the browser.
- Sign-in is a simple client-side profile, and the admin login is a demo credential. A
  production version should use Supabase Auth with roles and Row Level Security (RLS)
  policies so that only admins can edit or delete reports.
- Images are stored as compressed data URLs in the table; a production version should use
  Supabase Storage with private buckets.
