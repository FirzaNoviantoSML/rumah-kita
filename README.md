# RumahKita · Starter project v0.1.0

Tahap 12 · Sprint 06 · Pengembangan lokal dengan Next.js, NestJS, TypeORM dan PostgreSQL 16.

Mulai dari [laporan Sprint 06](docs/12-development/SPRINT-06.md), [laporan Sprint 05](docs/12-development/SPRINT-05.md) dan [keputusan Product Owner](docs/12-development/DECISIONS.md). Riwayat starter tahap 11 tersedia di [VERIFIKASI.md](VERIFIKASI.md).

Buka folder yang berisi package.json dan pnpm-workspace.yaml di VS Code. Jangan membuka hanya apps/web karena ada paket bersama.

## Jalankan pertama kali

Gunakan Node.js 24, pnpm 11.25.0, dan Docker dengan Compose v2 yang mendukung up --wait. Jalankan Docker Desktop. Jika belum ada pnpm, gunakan npm install -g pnpm@11.25.0. Instalasi paket dan pengambilan image PostgreSQL membutuhkan koneksi internet.

```sh
pnpm install --frozen-lockfile
pnpm run setup
pnpm dev
```

Buka [RumahKita](http://127.0.0.1:3000) setelah kedua layanan siap. Jalankan perintah berikut dari terminal kedua di folder yang sama.

```sh
pnpm smoke
```

Halaman Panduan Keluarga mengambil tiga artikel contoh dari PostgreSQL melalui NestJS. Klik Pilih kegiatan untuk memilih satu aktivitas sementara. Jika API mati, tersedia tombol Coba lagi. Proxy Next.js meneruskan bootstrap, operasi produk aktif Sprint 02–06 dan penyedia uji `/api/v1/mock-idp`. [Daftar penerusan](apps/web/next.config.mjs).

Perintah setup membuat .env dengan sandi acak jika belum ada, memulai container PostgreSQL, menjalankan migrasi TypeORM, menyiapkan login aplikasi terbatas dan menambahkan tiga artikel tanpa mengganti data lama. Docker menjalankan PostgreSQL dan Mailpit lokal. Next.js dan NestJS berjalan di komputer lokal. Telemetri Next.js dinonaktifkan oleh CLI proyek.

**Peningkatan dari tahap 11.** Pertahankan volume dan kredensial lama. Untuk jalur Docker, jalankan kembali `pnpm run setup` sekali. Untuk PostgreSQL lokal ikuti urutan di bawah. `pnpm env:init` menambahkan `RK_APP_USER` dan `RK_APP_PASSWORD` yang berbeda dari kredensial migrasi jika keduanya belum ada. Bila hanya satu tersedia, proses berhenti agar kredensial yang ada dapat dipertahankan. Migrasi 002 menambahkan view `rk.demo_guides`. Migrasi 003 menambahkan tabel verifikasi email dan fungsi sesi. Migrasi 004 menambahkan pemulihan kata sandi, transaksi OAuth, metadata perangkat dan verifikasi ulang. Setelah memperbarui kode, jalankan `pnpm db:migrate` dan `pnpm db:runtime` lagi pada database lama. Sesi yang sudah ada tetap berlaku. Login aplikasi mendapat USAGE di rk, SELECT pada view demo dan EXECUTE pada fungsi yang ditentukan. Migrasi 005–007 menambah keluarga, draf dan batas akses baru. Nama login lokal yang dibuat otomatis dimulai dengan `rk_app_`.

Gunakan Ctrl+C untuk menghentikan aplikasi dan pnpm db:stop untuk menghentikan database tanpa menghapus volume. Pada sesi selanjutnya, gunakan pnpm db:up lalu pnpm dev. Di VS Code tersedia Terminal → Run Task untuk instalasi, setup, dev dan pengujian.

## Mencoba akun dan ruang pribadi (Sprint 02)

`pnpm run setup` juga menyalakan Mailpit untuk email uji. Setelah `pnpm dev`:

1. Buka [http://127.0.0.1:3000](http://127.0.0.1:3000) lalu pilih Daftar. Gunakan email fiktif seperti `dini@example.test` dan kata sandi 15–128 karakter.
2. Buka kotak masuk uji di [http://127.0.0.1:8025](http://127.0.0.1:8025). Salin kode 6 digit ke halaman verifikasi. Kode berlaku 10 menit dan kirim ulang tersedia setelah 60 detik.
3. Lengkapi profil di `/mulai` (nama, tanggal lahir, tampilan, zona waktu), pilih ruang pribadi, lalu buka beranda di `/saya`.
4. Coba keluar dari menu akun, masuk lagi, muat ulang halaman, dan buka tab kedua. Keluar atau masuk di satu tab diteruskan ke tab lain.

Mailpit hanya menampung email lokal dan tidak mengirim ke luar.

## Keamanan akun (Sprint 03)

- **Lupa kata sandi.** Di `/masuk` pilih "Lupa kata sandi?". Jawabannya selalu sama, terdaftar atau tidak. Tautan di Mailpit membuka `/reset#token=…` (token berada di fragmen URL sehingga tidak terkirim ke server atau log). Berlaku 30 menit, sekali pakai, permintaan baru membatalkan tautan lama, jeda 60 detik dan paling banyak 5 per jam. Setelah kata sandi diganti, semua perangkat keluar.
- **Google dan Apple.** Bawaannya `RK_OAUTH_MODE=mock`: tombol Google dan Apple membuka penyedia uji lokal di `/api/v1/mock-idp/…` dengan kunci RSA sementara. Isi "Nama pengguna uji" (misalnya `dini`) dan, bila mau, email. Persona khusus menguji kegagalan: `expired`, `wrong-audience`, `wrong-issuer`, `bad-signature`, `wrong-nonce`, `unverified-email`, `no-email`, `alg-none`, `alg-hs256`, `token-error`. Tombol "Batalkan" menguji pembatalan.
- **Tidak ada penggabungan otomatis.** Bila email dari penyedia sudah dipakai akun lain, masuk ditolak dengan petunjuk. Masuk dulu dengan cara lama, lalu hubungkan penyedia dari `/akun`.
- **Pengaturan akun `/akun`.** Daftar cara masuk (hubungkan atau putuskan, metode terakhir tidak bisa diputus) dan daftar perangkat dengan penanda "Perangkat ini". Keluarkan satu perangkat, keluar dari perangkat lain atau dari semua perangkat. Tindakan ini meminta verifikasi ulang (kata sandi atau penyedia yang terhubung) yang berlaku 5 menit untuk perangkat itu.
- **Sesi.** Access token 15 menit di memori, cookie refresh HttpOnly yang berotasi dengan batas absolut 30 hari, dan cookie `rk_csrf` yang dapat dibaca skrip. Sesi dapat dipulihkan setelah semua tab ditutup selama sesi refresh masih berlaku. Pengujian restart memakai simulasi konteks baru Playwright dari `storageState` ([D-20](docs/12-development/DECISIONS.md)).

**Penyedia nyata.** Atur `RK_OAUTH_MODE=real` serta `GOOGLE_CLIENT_ID`, `GOOGLE_CLIENT_SECRET`, `APPLE_CLIENT_ID` (Services ID), `APPLE_TEAM_ID`, `APPLE_KEY_ID` dan `APPLE_PRIVATE_KEY` (isi .p8, baris baru boleh ditulis `\n`) di `.env` API. Jangan pernah menaruhnya di variabel `NEXT_PUBLIC_*`. URI pengalihan yang didaftarkan: Google `${WEB_ORIGIN}/oauth/callback`, Apple `${WEB_ORIGIN}/api/v1/auth/oauth/apple/callback`. Apple mensyaratkan domain HTTPS publik. Penyedia yang kredensialnya kosong menjawab 503 `PROVIDER_NOT_CONFIGURED`. Mode mock ditolak saat `NODE_ENV=production`. **Mode nyata belum pernah diuji dengan kredensial resmi.**

## Mencoba keluarga · Sprint 04

1. Sesudah onboarding, buka **Ruang** atau **Semua ruang** di menu akun. Di `/keluarga/baru`, pilih inti atau besar, beri nama dan lambang. Tunggu status draf lalu muat ulang untuk mencoba pemulihan. Konfirmasikan pembuatan. Ruang pribadi tetap tersedia.
2. Di **Undangan**, buat QR 24 jam. Buka profil peramban terpisah dengan akun fiktif lain. Di `/gabung`, izinkan kamera, pilih gambar QR atau masukkan kode dari pengelola. Tinjau nama serta jenis lalu ajukan. Cek `/gabung/status`.
3. Tinjau permohonan di akun pertama. Coba peran, izin dan pengeluaran anggota. Buat keluarga kedua untuk mencoba pemilih ruang. Draf pengaturan hanya terbuka di ruang dan keanggotaan asal.
4. Di **Peran**, pilih anggota aktif dewasa. Verifikasi ulang lalu buka keluarga sebagai calon Owner untuk menerima atau menolak dalam 24 jam. Setelah persetujuan, Owner lama menjadi Member. Untuk akun dengan penyedia, ulangi tindakan setelah kembali dari verifikasi.
5. Coba keluar atau mengarsipkan melalui **Pengaturan**. Pulihkan arsip sebagai Owner di `/ruang`. Di `/akun` penutupan ditolak jika masih memiliki keluarga, termasuk arsip. Gunakan akun sekali pakai untuk menguji penutupan karena akun akan dinonaktifkan.

[Laporan, matriks, daftar API dan bukti visual](docs/12-development/SPRINT-04.md) memisahkan pengujian lokal dari penerimaan Product Owner.

## Pengujian tambahan

Setelah `pnpm build` dan layanan berjalan:

```sh
pnpm smoke                 # web, proxy, API, database dan batas rute produk
pnpm smoke:proxy           # jalankan terpisah saat port API kosong
pnpm e2e:browsers          # sekali saja: unduh Chromium, Firefox dan WebKit untuk Playwright (±700 MB)
MAILPIT_URL=http://127.0.0.1:18025 pnpm e2e all   # hanya pada stack uji terisolasi
```

Playwright adalah devDependency. Pasang binari browser melalui `pnpm e2e:browsers` atau tentukan lokasi yang sudah ada lewat `PLAYWRIGHT_BROWSERS_PATH`. `pnpm e2e` menerima `chromium`, `firefox`, `webkit` atau `all`. Gunakan `RK_OAUTH_MODE=mock`, alamat fiktif, dan `MAILPIT_URL` yang menunjuk ke layanan uji khusus. Skrip regresi hanya menghapus email miliknya per ID. Arahkan `MAILPIT_SMTP_PORT` API ke layanan uji yang sama. Halaman demo ada di `/demo`. Buka Jurnal dari ruang pribadi akun mandiri.

Gunakan database uji terpisah dan Mailpit milik run. Contohnya, jalankan Mailpit pada `127.0.0.1:11025` (SMTP) dan `127.0.0.1:18025` (UI), lalu gunakan `MAILPIT_SMTP_PORT=11025` ketika menyalakan API. Untuk commit konkurensi gunakan hanya database kosong sesi sendiri berakhiran `_integration_dev` yang sudah dimigrasi dan diberi role. Jangan menjalankan pengujian otomatis di inbox harian. Lihat [reproduksi pengujian](docs/12-development/SPRINT-04.md#menjalankan-dan-menguji).

## Alternatif jika PostgreSQL sudah tersedia

Siapkan database khusus pengembangan berakhiran `_dev`, misalnya `rumahkita_dev`. Pengguna migrasi harus dapat membuat schema, tabel, view dan fungsi. Penyediaan login baru memerlukan CREATEROLE pada klaster pengembangan. Gunakan PostgreSQL lokal di 127.0.0.1. Setelah instalasi paket, jalankan pnpm env:init lalu sesuaikan POSTGRES_USER, POSTGRES_PASSWORD, POSTGRES_PORT, dan POSTGRES_DB di .env. Pada opsi ini jangan menjalankan setup atau db:up.

```sh
pnpm db:migrate
pnpm db:runtime
pnpm db:seed
pnpm db:test
pnpm dev
```

## Isi proyek

| Lokasi | Fungsi |
|---|---|
| apps/web | Next.js App Router, TypeScript, CSS responsif dan tema sistem |
| apps/api | NestJS, TypeORM, pemeriksaan sesi, izin dan DTO, health check dan demo |
| packages/ui | Komponen tampilan bersama (formulir, navigasi, tombol penyedia, panel, badge) dan token |
| packages/contracts | Tipe hasil generasi OpenAPI serta kontrak demo |
| packages/config | Opsi bersama TypeScript |
| database | Migrasi PostgreSQL 001–018, seed dan pengujian transaksi |
| docker | Compose untuk PostgreSQL 16 |
| docs | Tahap 01–10 beserta adendum dan catatan pengembangan tahap 12 |
| .vscode dan .github | Task VS Code dan workflow manual untuk memeriksa build dan integrasi |
| AGENTS.md | Pedoman Codex untuk pekerjaan selanjutnya |

## Cakupan dan batasan

Sebanyak 90 dari 238 operasi kontrak aktif secara lokal. Dua GET bootstrap dihitung terpisah. Refleksi menggunakan mock browser. Pembayaran dan Drive masih dalam roadmap. [Explorer API](docs/10/Explorer.html) · [Kamus skema](docs/09/Kamus.md).

Dokumen terdahulu merupakan potret setiap tahap. Rujukan lama 01_schema.sql sekarang berada di database/migrations/001-initial.sql. Gunakan migrasi TypeORM dari starter, jangan mengimpor SQL awal dua kali. Catatan validasi tahap 11 ada di VERIFIKASI.md.

Gunakan data fiktif. API menolak mode produksi dan tidak menggunakan login migrasi untuk melayani permintaan. Login aplikasi yang sudah ada diperiksa tanpa mengubah sandi atau menambah haknya. Bila pemeriksaan gagal, periksa target dan hak login khusus pengembangan. Jangan gunakan akun pemilik sebagai pengganti. Verifikator sesi fiktif hanya dimuat di aplikasi pengujian. Gunakan x-sprint pada kontrak untuk mengenali operasi produk aktif. Tidak ada deployment. Google dan Apple memakai penyedia uji lokal kecuali `RK_OAUTH_MODE=real` diatur.

## Perintah pengembang

| Perintah | Hasil |
|---|---|
| pnpm test | Tes konfigurasi dan aplikasi NestJS terisolasi di port loopback sementara, tanpa database |
| pnpm typecheck | Memeriksa aplikasi dan paket TypeScript |
| pnpm contracts | Menghasilkan ulang packages/contracts/api.generated.ts |
| pnpm build | Kompilasi API dan frontend |
| pnpm db:runtime | Buat dan periksa login aplikasi terbatas sesudah migrasi |
| pnpm db:test | Uji SQL dengan rollback, penolakan hak berlebih dan isolasi koneksi aplikasi |
| pnpm smoke | Periksa halaman web, proxy dan API saat server berjalan |
| pnpm smoke:proxy | Proxy web pulih setelah API hidup kembali |
| pnpm e2e:browsers, pnpm e2e | Pasang browser Playwright, lalu jalankan alur akun dan keluarga di tiga browser |
| python3 database/tests/check.py | Pemeriksaan tambahan subset relasi dengan SQLite |

Jika port 5432 terpakai, jalankan pnpm env:init dahulu, lalu ganti POSTGRES_PORT di .env menjadi 55433 sebelum setup. API_PORT bawaan 3001 dapat diganti. Port 3000 digunakan frontend. Setelah perubahan .env mulai ulang layanan terkait. Untuk `next start`, tetapkan API_PORT yang sama saat build dan runtime. Jalankan kembali `pnpm build` jika port API berubah karena tujuan proxy tersimpan dalam hasil build. Sandi volume lama tidak berubah saat file .env diedit. Pertahankan kredensial semula dan jangan hapus volume untuk mengatasi masalah koneksi.


## Mencoba akun anak · Sprint 05

Jalankan `pnpm db:migrate` lalu `pnpm db:runtime`. Di keluarga inti buka tab **Anak**, buat profil, tunjuk wali, lalu aktifkan akun kelolaan dengan username dan PIN. Masuk sebagai anak di `/masuk/anak` dan ganti PIN. Wali diajukan lalu disetujui Owner atau Admin lain. Keluarga inti dengan satu pengelola memakai wali deklaratif. Konversi akun mengikuti D-44. Akun kelolaan dan sesi hasil reset PIN ditolak oleh Vault dan operasi konten Sprint 06. [Panduan Sprint 05](docs/12-development/SPRINT-05.md#panduan-mencoba-secara-lokal).

## Mencoba Jurnal · Sprint 06

1. Di ruang pribadi akun mandiri, buka **Jurnal**. Verifikasi akun, buat frasa Vault khusus, lalu buka Vault.
2. Ketik tulisan fiktif. Setelah status draf tersimpan, kunci dan buka kembali. Simpan entri, lalu coba pencarian, penyuntingan dan penghapusan.
3. Di **Diary bersama**, buat kunci penerima pada akun keluarga kedua. Konfirmasi fingerprint melalui saluran terpisah sebelum menerbitkan entri lewat **Atur pembaca**. Pilih **Hanya saya** untuk mencabut pembagian.
4. Buka **Mood pribadi** atau **Mood pada tanggal ini** dari entri. Coba isi, kalender dan penghapusan.
5. Di **Pengaturan refleksi** pada akun mandiri dewasa, baca persetujuan mock, aktifkan, simpan revisi baru, lalu buka **Refleksi entri**. Gunakan tulisan fiktif.

[Perintah pengujian dan catatan keamanan](docs/12-development/SPRINT-06.md).
