# RumahKita · Sprint 07 Agenda & Calendar

**Status.** Product Owner menerima Sprint 06 berdasarkan bukti lokal. Checkpoint A lulus. Implementasi Checkpoint B tersedia dan verifikasi akhir Checkpoint C masih berjalan. Sprint 08 menunggu penerimaan Sprint 07.

## Acceptance criteria

| Modul | Implementasi | Bukti |
|---|---|---|
| RK-04 · Pindah ruang | Agenda mengikuti ruang aktif. Draf otomatis memakai penyimpanan ruang asal selama 720 jam dan UUID revisi. Perpindahan menunggu simpan draf, lalu melepas tampilan dan permintaan ruang lama. | Izin draf dan isolasi lulus melalui HTTP. Verifikasi alur pindah ruang di browser berjalan. |
| RK-10 · Kalender | Kalender bulanan dan daftar bulan. Buat, baca, edit, batalkan, pilih peserta dan tanggapi undangan sendiri. Pembaruan dan pembatalan memerlukan revisi terkini. | HTTP menguji tempat asal, penolakan antaranggota, RSVP, dua penulisan serentak dan pembatalan. |
| RK-10 · Waktu dan pengulangan | Waktu absolut dalam UTC. Simpan jam dinding bersama zona agenda. Acara sepanjang hari memakai tanggal dengan akhir eksklusif. Pengulangan harian, mingguan, bulanan atau tahunan dengan batas tanggal dan pengecualian. | HTTP menguji DST, waktu lokal yang tidak ada, akhir eksklusif, pengecualian dan batas rentang. |
| RK-11 · Hari spesial | Ulang tahun, hari jadi dan tanggal khusus dimasukkan secara eksplisit. Pengulangan tahunan dan hitung mundur menggunakan hari lokal. Tanggal lahir profil tidak ditarik otomatis. | HTTP menguji kemunculan tunggal 29 Februari pada tahun kabisat dan tidak adanya kemunculan pada tahun biasa. |
| RK-12 · Pengingat | Pusat notifikasi dalam aplikasi, baca, hapus, dan preferensi per kategori. Sistem memeriksa revisi, status peserta, izin ruang dan preferensi saat menampilkan atau membuka sumber. | HTTP menguji deduplikasi serentak, isi minimal, perubahan waktu, mematikan preferensi, mencabut anggota dan bergabung kembali. |

## Privasi dan batas produk

- Agenda pribadi berawal privat di ruang pribadi pemilik. Agenda keluarga memerlukan pilihan peserta atau snapshot anggota aktif. Pemilik dan Admin tidak mewarisi akses pribadi. Server selalu menggunakan `space_id`, ID anggota aktif, pemilik atau peserta serta status ruang. Hanya pembuat yang mengubah atau membatalkan. Jika pembuat keluar, entri berhenti tampil.
- Akun kelolaan hanya membaca agenda keluarga yang dibagikan kepada seluruh keluarga. Agenda pribadi, penerima terpilih, pembuatan, RSVP, draf Agenda dan pusat pengingat diblokir karena wali dapat membuat sesi anak setelah reset PIN. D-44, D-45 dan jalur Vault tetap berlaku.
- Payload kotak masuk hanya ID pengingat, kategori, waktu jatuh dan status baca. Pembukaan sumber memakai operasi terpisah dengan pemeriksaan izin baru. Setiap pengingat terikat ruang, ID entri, revisi dan tanggal kemunculan. Pekerja di proses API memeriksa hingga 50 keanggotaan per menit dan pembukaan kotak masuk juga menghitung pengingat yang sudah jatuh tempo. Ini hanya pengingat dalam aplikasi.
- Jadwal bulanan atau tahunan melewati tanggal yang tidak ada. Saat input, jam lokal yang hilang akibat DST ditolak. Seri berulang menggunakan aturan DST PostgreSQL pada zona acara. Ulang tahun 29 Februari muncul kembali pada tahun kabisat. Tidak ada impor atau sinkronisasi kalender eksternal.
- Warna utama kuning pastel diterapkan pada halaman Agenda. Navigasi, ikon, dialog, isian, tema serta aset RumahKita lama dipakai kembali.

## Migrasi dan API

Migrasi terakhir **020** pada PostgreSQL 16.16 dan TypeORM dengan `synchronize:false`. Migrasi [019](../../database/migrations/019-agenda.sql) memakai tabel `events`, `attendees`, `notifications`, `preferences` dan `drafts` yang sudah ada. Migrasi [020](../../database/migrations/020-agenda-reminders.sql) menegaskan UTC pada respons, memperbaiki penyimpanan preferensi dan menyediakan pekerja pengingat. Role API hanya mendapat fungsi masuk dan fungsi pemindaian pengingat. Tes menolak hak tabel dan helper langsung.

OpenAPI **1.11.0 · 108 dari 241 operasi aktif** pada 160 pola rute. Sprint 07 mengaktifkan 18 operasi dengan awalan `/api/v1`.

| Modul | Operasi |
|---|---|
| RK-10 · 7 aktif | GET `/spaces/{spaceId}/agenda/context`. GET dan POST `/spaces/{spaceId}/events`. GET, PUT dan DELETE `/spaces/{spaceId}/events/{id}`. PUT `/spaces/{spaceId}/events/{eventId}/rsvp`. |
| RK-11 · 5 aktif | GET dan POST `/spaces/{spaceId}/special-dates`. GET, PUT dan DELETE `/spaces/{spaceId}/special-dates/{id}`. |
| RK-12 · 6 aktif | GET `/spaces/{spaceId}/notifications`, GET `/spaces/{spaceId}/notifications/{id}/source`, PUT `/spaces/{spaceId}/notifications/{id}/read`, DELETE `/spaces/{spaceId}/notifications/{id}`. GET dan PUT `/me/notification-preferences`. |
| RK-04 · operasi lama | GET dan PUT `/spaces/{spaceId}/drafts/agenda` memakai jalur draf yang sudah aktif, dengan pembatasan akun kelolaan. |

## Pengujian

- Tes terarah `node --test apps/api/tests/agenda.mjs` menghasilkan 6 lulus, termasuk update serentak dan dua pemindaian pengingat yang hanya menghasilkan satu notifikasi per penerima.
- Tes dasar, typecheck, build dan smoke proxy lulus. JSON, YAML, Explorer dan types selaras. Validator OpenAPI lulus 2.208 contoh.
- Tes integrasi PostgreSQL tambahan yang diwajibkan AGENTS.md dan regresi peramban atas navigasi bersama sedang diselesaikan. Tes kriptografi Vault melalui browser tidak diulang karena kode serta dependensinya tidak berubah.

## Mencoba lokal

1. Jalankan migrasi dengan `pnpm db:migrate` dan perbarui akses role runtime dengan `pnpm db:runtime` di database pengembangan. Jalankan `pnpm dev`.
2. Masuk sebagai akun mandiri. Pilih **Agenda**, isi waktu dan zona, lalu simpan. Pada ruang keluarga pilih peserta atau seluruh keluarga aktif secara eksplisit.
3. Buka tanggal pada kalender atau **Daftar bulan**. Pilih agenda untuk mengubah waktu, menambah pengecualian atau membatalkan.
4. Buat hari spesial dengan pengulangan tahunan. Buka **Pengingat** atau `/notifikasi` untuk mengubah preferensi dan membuka sumber.
5. Ketik draf, pindah keluarga, dan kembali ke ruang asal untuk memulihkan draf.

Lingkungan pengujian memakai PostgreSQL 16.16 terisolasi pada port 55596, `rk07_agenda_integration_dev` untuk suite database dan `rk07_agenda_browser_dev` untuk browser. Konfigurasi uji di `/tmp/rk07.gZ6UQFYq/env`. Web 3207, API 3217, Mailpit SMTP 12017 dan UI 19017. Skrip browser terarah `scripts/agenda-e2e.mjs`. Binari, browser dan dependensi yang sudah ada dipakai kembali.

## Utang teknis dan langkah berikutnya

Daftar kalender dibatasi rentang tanggal dan kotak masuk menampilkan 100 pengingat terbaru. Pengubahan satu kejadian menggunakan pengecualian atau agenda pengganti terpisah. Memindahkan kejadian dalam seri secara langsung, pengulangan dengan aturan bebas, pengiriman eksternal dan kalender eksternal belum tersedia. Privasi fitur sensitif akun kelolaan bergantung pada bukti independen yang masih Deferred. Setelah verifikasi C, Product Owner dapat meninjau Sprint 07. Sprint 08 belum dimulai.
