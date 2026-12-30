# Verifikasi tahap 11

Pengujian menggunakan Node 24.24.0, pnpm 11.25.0, PostgreSQL 16.16 sementara di 127.0.0.1 dan data fiktif.

| Pemeriksaan | Hasil |
|---|---|
| Instalasi dengan lockfile | Lulus dengan cache lokal setelah dependensi diunduh |
| pnpm contracts dan pnpm typecheck | Lulus pada API, web, UI dan kontrak |
| pnpm test | 6 dari 6 lulus |
| pnpm build | API dan web berhasil dibangun dengan telemetri Next.js dinonaktifkan |
| TypeORM | Migrasi awal diterapkan sekali. Eksekusi berikutnya tidak mengulang migrasi. |
| Seed | Dua eksekusi menghasilkan tiga artikel yang sama |
| pnpm db:test | Lulus. Mencakup usia akses, diary dan pencabutan izin, saldo, pembalikan, serta larangan saldo negatif. |
| pnpm dev dan pnpm smoke | Lulus. Halaman utama, endpoint API dan proxy Next.js mengembalikan hasil yang diharapkan. |
| Verifikasi dokumen | Validator tahap 10 dan pemeriksaan SQLite tahap 09 lulus |

Pengujian database menggunakan proses PostgreSQL lokal lewat TCP, tanpa Docker. Compose dan GitHub Actions belum dieksekusi. Belum ada uji perangkat fisik, audit keamanan, atau pengujian produksi. Komponen TypeORM yang aktif baru memetakan tabel articles. Hasil pengujian SQL tidak menandakan semua 197 operasi API sudah diterapkan.

Pemeriksaan otomatis sempat menolak pemantauan build awal karena risiko telemetri Next.js. Build berikutnya dijalankan dengan NEXT_TELEMETRY_DISABLED=1. CLI web proyek menyetel variabel itu sebelum memuat Next.js.
