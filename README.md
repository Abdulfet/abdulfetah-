# KoraStock Enterprise ERP — v24 Monorepo Architecture

ዘመናዊ፣ በTypeScript የተገነባ፣ ሙሉ-ኦፍላይን (IndexedDB + Workbox PWA) እና ወደ Android / iOS (Capacitor) በቀጥታ የሚታሸግ የብረት መጋዘን ERP መሠረት።

## አወቃቀር (Workspace Structure)

```text
korastock-erp-v24/
├── packages/shared/       # 100% Single Source of Truth (Metal Calc, Canonicalizer, Paste Parser, Scoped Locks, Zod Schemas, Vitest Tests)
├── apps/web/              # Vite + React 18 + TypeScript + Tailwind + Zustand + Dexie IndexedDB + PWA + Capacitor
├── supabase/              # Versioned SQL Migrations + Hardened Sharp-bot Edge Function
└── .github/workflows/     # Automated CI (Typecheck + Vitest + Production Build)
```

## ፈጣን አጀማመር (Quick Start in VS Code)

1. **pnpm ጫን** (Node.js >= 20):
   ```bash
   corepack enable
   pnpm install
   ```
2. **Environment አዘጋጅ**:
   ```bash
   cp .env.example apps/web/.env.local
   ```
   በ `apps/web/.env.local` ውስጥ የStaging ወይም Production Supabase URL እና Publishable Key ያስገቡ።
3. **ራስ-ሰር ሙከራዎችን (Unit Tests) እና Typecheck አስኪድ**:
   ```bash
   pnpm typecheck
   pnpm test
   ```
4. **ልማት ጀምር (Dev Server)**:
   ```bash
   pnpm dev
   ```
5. **Production Build (Cloudflare Pages / Vercel)**:
   ```bash
   pnpm build
   ```
6. **Supabase SQL Migration እና Sharp-bot Deploy**:
   ```bash
   supabase db push
   supabase functions deploy Sharp-bot --no-verify-jwt
   ```
   *(አማራጭ CORS መቆለፊያ: `supabase secrets set ALLOWED_ORIGINS=https://your-domain.pages.dev`)*
7. **Android / iOS Native App (Capacitor)**:
   ```bash
   pnpm --filter @korastock/web exec cap add android
   pnpm mobile:android
   ```
