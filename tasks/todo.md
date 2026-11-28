# izifinance MVP: Task List

Rencana dan keputusan arsitektur ada di `tasks/plan.md`.

Perintah verifikasi yang dipakai (dibuat di T1):
- Mobile: `cd apps/mobile && npm run typecheck && npm test && npx expo lint`
- Database dan RLS: `npx supabase test db` (Supabase CLI dipasang lewat npm di root)
- Edge Functions: `deno test supabase/functions` (Deno belum terpasang; pasang di T2)
- Landing: `cd apps/landing && npm run build`

---

## Phase 0: Fondasi dan uji risiko terbesar

### Task 1: Scaffold repo

**Description:** Siapkan kerangka tiga bagian: aplikasi Expo (TypeScript, expo-router), proyek Supabase lokal, dan landing page Astro. Belum ada fitur apa pun, hanya semua perintah dasar berjalan.

**Acceptance criteria:**
- [ ] `apps/mobile` berjalan di emulator atau HP Android lewat Expo dan menampilkan layar kosong "izifinance"
- [x] `supabase start` berjalan dan Studio lokal bisa dibuka (port 5542x, karena 5432x dipakai proyek lain)
- [x] `apps/landing` bisa di-build menjadi situs statis

**Verification:**
- [x] `npx tsc --noEmit` dan `npx jest` (satu tes contoh) lulus di `apps/mobile`
- [x] `npm run build` lulus di `apps/landing`
- [ ] Manual: aplikasi terbuka di HP Android

**Dependencies:** None

**Files likely touched:** `apps/mobile/*` (hasil `create-expo-app`), `supabase/config.jsonc`, `apps/landing/*` (hasil `create astro`), `.gitignore`, `README.md`

**Estimated scope:** M (sebagian besar file hasil generator)

---

### Task 2: Spike parser chat dengan Claude Haiku

**Description:** Edge Function `parse-expense` menerima teks bebas dan mengembalikan daftar transaksi terstruktur (nominal, deskripsi, kategori, dompet, tanggal, jenis) lewat tool use Claude Haiku. Dibuat juga skrip eval dengan pesan contoh berbahasa Indonesia sehari-hari, untuk mengukur akurasi dan biaya sebelum membangun UI.

**Acceptance criteria:**
- [x] Fixture minimal 60 pesan dengan jawaban benar, termasuk: "goceng", "ceban", "50rb", "1,5jt", beberapa transaksi dalam satu pesan, menyebut dompet ("gopay", "tunai"), tanggal relatif ("kemarin"), dan pesan yang bukan transaksi (65 pesan, masih buatan; tambah pesan asli nanti)
- [x] Output divalidasi dengan skema; output yang tidak valid ditolak, bukan disimpan
- [x] Eval mencetak akurasi nominal, akurasi kategori, dan rata-rata token per pesan (belum dijalankan: menunggu API key)

**Verification:**
- [x] `deno test supabase/functions/parse-expense` lulus (validasi skema, normalisasi angka)
- [ ] Eval: akurasi nominal ≥ 95%, kategori ≥ 85%
- [ ] Manual: panggil function lokal dengan `curl` dan lihat hasilnya

**Dependencies:** T1

**Files likely touched:** `supabase/functions/parse-expense/index.ts`, `supabase/functions/_shared/claude.ts`, `supabase/functions/parse-expense/eval.ts`, `supabase/functions/parse-expense/fixtures.json`, `supabase/functions/parse-expense/index_test.ts`

**Estimated scope:** M

---

### Task 3: Spike pembaca struk

**Description:** Edge Function `parse-receipt` menerima foto struk dan mengembalikan nama toko, total, tanggal, dan kategori yang disarankan. Diuji dengan foto struk asli dari belanja keluarga.

**Acceptance criteria:**
- [ ] Fixture 20–30 foto struk asli (Indomaret, Alfamart, warung, restoran), termasuk yang pudar atau miring
- [ ] Jika total tidak terbaca, function mengembalikan status "tidak yakin", bukan angka tebakan
- [ ] Eval mencetak akurasi total dan rata-rata token per struk

**Verification:**
- [ ] `deno test supabase/functions/parse-receipt` lulus
- [ ] Eval: total benar ≥ 85%
- [ ] Manual: kirim satu foto struk lewat `curl`

**Dependencies:** T1 (memakai `_shared/claude.ts` dari T2 jika sudah ada)

**Files likely touched:** `supabase/functions/parse-receipt/index.ts`, `supabase/functions/parse-receipt/eval.ts`, `supabase/functions/parse-receipt/fixtures/*`, `supabase/functions/parse-receipt/index_test.ts`

**Estimated scope:** M

---

## Checkpoint A: Pendekatan AI layak?
- [ ] Target akurasi T2 dan T3 tercapai, atau sudah diputuskan perbaikannya
- [ ] Proyeksi biaya AI per keluarga per bulan dihitung dari data eval
- [ ] Review bersama sebelum lanjut ke Phase 1

---

## Phase 1: Akun dan keluarga

### Task 4: Pengguna bisa daftar dan masuk

**Description:** Login dengan email OTP lewat Supabase Auth. Tabel `profiles` (nama tampilan) dibuat otomatis untuk pengguna baru. Sesi tersimpan di HP sehingga tidak perlu login ulang.

**Acceptance criteria:**
- [ ] Pengguna memasukkan email, menerima kode, lalu masuk ke aplikasi
- [ ] Pengguna baru diminta mengisi nama tampilan
- [ ] Menutup dan membuka aplikasi tidak meminta login lagi; tombol keluar berfungsi

**Verification:**
- [ ] `supabase test db`: pengguna hanya bisa membaca dan mengubah profilnya sendiri
- [ ] `npx tsc --noEmit` lulus
- [ ] Manual: login di HP dengan email asli (Inbucket lokal untuk kode OTP)

**Dependencies:** T1

**Files likely touched:** `supabase/migrations/*_profiles.sql`, `supabase/tests/profiles_test.sql`, `apps/mobile/src/lib/supabase.ts`, `apps/mobile/src/app/(auth)/login.tsx`, `apps/mobile/src/app/_layout.tsx`

**Estimated scope:** M

---

### Task 5: Pengguna bisa membuat keluarga dan mengundang pasangan

**Description:** Tabel `households` dan `household_members`. Pengguna pertama membuat keluarga dan mendapat kode undangan 6 karakter. Pasangan memasukkan kode itu untuk bergabung. Maksimal 2 anggota.

**Acceptance criteria:**
- [ ] Setelah login, pengguna tanpa keluarga melihat pilihan "Buat keluarga" atau "Gabung dengan kode"
- [ ] Kode yang salah, atau keluarga yang sudah berisi 2 orang, ditolak dengan pesan yang jelas
- [ ] Anggota hanya bisa melihat keluarganya sendiri

**Verification:**
- [ ] `supabase test db`: pengguna di luar keluarga tidak bisa membaca `households` atau `household_members`; anggota ketiga ditolak
- [ ] `npx tsc --noEmit` lulus
- [ ] Manual: dua akun di dua perangkat atau emulator bergabung ke keluarga yang sama

**Dependencies:** T4

**Files likely touched:** `supabase/migrations/*_households.sql`, `supabase/tests/households_test.sql`, `apps/mobile/src/app/(onboarding)/household.tsx`, `apps/mobile/src/lib/household.ts`

**Estimated scope:** M

---

### Task 6: Dompet dan kategori bawaan

**Description:** Tabel `wallets` dan `categories`. Saat keluarga dibuat, otomatis terisi dompet "Tunai" dan 8–10 kategori umum (Makan, Belanja Dapur, Transport, Tagihan, Kebutuhan Rumah, Jajan, Anak, Kesehatan, Hiburan, Lainnya). Layar pengaturan untuk menambah dompet (BCA, GoPay, dan lain-lain) serta mengganti nama kategori.

**Acceptance criteria:**
- [ ] Keluarga baru langsung punya dompet Tunai dan kategori bawaan
- [ ] Pengguna bisa menambah dompet dan mengganti nama kategori, dan pasangan melihat perubahannya
- [ ] Kategori yang sudah dipakai transaksi tidak bisa dihapus, hanya diganti nama

**Verification:**
- [ ] `supabase test db`: seed bawaan terbentuk; RLS per keluarga
- [ ] `npx tsc --noEmit` lulus
- [ ] Manual: tambah dompet GoPay di HP A, lalu terlihat di HP B

**Dependencies:** T5

**Files likely touched:** `supabase/migrations/*_wallets_categories.sql`, `supabase/tests/wallets_categories_test.sql`, `apps/mobile/src/app/settings/wallets.tsx`, `apps/mobile/src/app/settings/categories.tsx`

**Estimated scope:** M

---

## Checkpoint B: Dua HP, satu keluarga
- [ ] Semua tes lulus
- [ ] Dua akun di dua HP tergabung ke keluarga yang sama dan melihat dompet yang sama
- [ ] Tes RLS: akun di luar keluarga tidak bisa membaca data apa pun

---

## Phase 2: Inti pencatatan

### Task 7: Chat keluarga real-time (tanpa AI)

**Description:** Tabel `messages` (pengirim: anggota atau izi). Layar chat sebagai layar utama. Pesan dari satu HP muncul di HP pasangan dalam hitungan detik lewat Supabase Realtime.

**Acceptance criteria:**
- [ ] Pesan terkirim dan tampil berurutan dengan nama pengirim dan jam
- [ ] Pesan dari pasangan muncul tanpa refresh
- [ ] Riwayat chat dimuat bertahap (pagination) saat digulir ke atas

**Verification:**
- [ ] `supabase test db`: RLS `messages` per keluarga; anggota tidak bisa menyamar sebagai izi
- [ ] `npx tsc --noEmit` lulus
- [ ] Manual: chat bolak-balik dari dua HP

**Dependencies:** T5

**Files likely touched:** `supabase/migrations/*_messages.sql`, `supabase/tests/messages_test.sql`, `apps/mobile/src/app/(tabs)/chat.tsx`, `apps/mobile/src/components/MessageBubble.tsx`, `apps/mobile/src/lib/messages.ts`

**Estimated scope:** M

---

### Task 8: Pesan chat menjadi transaksi

**Description:** Tabel `transactions` dan `ai_usage`. Edge Function `chat` dipanggil setelah pesan terkirim: memakai parser dari T2 dengan daftar dompet dan kategori keluarga, menyimpan transaksi yang terhubung ke pesan asal, lalu menulis balasan izi (contoh: "✓ Belanja Dapur · Rp 85.000 · Tunai"). Pesan yang bukan transaksi dibalas singkat tanpa mencatat apa pun.

**Acceptance criteria:**
- [ ] "beli sayur 85rb tunai" menghasilkan satu transaksi dan satu balasan izi yang terlihat di kedua HP
- [ ] Satu pesan dengan beberapa transaksi menghasilkan beberapa transaksi
- [ ] Setiap panggilan AI tercatat di `ai_usage` (token masuk dan keluar, per keluarga)

**Verification:**
- [ ] `deno test supabase/functions/chat` lulus (AI di-mock)
- [ ] `supabase test db`: RLS `transactions`; hanya function (service role) yang menulis pesan izi
- [ ] Manual: kirim 10 pesan dari fixture T2 lewat aplikasi, lalu cek hasilnya di Studio

**Dependencies:** T2, T6, T7

**Files likely touched:** `supabase/migrations/*_transactions.sql`, `supabase/tests/transactions_test.sql`, `supabase/functions/chat/index.ts`, `supabase/functions/chat/index_test.ts`, `apps/mobile/src/lib/messages.ts`

**Estimated scope:** M

---

### Task 9: Daftar transaksi yang bisa diedit dan dihapus

**Description:** Tab "Transaksi": daftar per hari bulan berjalan, dengan total per hari. Tap transaksi untuk mengubah nominal, kategori, dompet, atau tanggal, atau untuk menghapusnya.

**Acceptance criteria:**
- [ ] Daftar menampilkan transaksi bulan berjalan, terbaru di atas, dengan siapa yang mencatat
- [ ] Edit dan hapus langsung terlihat di HP pasangan
- [ ] Nominal tidak bisa nol atau negatif

**Verification:**
- [ ] `npx jest`: format rupiah dan pengelompokan per hari
- [ ] `npx tsc --noEmit` lulus
- [ ] Manual: ubah transaksi di HP A, lalu terlihat di HP B

**Dependencies:** T8

**Files likely touched:** `apps/mobile/src/app/(tabs)/transactions.tsx`, `apps/mobile/src/app/transaction/[id].tsx`, `apps/mobile/src/lib/format.ts`, `apps/mobile/src/lib/format.test.ts`

**Estimated scope:** M

---

### Task 10: Koreksi transaksi lewat chat

**Description:** Pesan seperti "eh itu 58rb bukan 85" atau "hapus yang barusan" mengubah transaksi terakhir yang dicatat dari pesan pengirim yang sama. izi membalas dengan konfirmasi perubahannya.

**Acceptance criteria:**
- [ ] Koreksi nominal dan kategori untuk transaksi terakhir pengirim berhasil
- [ ] "hapus yang barusan" menghapus transaksi terakhir pengirim
- [ ] Jika tidak jelas transaksi mana yang dimaksud, izi bertanya balik, bukan menebak

**Verification:**
- [ ] `deno test supabase/functions/chat` lulus dengan kasus koreksi
- [ ] Eval T2 ditambah 15 kasus koreksi, akurasi ≥ 85%
- [ ] Manual: catat lalu koreksi dari aplikasi

**Dependencies:** T8

**Files likely touched:** `supabase/functions/chat/index.ts`, `supabase/functions/chat/index_test.ts`, `supabase/functions/parse-expense/fixtures.json`

**Estimated scope:** S

---

### Task 11: Foto struk di chat menjadi transaksi

**Description:** Tombol kamera atau galeri di chat. Foto diunggah ke bucket privat `receipts/<household_id>/…`, tampil di chat, lalu diproses oleh parser T3. izi membalas dengan kartu konfirmasi (toko, total, kategori) berisi tombol "Benar" dan "Ubah". Transaksi baru tercatat setelah dikonfirmasi.

**Acceptance criteria:**
- [ ] Foto struk menghasilkan kartu konfirmasi dalam ≤ 10 detik
- [ ] "Benar" mencatat transaksi; "Ubah" membuka formulir dengan isian yang sudah terisi
- [ ] Struk yang tidak terbaca dibalas: izi meminta nominalnya lewat chat

**Verification:**
- [ ] `supabase test db`: kebijakan storage, yaitu anggota keluarga lain tidak bisa membaca foto struk
- [ ] `deno test supabase/functions/chat` lulus untuk alur struk
- [ ] Manual: foto 5 struk asli dari HP

**Dependencies:** T3, T8

**Files likely touched:** `supabase/migrations/*_receipts_storage.sql`, `supabase/functions/chat/index.ts`, `apps/mobile/src/components/ReceiptConfirmCard.tsx`, `apps/mobile/src/app/(tabs)/chat.tsx`, `apps/mobile/src/lib/receipts.ts`

**Estimated scope:** M

---

### Task 12: Pemasukan dan transfer antar dompet

**Description:** Jenis transaksi `income` dan `transfer`. "gaji masuk 8jt ke BCA" tercatat sebagai pemasukan, dan "isi gopay 200rb dari BCA" sebagai transfer. Transfer tidak dihitung sebagai pengeluaran. Saldo per dompet tampil di pengaturan dompet.

**Acceptance criteria:**
- [ ] Pemasukan dan transfer dikenali dari chat dan bisa dipilih di formulir edit
- [ ] Total pengeluaran tidak memasukkan transfer
- [ ] Saldo per dompet = saldo awal + pemasukan − pengeluaran ± transfer

**Verification:**
- [ ] `supabase test db`: fungsi atau view saldo dompet benar untuk data contoh
- [ ] Eval T2 ditambah kasus pemasukan dan transfer
- [ ] Manual: top-up GoPay dari BCA, lalu total pengeluaran tidak berubah

**Dependencies:** T8

**Files likely touched:** `supabase/migrations/*_income_transfer.sql`, `supabase/tests/balances_test.sql`, `supabase/functions/parse-expense/index.ts`, `apps/mobile/src/app/settings/wallets.tsx`

**Estimated scope:** M

---

## Checkpoint C: Dogfood keluarga sendiri 1–2 minggu
- [ ] Semua tes lulus, development build Android terpasang di dua HP
- [ ] Anda dan pasangan mencatat semua pengeluaran lewat aplikasi
- [ ] Catat: persentase pengeluaran yang dilaporkan, jumlah koreksi, dan biaya AI dari `ai_usage`
- [ ] Review bersama: lanjut ke Phase 3 atau perbaiki inti dulu

---

## Phase 3: Fitur yang mengubah perilaku

### Task 13: Ritual gajian

**Description:** Tabel `pay_cycles` dan `budgets`. Pengaturan tanggal gajian. Di hari gajian, aplikasi memandu: konfirmasi pemasukan, tentukan tabungan (dengan pengingat "pindahkan ke rekening terpisah" dan tombol "Sudah dipindah"), lalu bagi sisa uang hidup ke anggaran per kategori.

**Acceptance criteria:**
- [ ] Pengguna bisa mengisi ritual gajian dalam ≤ 2 menit; anggaran bulan lalu jadi isian awal
- [ ] Jumlah tabungan dan status "sudah dipindah" tersimpan per siklus
- [ ] Siklus berjalan dari tanggal gajian ke tanggal gajian berikutnya, bukan per bulan kalender

**Verification:**
- [ ] `supabase test db`: RLS dan batas siklus
- [ ] `npx jest`: perhitungan tanggal siklus (akhir bulan, Februari, tanggal 31)
- [ ] Manual: jalankan ritual gajian dari awal sampai akhir

**Dependencies:** T12

**Files likely touched:** `supabase/migrations/*_pay_cycles_budgets.sql`, `supabase/tests/budgets_test.sql`, `apps/mobile/src/app/payday/index.tsx`, `apps/mobile/src/lib/cycle.ts`, `apps/mobile/src/lib/cycle.test.ts`

**Estimated scope:** M

---

### Task 14: Jatah Harian di layar utama

**Description:** Fungsi murni `dailyAllowance(livingBudget, spentThisCycle, today, nextPayday)` dan kartu besar di atas layar chat: "Aman belanja hari ini Rp X". Angkanya diperbarui saat ada transaksi baru.

**Acceptance criteria:**
- [ ] Angka = (anggaran hidup − pengeluaran siklus ini) ÷ sisa hari sampai gajian, dibulatkan ke bawah ke Rp 1.000
- [ ] Jika sudah minus, tampil pesan yang jelas (misalnya "Lewat Rp 112.000 dari anggaran")
- [ ] Hemat hari ini membuat jatah besok naik

**Verification:**
- [ ] `npx jest src/lib/allowance.test.ts`: hari terakhir siklus, anggaran nol, sudah minus, hari gajian
- [ ] `npx tsc --noEmit` lulus
- [ ] Manual: catat pengeluaran, lalu angka berubah di kedua HP

**Dependencies:** T13

**Files likely touched:** `apps/mobile/src/lib/allowance.ts`, `apps/mobile/src/lib/allowance.test.ts`, `apps/mobile/src/components/AllowanceCard.tsx`, `apps/mobile/src/app/(tabs)/chat.tsx`

**Estimated scope:** S

---

### Task 15: Widget Android Jatah Harian

**Description:** Widget layar utama Android yang menampilkan Jatah Harian, memakai `react-native-android-widget` di development build. Tap widget membuka chat.

**Acceptance criteria:**
- [ ] Widget bisa ditambahkan dari daftar widget Android
- [ ] Angka diperbarui saat aplikasi mencatat transaksi dan secara berkala (≥ setiap 30 menit)
- [ ] Tap widget membuka layar chat

**Verification:**
- [ ] `npx tsc --noEmit` lulus; `eas build --profile development --platform android` berhasil
- [ ] Manual: pasang widget di HP asli, catat pengeluaran, lalu angka di widget berubah

**Dependencies:** T14

**Files likely touched:** `apps/mobile/app.json`, `apps/mobile/src/widgets/AllowanceWidget.tsx`, `apps/mobile/src/widgets/task-handler.ts`, `apps/mobile/eas.json`

**Estimated scope:** M

---

### Task 16: Bertanya lewat chat

**Description:** Function `chat` mengenali pertanyaan ("bulan ini jajan udah berapa?", "sisa anggaran makan?", "jatah hari ini?") dan menjawabnya dari query database, bukan dari tebakan AI. AI hanya memilih jenis pertanyaan dan parameternya.

**Acceptance criteria:**
- [ ] Minimal 4 jenis pertanyaan: total per kategori, sisa anggaran, jatah hari ini, pengeluaran terbesar
- [ ] Angka di jawaban sama dengan angka di layar transaksi dan anggaran
- [ ] Pertanyaan di luar kemampuan dijawab jujur ("belum bisa jawab itu")

**Verification:**
- [ ] `deno test supabase/functions/chat` lulus untuk setiap jenis pertanyaan (AI di-mock)
- [ ] Eval: 20 pertanyaan contoh, jenis yang dikenali benar ≥ 90%
- [ ] Manual: tanya 5 hal dari HP dan cocokkan dengan layar

**Dependencies:** T13

**Files likely touched:** `supabase/functions/chat/index.ts`, `supabase/functions/chat/queries.ts`, `supabase/functions/chat/queries_test.ts`, `supabase/migrations/*_report_views.sql`

**Estimated scope:** M

---

### Task 17: Laporan akhir bulan

**Description:** Layar laporan per siklus gajian: total per kategori dibanding anggaran, 3 kebocoran terbesar dalam kalimat biasa (contoh: "Jajan Rp 840rb, 23 transaksi, 12% gaji"), dan tabungan siklus ini dibanding siklus lalu. Saat siklus berganti, izi mengirim ringkasannya ke chat.

**Acceptance criteria:**
- [ ] Laporan bisa dibuka untuk siklus berjalan dan siklus sebelumnya
- [ ] Kebocoran = kategori dengan selisih terbesar di atas anggaran atau di atas rata-rata siklus lalu
- [ ] Ringkasan otomatis muncul di chat di hari gajian

**Verification:**
- [ ] `supabase test db`: view laporan benar untuk data contoh
- [ ] `npx jest`: pemilihan 3 kebocoran teratas
- [ ] Manual: cek laporan setelah dogfood Checkpoint C

**Dependencies:** T13

**Files likely touched:** `supabase/migrations/*_report_views.sql`, `supabase/tests/reports_test.sql`, `apps/mobile/src/app/(tabs)/report.tsx`, `apps/mobile/src/lib/leaks.ts`, `apps/mobile/src/lib/leaks.test.ts`

**Estimated scope:** M

---

## Checkpoint D: Satu siklus gajian penuh
- [ ] Semua tes lulus
- [ ] Satu siklus dari gajian ke gajian dijalani dengan ritual, Jatah Harian, dan laporan
- [ ] Bandingkan sisa uang dan tabungan dengan bulan-bulan sebelumnya

---

## Phase 4: Siap rilis

### Task 18: Landing page dan daftar tunggu

**Description:** Satu halaman Astro: masalah ("gaji numpang lewat"), cara kerja (chat → Jatah Harian → laporan), tangkapan layar, tombol Play Store (nonaktif sampai rilis), dan form daftar tunggu yang menyimpan email ke tabel `waitlist`. Halaman kebijakan privasi.

**Acceptance criteria:**
- [ ] Halaman nyaman dibaca di HP (lebar 360px) dan desktop
- [ ] Email terdaftar masuk ke `waitlist`; email ganda tidak menghasilkan error yang membingungkan
- [ ] Halaman `/privacy` tersedia

**Verification:**
- [ ] `npm run build` lulus
- [ ] `supabase test db`: `waitlist` hanya bisa insert secara anonim, tidak bisa select
- [ ] Manual: daftar dengan email dari preview lokal

**Dependencies:** T1 (bisa dikerjakan paralel kapan saja)

**Files likely touched:** `apps/landing/src/pages/index.astro`, `apps/landing/src/pages/privacy.astro`, `apps/landing/src/components/WaitlistForm.astro`, `supabase/migrations/*_waitlist.sql`, `supabase/tests/waitlist_test.sql`

**Estimated scope:** M

---

### Task 19: Kuota paket gratis

**Description:** Batas bulanan per keluarga untuk pesan AI dan foto struk, dihitung dari `ai_usage`. Saat batas tercapai, izi menjelaskannya di chat dan pengguna masih bisa mencatat lewat formulir manual. Angka batas disimpan sebagai konstanta di satu tempat.

**Acceptance criteria:**
- [ ] Function `chat` menolak panggilan AI di atas kuota tanpa error teknis
- [ ] Pengguna melihat sisa kuota di pengaturan
- [ ] Formulir tambah transaksi manual tetap berfungsi di atas kuota

**Verification:**
- [ ] `deno test supabase/functions/chat` lulus untuk kasus di bawah dan di atas kuota
- [ ] Manual: set kuota kecil di lokal, lalu habiskan

**Dependencies:** T8, T11

**Files likely touched:** `supabase/functions/chat/quota.ts`, `supabase/functions/chat/quota_test.ts`, `apps/mobile/src/app/settings/index.tsx`, `apps/mobile/src/app/transaction/new.tsx`

**Estimated scope:** M

---

### Task 20: Rilis internal testing di Play Store

**Description:** Build produksi lewat EAS, proyek Supabase produksi, secret `ANTHROPIC_API_KEY` di Edge Functions, fitur hapus akun dan data, lalu unggah ke jalur Internal Testing Google Play beserta Data Safety dan tautan kebijakan privasi.

**Acceptance criteria:**
- [ ] Pengguna bisa menghapus akun dan seluruh data keluarganya dari aplikasi
- [ ] Aplikasi terpasang dari Play Store (internal testing) dan terhubung ke Supabase produksi
- [ ] Formulir Data Safety dan tautan kebijakan privasi terisi

**Verification:**
- [ ] `eas build --profile production --platform android` berhasil
- [ ] `supabase db push` ke produksi berhasil; `supabase test db` lulus di lokal
- [ ] Manual: pasang dari Play Store di dua HP, lalu jalankan alur daftar → keluarga → chat → struk

**Dependencies:** T1–T19

**Files likely touched:** `apps/mobile/eas.json`, `apps/mobile/app.json`, `apps/mobile/src/app/settings/delete-account.tsx`, `supabase/functions/delete-account/index.ts`

**Estimated scope:** M

---

## Checkpoint E: Siap diuji 3–5 pasangan lain
- [ ] Semua kriteria penerimaan terpenuhi
- [ ] Rilis internal terpasang dan berjalan di HP penguji
- [ ] Review bersama: rencana uji pasangan lain dan keputusan kuota/harga
