# Bimbelku Management System

Aplikasi Next.js App Router/TypeScript yang memigrasikan prototipe Node.js/SQLite lama ke Prisma ORM dan Neon PostgreSQL. Runtime Node.js/SQLite lama sudah dibersihkan; importer SQLite satu kali tetap tersedia untuk memindahkan data lama.

## Hasil audit utama

- Aktor: Super Admin, Admin, Tentor, Murid, dan Orang Tua/Wali.
- Fitur lama dipetakan dari data demo, halaman bersama, controller, dan route lama:
  login/setup/registrasi, dashboard per aktor, murid, tentor, kelas SD/SMP, jadwal, absensi, tryout/nilai, SPP/tagihan, tunai/transfer/bukti, verifikasi, diskon keluarga, intensif Januari–April, honor, pemasukan/pengeluaran, laporan, pengaturan, audit, dan pembatasan role.
- Admin dapat membuat akun login yang terhubung ke profil tentor, mengubah username/kata sandi/status akun, dan menangguhkan sesi lama saat akun diubah. Akun tentor hanya membaca jadwal dan murid sesuai penugasannya.
- Admin dapat membuat akun Orang Tua/Wali yang terhubung ke keluarga; satu akun dapat melihat beberapa anak dalam keluarga yang sama. Portal menyediakan ringkasan, profil anak, jadwal dan kelas pengganti, absensi, nilai, tagihan/pembayaran, laporan, pengumuman, serta kontak bimbel.
- Super Admin dapat membuat, mengubah, menonaktifkan, dan menghapus akun Admin. Penghapusan akun mempertahankan jejak audit dengan mengosongkan relasi aktor, bukan menghapus catatan audit.
- Admin/Super Admin dapat mengelola pengumuman; Super Admin dapat mengatur kontak bimbel.
- Aturan yang dipertahankan: murid dan Orang Tua/Wali hanya dapat memakai data milik sendiri/keluarganya; tentor dibatasi pada jadwal penugasan; Admin dan Super Admin dipisahkan dengan pengaturan penuh hanya pada Super Admin; password minimum 12 karakter.

## Struktur

MVC dipisahkan sebagai berikut:

- `src/app`: App Router, layout per aktor, view, dan Route Handlers.
- `src/components`: komponen layout, dashboard, form, tabel, dan UI.
- `src/views`: komponen view server.
- `src/controllers`: proses autentikasi dan pemrosesan request.
- `src/models`: query Prisma dan akses data.
- `src/services`: logika domain lintas fitur.
- `src/lib`: Prisma, session, autentikasi, utilitas.
- `src/types`: tipe TypeScript bersama.
- `src/middleware.ts`: pembatasan halaman dasar.
- `prisma/schema.prisma`: schema PostgreSQL.
- `prisma/seed.ts`: data demo dan akun awal.
- `public`: aset statis.

## Instalasi lokal

1. Pasang Node.js 22.5 atau lebih baru.
2. Di folder proyek jalankan:
   `npm install`
3. Salin `.env.example` menjadi `.env`.
4. Isi `DATABASE_URL` dan `DIRECT_URL` dari Neon.
5. Isi variabel `SEED_*_PASSWORD` yang diwajibkan dengan kata sandi demo yang kuat. `SEED_PARENT_PASSWORD` opsional dan hanya membuat akun demo jika data keluarga tersedia.
6. Terapkan migrasi yang tersedia dan seed:
   `npm run prisma:deploy`
   `npm run prisma:seed`
7. Jalankan:
   `npm run dev`
8. Buka `http://localhost:3000`.

Kata sandi disimpan memakai bcrypt. Session disimpan di PostgreSQL dan dikirim sebagai cookie HttpOnly, Secure pada produksi, SameSite=Strict.

Untuk mengganti kata sandi akun dari komputer lokal, jalankan `.\scripts\reset-password.ps1`. Skrip meminta username serta kata sandi baru secara interaktif, memperbarui hash password melalui Prisma, dan mencabut sesi aktif akun tanpa mengubah statusnya.

## Konfigurasi Neon

1. Buat project dan database PostgreSQL gratis di Neon.
2. Gunakan pooled connection untuk `DATABASE_URL`.
3. Gunakan direct connection untuk `DIRECT_URL`, biasanya diperlukan oleh Prisma migrate.
4. Tambahkan `?sslmode=require` pada koneksi.
5. Jangan commit `.env` atau connection string.

Contoh yang dapat dipakai:

```env
DATABASE_URL="postgresql://USER:PASSWORD@POOL_HOST/neondb?sslmode=require"
DIRECT_URL="postgresql://USER:PASSWORD@DIRECT_HOST/neondb?sslmode=require"
```

## Migrasi data lama

Untuk memindahkan database SQLite lama langsung ke Neon, isi `DATABASE_URL` dan `DIRECT_URL`, pastikan migrasi Prisma sudah diterapkan, lalu jalankan:

```powershell
npm run prisma:deploy
npm run migrate:sqlite
```

Importer membaca file lama di `%LOCALAPPDATA%\Bimbelku\bimbel.sqlite` tanpa menghapus atau mengubahnya. Lokasi alternatif dapat diberikan sebagai argumen:

```powershell
npm run migrate:sqlite -- C:\path\to\bimbel.sqlite
```

Proses menggunakan upsert agar dapat dijalankan ulang dan memverifikasi jumlah data setelah impor. Password scrypt lama tetap dapat diverifikasi ketika login, lalu ditingkatkan ke bcrypt setelah login berhasil. Simpan salinan SQLite sampai verifikasi manual selesai.

Untuk mengimpor JSON lama dengan format terbatas yang dikenali importer, gunakan:

```powershell
npm run migrate:backup -- C:\path\to\cadangan-bimbelku.json
```

Importer JSON hanya menangani pengaturan dan murid dasar; importer ini bukan pemulihan database penuh dan tidak menghasilkan file cadangan. Fitur ekspor serta pemulihan cadangan lengkap dari UI belum tersedia. Tidak ada ketergantungan SQLite pada runtime Next.js.

## Build dan deployment Vercel

```powershell
npm run build
npm start
```

Di Vercel:

1. Impor repository GitHub.
2. Pilih framework Next.js.
3. Tambahkan `DATABASE_URL`, `DIRECT_URL`, dan `SESSION_SECRET`.
4. Build menggunakan `npm run build`.
5. Jalankan migration dari terminal lokal atau CI:
   `npm run prisma:deploy`

Contoh akun awal dibuat oleh seed dan username demo adalah `owner`, `admin`, `tentor`, dan `murid`. Kata sandi masing-masing hanya diambil dari variabel `SEED_*_PASSWORD` pada environment saat seed dijalankan. Akun Orang Tua/Wali opsional dapat dibuat dengan `SEED_PARENT_PASSWORD` jika keluarga demo tersedia, atau dibuat Admin dari halaman data murid untuk keluarga aktual.

## Pengujian

- `npx prisma validate`: schema valid.
- `npx prisma migrate status`: semua migrasi database up to date.
- `npx tsc --noEmit`: pemeriksaan TypeScript.
- `npm run build`: generate Prisma Client dan production build.
- Smoke test lokal: `/api/health` merespons `{"ok":true,"database":"Neon PostgreSQL"}`, `/login` merespons HTTP 200, dan `/api/students` tanpa sesi merespons HTTP 401.
- Impor SQLite diverifikasi dengan hitungan data sumber dan tujuan. Dataset yang diimpor mencakup 12 murid, 6 tentor, 10 jadwal, 15 pendaftaran kelas, 13 tagihan, 11 pembayaran, dan 10 akun.
- Pengujian alur masuk untuk setiap role dan operasi perubahan data memerlukan sesi akun demo; jangan menganggapnya sebagai pengujian end-to-end yang sudah dijalankan.
- Login setiap role lalu pastikan redirect dan menu sesuai role.
- Murid: hanya profil/tagihan/nilai/jadwal miliknya.
- Tentor: hanya jadwal dan murid pada penugasannya.
- Orang Tua/Wali: hanya data anak-anak dengan `familyId` yang terhubung, termasuk laporan cetak.
- Admin: semua operasi operasional, tanpa pengaturan sistem.
- Super Admin: seluruh menu dan pengaturan, termasuk pengelolaan akun Admin.
- Portal saat ini membentuk notifikasi dari pengumuman, tagihan, pembayaran, absensi, perubahan jadwal, dan tryout; status baca notifikasi belum disimpan.
- Ekspor dan pemulihan cadangan database lengkap belum diimplementasikan; `migrate:backup` hanya mengimpor subset data JSON legacy.
