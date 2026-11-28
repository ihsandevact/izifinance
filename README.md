# izifinance

Aplikasi pencatat keuangan keluarga lewat chat. Rencana dan daftar task ada di `tasks/plan.md` dan `tasks/todo.md`.

## Struktur

- `apps/mobile`: aplikasi Android (Expo, React Native, TypeScript). Layar ada di `src/app/`.
- `apps/landing`: landing page (Astro).
- `supabase/`: database, migrasi, Edge Functions, dan tes.

## Persiapan

Butuh Node.js dan Docker Desktop (untuk Supabase lokal).

```bash
npm install
cd apps/mobile && npm install
cd apps/landing && npm install
```

## Perintah

| Bagian | Perintah | Dijalankan dari |
|---|---|---|
| Supabase lokal | `npx supabase start` / `npx supabase stop` | root |
| Aplikasi mobile | `npm start` lalu scan QR dengan Expo Go | `apps/mobile` |
| Cek mobile | `npm run typecheck && npm test && npx expo lint` | `apps/mobile` |
| Landing (dev) | `npm run dev` | `apps/landing` |
| Landing (build) | `npm run build` | `apps/landing` |
