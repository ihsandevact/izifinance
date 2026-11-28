# Implementation Plan: izifinance MVP

Source spec: one-pager izifinance hasil sesi idea-refine (belum disimpan sebagai file; ringkasannya ada di bagian "Ringkasan Spec" di bawah).

## Overview

izifinance adalah aplikasi Android untuk pasangan dengan dompet gabung. Suami dan istri melaporkan pengeluaran di **satu ruang chat keluarga** dengan bahasa sehari-hari atau foto struk. Asisten AI mencatatnya dengan rapi (nominal, kategori, dompet). Di atas data itu ada **ritual gajian** (sisihkan tabungan duluan), angka **Jatah Harian** (aman belanja hari ini), dan **laporan bulanan** yang menunjukkan kebocoran terbesar. Ada juga landing page web dengan daftar tunggu.

## Ringkasan Spec

- **Tujuan pengguna:** Lihat (uang ke mana) → Sadar (bocor di mana) → Sisa (ada tabungan).
- **Masuk MVP:** akun; keluarga berisi 2 anggota; chat dengan AI (bahasa bebas, banyak transaksi per pesan, koreksi); foto struk (1 struk = 1 transaksi); pertanyaan lewat chat; dompet dan transfer; kategori bawaan; ritual gajian dan pengingat pindah tabungan; Jatah Harian dan widget Android; daftar transaksi yang bisa diedit; laporan akhir bulan; landing page dengan daftar tunggu.
- **Tidak dikerjakan:** baca notifikasi bank (v2), rilis iOS, bot WhatsApp, open banking, memindahkan uang otomatis, pemecahan struk per item, investasi/utang/cicilan, lebih dari 2 anggota, grafik rumit.
- **Model bisnis:** freemium (batas AI dan struk di paket gratis).

## Architecture Decisions

- **Mobile: React Native + Expo (TypeScript, expo-router).** Satu kode untuk Android sekarang dan iOS nanti. Widget Android butuh *development build* (bukan Expo Go) dan library `react-native-android-widget`.
- **Backend: Supabase.** Postgres untuk data keuangan (laporan butuh query relasional), Auth, Realtime untuk sinkronisasi dua HP, Storage privat untuk foto struk, dan Edge Functions (Deno/TS) untuk memanggil AI.
- **Keamanan data per keluarga lewat Row Level Security (RLS).** Setiap tabel punya `household_id`, dan kebijakan RLS hanya mengizinkan anggota keluarga itu. Ini diuji dengan pgTAP (`supabase test db`).
- **AI: Claude Haiku (`claude-haiku-5-5`), hanya dipanggil dari Edge Function.** API key tidak pernah ada di aplikasi. Output terstruktur lewat *tool use* (JSON skema transaksi) supaya bisa divalidasi. Setiap panggilan mencatat token yang dipakai ke tabel `ai_usage`, untuk menguji asumsi biaya dan dasar kuota freemium.
- **Alur chat:** aplikasi menyimpan pesan → memanggil Edge Function `chat` → function memparsing pesan, menyimpan transaksi, lalu menulis balasan izi sebagai pesan baru → kedua HP menerima balasan lewat Realtime.
- **Jatah Harian adalah fungsi murni** di aplikasi (input: anggaran hidup, pengeluaran sejak gajian, tanggal), sehingga mudah diuji unit.
- **Landing page: Astro statis.** Form daftar tunggu langsung insert ke tabel Supabase `waitlist` (RLS: insert saja, tanpa select).
- **Struktur repo (tanpa monorepo tooling):** `apps/mobile`, `apps/landing`, `supabase/` (migrations, functions, tests). Tipe database di-generate dengan `supabase gen types`.

## Dependency Graph

```
Scaffold repo (T1)
 ├── Spike AI chat (T2) ──┐
 ├── Spike AI struk (T3) ─┤  → Checkpoint A: lanjut/ubah pendekatan
 │                        │
 └── Auth (T4)
      └── Keluarga + undang pasangan (T5)
           └── Dompet & kategori (T6)       → Checkpoint B
                └── Chat real-time (T7)
                     └── Chat → transaksi (T8) ← T2
                          ├── Daftar transaksi + edit (T9)
                          │    └── Koreksi lewat chat (T10)
                          ├── Foto struk di chat (T11) ← T3
                          └── Pemasukan & transfer (T12)   → Checkpoint C (dogfood)
                               └── Ritual gajian (T13)
                                    └── Jatah Harian (T14)
                                         └── Widget Android (T15)
                               ├── Tanya lewat chat (T16)
                               └── Laporan bulanan (T17)     → Checkpoint D
Landing page + waitlist (T18)  ← hanya butuh T1, bisa paralel kapan saja
Kuota freemium (T19) ← T8, T11
Rilis internal Play Store (T20) ← semua            → Checkpoint E
```

## Task List

Detail setiap task (kriteria penerimaan, verifikasi, file) ada di `tasks/todo.md`.

### Phase 0: Fondasi dan uji risiko terbesar
- [ ] T1: Scaffold repo (Expo, Supabase, Astro)
- [ ] T2: Spike parser chat dengan Claude Haiku + eval akurasi
- [ ] T3: Spike pembaca struk + eval akurasi

### Checkpoint A: Pendekatan AI layak?
- [ ] Akurasi chat ≥ 90%, struk ≥ 85% total benar
- [ ] Biaya per pesan dan per struk tercatat, proyeksi biaya per keluarga per bulan masuk akal
- [ ] Review bersama sebelum lanjut

### Phase 1: Akun dan keluarga
- [ ] T4: Pengguna bisa daftar dan masuk
- [ ] T5: Pengguna bisa membuat keluarga dan mengundang pasangan
- [ ] T6: Keluarga punya dompet dan kategori bawaan yang bisa diatur

### Checkpoint B: Dua HP, satu keluarga
- [ ] Dua akun di dua HP tergabung ke keluarga yang sama
- [ ] Tes RLS: akun di luar keluarga tidak bisa membaca data apa pun

### Phase 2: Inti pencatatan
- [ ] T7: Chat keluarga real-time (tanpa AI)
- [ ] T8: Pesan chat menjadi transaksi
- [ ] T9: Daftar transaksi yang bisa diedit dan dihapus
- [ ] T10: Koreksi transaksi lewat chat
- [ ] T11: Foto struk di chat menjadi transaksi
- [ ] T12: Pemasukan dan transfer antar dompet

### Checkpoint C: Dogfood keluarga sendiri 1–2 minggu
- [ ] Semua tes lulus, build Android jalan
- [ ] Anda dan pasangan memakai aplikasi setiap hari
- [ ] Ukur: berapa persen pengeluaran yang dilaporkan, berapa koreksi yang dibutuhkan

### Phase 3: Fitur yang mengubah perilaku
- [ ] T13: Ritual gajian (tabungan duluan + anggaran per kategori)
- [ ] T14: Jatah Harian di layar utama
- [ ] T15: Widget Android Jatah Harian
- [ ] T16: Bertanya lewat chat
- [ ] T17: Laporan akhir bulan dan kebocoran terbesar

### Checkpoint D: Satu siklus gajian penuh
- [ ] Satu bulan dari gajian ke gajian berjalan dengan semua fitur
- [ ] Bandingkan sisa uang dengan bulan-bulan sebelumnya

### Phase 4: Siap rilis
- [ ] T18: Landing page dan daftar tunggu
- [ ] T19: Kuota paket gratis
- [ ] T20: Rilis internal testing di Play Store

### Checkpoint E: Siap diuji 3–5 pasangan lain
- [ ] Semua kriteria penerimaan terpenuhi
- [ ] Kebijakan privasi dan formulir Data Safety Play Store selesai

## Parallelization

- **Bisa paralel:** T18 (landing) kapan saja setelah T1. T2 dan T3 saling bebas. T16 dan T17 saling bebas setelah T12.
- **Harus berurutan:** migrasi database (T4 → T5 → T6 → T7 → T8 → T12 → T13). Jangan jalankan dua task yang menulis migrasi sekaligus.

## Risks and Mitigations

| Risiko | Dampak | Mitigasi |
|---|---|---|
| AI salah membaca bahasa sehari-hari (goceng, ceban, 1,5jt) | Tinggi | Dikerjakan paling awal (T2) dengan eval dari pesan asli. Setiap pencatatan selalu menampilkan konfirmasi dan bisa dikoreksi. |
| Biaya AI per pengguna terlalu mahal untuk freemium | Tinggi | Catat token di `ai_usage` sejak T2. Opsi berikutnya: parser regex untuk pola sederhana sebelum memanggil AI. |
| Struk termal pudar atau foto miring | Sedang | Struk selalu jadi draf yang dikonfirmasi. Jika gagal, izi meminta nominal lewat chat. |
| Kebocoran data antar keluarga | Tinggi | RLS di setiap tabel, diuji pgTAP di setiap task yang menambah tabel. Bucket struk privat dengan path per `household_id`. |
| Widget Android sulit di Expo | Sedang | Diisolasi di T15. Jika gagal, Jatah Harian tetap ada di layar utama. |
| Top-up GoPay dihitung sebagai belanja | Sedang | Tipe transaksi `transfer` terpisah (T12) dan tidak masuk total pengeluaran. |
| Kepatuhan UU PDP dan kebijakan Play Store untuk data keuangan | Sedang | Kebijakan privasi, hapus akun, dan Data Safety di T20. |

## Perkiraan Biaya

Perkiraan, bukan hasil ukur. Angka nyata diambil dari tabel `ai_usage` di Checkpoint A dan C. Kurs diasumsikan Rp 16.500 per USD.

### Development sampai testing (hampir semua gratis)

| Bagian | Biaya | Catatan |
|---|---|---|
| Expo | Gratis | Build APK lokal gratis; EAS Build punya kuota gratis bulanan |
| Supabase | Gratis | Development lokal lewat `supabase start` (Docker); paket gratis cloud di-*pause* jika tidak dipakai seminggu; email OTP bawaan dibatasi beberapa email per jam |
| Landing (Astro) | Gratis | Cloudflare Pages / Vercel / Netlify; domain sendiri opsional |
| Claude Haiku 5.5 | ≈ USD 5 saldo awal | Eval T2–T3 sekitar 20 kali < USD 1; dogfood 2 minggu < USD 0,10. Pasang batas pengeluaran bulanan di Anthropic Console |
| Google Play Console | USD 25 sekali bayar | Baru dibutuhkan di T20; sebelumnya APK dipasang langsung ke HP |

### Biaya AI per pemakaian (Claude Haiku 5.5: USD 0,10 input / USD 0,50 output per 1 juta token)

| Aktivitas | Token kira-kira | Biaya |
|---|---|---|
| 1 pesan chat | ~1.600 input, ~350 output | ≈ Rp 6 |
| 1 foto struk | ~3.100 input (termasuk gambar ~1.000–1.600), ~400 output | ≈ Rp 8–9 |
| 1 keluarga per bulan (10 pesan/hari, 1 struk/hari) | | ≈ Rp 2.100; dengan margin 3× ≈ Rp 6.500 |

### Konsekuensi untuk desain

- **Thinking Haiku 5.5 aktif secara bawaan dan ditagih sebagai output.** Untuk parsing chat dan struk, set effort `low` atau matikan thinking (di T2–T3).
- **AI bukan biaya terbesar saat publik.** Server Supabase (paket Pro sekitar USD 25/bulan, cek ulang harganya) lebih besar. Kuota paket gratis (T19) cukup longgar, fungsinya mencegah penyalahgunaan, bukan menutup biaya AI.
- **Harga langganan bisa rendah** (misalnya Rp 15–25 ribu/bulan) dengan margin sehat.

## Open Questions

- **Metode login:** email OTP saja, atau juga Google Sign-In? (Rencana ini memakai email OTP sebagai yang paling sederhana.)
- **Batas paket gratis:** berapa struk dan pesan AI per bulan? Ditentukan dari data biaya di Checkpoint A dan C.
- **Pembayaran langganan (Google Play Billing)** tidak ada di rencana ini. Masuk setelah MVP terbukti dipakai.
- **Pemasukan tidak rutin** (freelance, bonus, THR): bagaimana Jatah Harian menyesuaikan?
- **Transaksi pribadi** yang tidak terlihat pasangan: perlu atau tidak?
- **Dana cadangan** (kondangan, sekolah, Lebaran): MVP atau v2?
