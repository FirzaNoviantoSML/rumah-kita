# RumahKita · Instruksi pengembangan

Gunakan bahasa Indonesia untuk UX dan penjelasan. Baca bagian dokumen yang relevan dengan kode RK sebelum mengubah perilaku. Prioritaskan keputusan eksplisit pemilik proyek. Catat konflik dokumen, terutama usulan yang belum disepakati.

## Rujukan

- docs/01-03-Konsep.md dan PRD di docs/04-* menjelaskan tujuan dan acceptance criteria.
- docs/05-* dan docs/06-* memetakan hak akses dan rute. docs/07 dan docs/08 adalah acuan visual serta prototipe dengan data contoh.
- docs/09 menjelaskan ERD. Migrasi aktual berada di database/migrations. docs/10/openapi.json dan openapi.yaml harus konsisten. Regenerasi paket tipe dengan pnpm contracts setelah mengubah kontrak. Jangan menyunting tipe hasil generator secara manual.
- API /api/v1/health dan /api/v1/demo/guides hanya untuk bootstrap. Implementasikan endpoint produk secara bertahap. Jangan menyatakan modul aktif hanya karena DTO sudah tersedia.

## Batas data

Jangan mengasumsikan role dari nama hubungan keluarga, tampilan UI, atau ruang terakhir. Validasi sesi, keanggotaan aktif, ruang, objek dan tindakan di server. Query scoped harus memuat space_id beserta id. Jangan menjadikan akun demo atau pemilik migrasi sebagai akun aplikasi produksi. Jangan menyalin data privat ke log atau seed.

Jurnal privat hanya untuk penulis. Refleksi AI tidak pernah masuk ke kalender, saran, audit keluarga atau notifikasi anggota lain. Periksa ulang pembaca setelah izin dicabut. Jangan membuka koneksi Drive atau AI nyata dalam pengujian lokal.

Gunakan string rupiah di JSON. Transfer internal bukan pendapatan atau beban. Gunakan idempotency key, transaksi dan pembalikan sesuai kontrak. Pertahankan synchronize false. Jangan ubah migrasi yang sudah diterapkan, tambahkan migrasi berikutnya dan daftarkan di apps/api/src/database.ts.

## Perubahan dan verifikasi

Jaga dua aplikasi tetap terpisah. Gunakan paket ui untuk tampilan bersama, contracts untuk tipe lintas aplikasi, config untuk basis TypeScript. Jangan kirim konfigurasi rahasia ke browser. Gunakan data fiktif dan database khusus pengembangan. Hindari reset volume atau pembersihan data tanpa permintaan.

Jalankan pnpm test, pnpm typecheck, pnpm build, lalu pnpm db:test untuk perubahan database dan pnpm smoke saat kedua layanan aktif. Untuk perubahan proxy jalankan pnpm smoke:proxy, untuk perubahan alur akun atau UI jalankan pnpm e2e di Chromium, Firefox dan WebKit bila tersedia. Setelah mengubah kontrak, jalankan pnpm contracts dan docs/10/validate.py. Tambahkan pengujian izin positif dan negatif untuk perubahan akses. Laporkan pengujian yang belum dijalankan beserta alasannya. Periksa tampilan di 360, 768 dan 1440 px saat mengubah UI.

## Autentikasi

- Jangan menggabungkan akun berdasarkan kesamaan email. Identitas penyedia baru hanya dihubungkan dari sesi yang sudah masuk dan baru saja diverifikasi ulang.
- Tindakan sensitif akun (hubungkan, putuskan, keluarkan perangkat, keluar dari semua perangkat, pengajuan transfer Owner, arsip keluarga dan penutupan akun) wajib memeriksa verifikasi ulang di server.
- Penyedia uji (`RK_OAUTH_MODE=mock`) hanya untuk pengembangan dan pengujian. Jangan membuat atau menebak kredensial penyedia nyata, dan jangan menyatakan mode nyata berfungsi sebelum diuji dengan kredensial resmi. Rahasia penyedia hanya ada di lingkungan API.
- Token pemulihan, refresh dan CSRF hanya disimpan sebagai hash. Jangan menulis token, OTP, kata sandi atau `id_token` ke log.

## Keluarga

- Ikuti D-25–33. Otorisasi menurut ID keanggotaan aktif pada ruang dan tindakan yang dituju. Bergabung kembali menggunakan ID anggota baru tanpa peran, izin dan draf lama.
- Pertahankan D-16, verifikasi ulang per sesi, trigger Owner tertunda, arsip lunak dan pencabutan QR beserta permintaan tertunda. Jangan memasukkan isi draf, token QR atau data pribadi ke audit.
- Uji konkurensi dengan akun fiktif pada database sesi sendiri berakhiran `_integration_dev`. Mode rollback tidak membuktikan perilaku commit dan trigger tertunda.

## Data pengujian dan tindakan destruktif

Aturan permanen sejak insiden 29 Desember 2026, saat seluruh inbox Mailpit pengguna terhapus tanpa sengaja oleh perintah hapus-semua yang dijalankan setelah penghapusan per-ID gagal.

- Jangan menghapus seluruh inbox Mailpit. Jangan memanggil API penghapusan Mailpit tanpa daftar ID yang eksplisit dan tidak kosong. Daftar kosong berarti hapus semua.
- Gunakan identitas unik untuk setiap data pengujian, misalnya alamat `e2e-<nama>-<waktu>@example.test` atau awalan unik per sesi. Tanpa awalan unik, jangan membersihkan apa pun.
- Hanya hapus data pengujian yang dibuat oleh sesi itu sendiri, dan hanya setelah memastikan setiap item cocok dengan awalan sesi. Jangan menyentuh data yang tidak dibuat oleh sesi.
- Jika penghapusan per-ID gagal, berhenti dan laporkan. Jangan memakai penghapusan massal sebagai cadangan.
- Jangan menghapus database, volume, berkas, email atau data pengguna tanpa persetujuan eksplisit.
- Gunakan lingkungan pengujian terisolasi bila memungkinkan: klaster PostgreSQL sementara, database berakhiran `_dev` atau `_integration_dev`, dan Mailpit milik sesi pada port lain. Jangan memakai layanan atau inbox milik pengguna untuk pengujian otomatis.
- Catat setiap tindakan destruktif yang terjadi secara tidak sengaja di PROGRESS dan laporan akhir, lengkap dengan apa yang terhapus, penyebabnya dan langkah pencegahan.
