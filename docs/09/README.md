# RumahKita · Rancangan database v1.0

## Sprint 06 · Vault dan diary privat

Migrasi 011–012 menyediakan penyimpanan pembungkus dan perlindungan pembaca lama. Migrasi 013 menambah verification_key pada vaults serta vault_challenges dan vault_access dengan FK sesi. Aktivasi memakai public key P-256. Rekaman tanpa public key ditolak. Migrasi 014 menambah penanda private_vault pada journals, indeks daftar milik penulis dan fungsi private_diary. Isi dan tanggal lokal disimpan dalam body_cipher. local_day menggunakan 1970-01-01 untuk baris baru. Hak login aplikasi terbatas pada fungsi terdaftar. [ADR-001](../12-development/ADR-001-DIARY-VAULT.md).


## ERD Sprint 04 · 30 Desember 2026

Skema aktif berisi 53 tabel. Diagram ini melengkapi Atlas historis migrasi 001. Semua relasi dari objek keluarga ke anggota dan undangan menggunakan `space_id` serta ID objek.

```mermaid
erDiagram
  profiles ||--o{ members : mengikuti
  spaces ||--o{ members : memiliki
  spaces ||--o{ invites : menerbitkan
  members ||--o{ invites : penerbit
  invites ||--o{ join_requests : dasar
  profiles ||--o{ join_requests : pemohon
  members o|--o{ join_requests : peninjau
  members ||--o{ ownership_transfers : pengalih
  members ||--o{ ownership_transfers : penerima
  members ||--o{ drafts : pembuat
  spaces ||--o{ audit_log : mencatat
  members o|--o{ audit_log : pelaku
```

[005](../../database/migrations/005-families.sql) menambah lambang, draf, transfer dan fungsi. Indeks lama membatasi keanggotaan aktif, permohonan tertunda dan jumlah Owner. Trigger tertunda menjamin Owner tidak kosong saat commit. [006](../../database/migrations/006-request-privacy.sql) membatasi metadata riwayat pemohon. [007](../../database/migrations/007-deferred-owner.sql) memberi fungsi trigger hak pemeriksaan saat commit. Aplikasi hanya mendapat dua EXECUTE tambahan. Lihat [kamus](Kamus.md) dan [bukti pengujian](../12-development/SPRINT-04.md). Jalankan migrasi lengkap lalu penyediaan role.

## Adendum v1.1 · 29 Desember 2026

[Keputusan Product Owner](../12-development/DECISIONS.md) berlaku jika berbeda dengan draf v1.0. Cakupan berikut adalah spesifikasi pengembangan. Status aktual tersedia di [progres](../12-development/PROGRESS.md).

Gunakan daftar perubahan skema berikut sebagai rencana migrasi bertahap. [Migrasi 001](../../database/migrations/001-initial.sql) dan [Kamus](Kamus.md) tetap mencerminkan dasar historis. Jangan jalankan ulang SQL awal. Gunakan migrasi TypeORM dari akar dengan `synchronize: false`.

| Tahap | Perubahan yang diperlukan |
|---|---|
| Sprint 01 · Selesai | [Migrasi 002](../../database/migrations/002-demo-guides.sql) menambah view terbatas `rk.demo_guides`. Total 48 tabel dan 4 view. `pnpm db:runtime` menyiapkan login lokal terpisah dengan hak baca proyeksi demo. Konteks transaksi diuji setelah commit dan rollback. |
| Sprint 02 · Selesai | [Migrasi 003](../../database/migrations/003-email-onboarding.sql) menambah `rk.email_verifications`, `profiles.onboarding_completed_at`, `profiles.hide_name`, `sessions.csrf_hash` dan `sessions.space_selected_at`, serta fungsi sesi `rk.auth_*`. Login aplikasi hanya mendapat EXECUTE pada fungsi terdaftar. |
| Sprint 03 · Menunggu tinjauan | [Migrasi 004](../../database/migrations/004-account-security.sql) menambah `rk.password_resets` (hash token, 30 menit, sekali pakai) dan `rk.oauth_transactions` (hash `state` dan pengikat peramban, tujuan `login`/`link`/`reauth`, baris kedaluwarsa lebih dari sehari dibersihkan saat transaksi baru dibuat). Kolom baru: `sessions.device_label`, `last_seen_at`, `reauth_at`, `via`, dan `identities.display_hint`. `rk.auth_state` diganti agar akun yang hanya memakai Google atau Apple sah, `rk.auth_rotate` memperbarui `last_seen_at`. Total 51 tabel di skema rk (48 dasar, 1 dari 003, 2 dari 004). Rincian kolom ada di [Kamus](Kamus.md#tambahan-migrasi-003-dan-004). |
| D-01/02/10/16 | Tambahkan penanda onboarding, status verifikasi, mekanisme verifikasi ulang dan pemulihan, daftar perangkat, rantai rotasi dengan batas absolut serta ruang terakhir yang diverifikasi ulang. Pisahkan peran aplikasi, izin efektif, avatar dan atribut publik. Buat akun, profil, ruang pribadi dan keanggotaan atomik. |
| D-03/04/06 | Catat pengajuan profil, persetujuan pengelola dan verifikasi wali terpisah. Pertahankan ID dan riwayat. Kaitkan foto keluarga bila ada. Batalkan pending saat QR berakhir atau dicabut. Kunci ruang ketika mentransfer Owner. Indeks unik saat ini hanya mencegah Owner ganda. Modelkan bukti persetujuan dan verifikasi ulang. |
| D-07/08 | Pisahkan versi isi dari versi akses. Jangan memicu trigger revisi isi ketika hanya grant berubah. Ikat pekerjaan AI ke isi dan izin versi kebijakan. Cek saat antre, proses dan simpan hasil. Tangani pencabutan dan hapus turunan. Tidak ada indeks teks polos terbuka. |
| D-09 | Simpan draf per pembuat dan ruang, kedaluwarsa 30 hari sejak edit. Modelkan pengecualian agenda, zona IANA dan penggantian reminder. Perbarui jendela task_runs 30 hari. |
| D-11/14 | Tambahkan klasifikasi aset, resolusi lampiran ke ruang asal dan ID setelah validasi grant, serta penerima kartu darurat lintas keluarga yang menunjuk ke pemilik pribadi. FK penerima satu ruang belum mencakup alur ini. Tambahkan kategori dokumen dan cerita resep. |
| D-12/13 | Pisahkan CHILD, kedewasaan, pengelolaan akun dan hak kas. Tinjau CHECK child/cashier dan can_read_cash. Simpan batas bawaan 18, izin wali, sengketa, persetujuan lanjut dan sumber khusus. Validasi tanggal satu, mutasi positif 18 digit, referensi unik permanen, idempotensi dengan muatan serta hasil, kategori jajan dan koreksi struk. Tinjau data lama sebelum menerapkan batasan baru. |
| D-15 | Awali dengan agenda. Perluas referensi sumber dan pemeriksaan izin per penerima secara bertahap. Hitung ulang saran dan rekap setelah izin berubah. |

## Arsip v1.0 · 24 Desember 2026

Tahap 09 • 24 Desember 2026 • Draf untuk peninjauan, PostgreSQL 16 dan NestJS / TypeORM. Skema ini merupakan rancangan baru. Tidak ada database pengguna yang diubah.

## Mulai dari mana

Buka Atlas.html untuk melihat 5 ERD dan mencari kode RK-01 hingga RK-33. Klik nama tabel pada indeks modul di bagian bawah. Kamus.md memuat seluruh kolom, tipe, default, indeks, dan relasi. File erd/ berisi diagram SVG yang dapat diperbesar. Panah menunjuk tabel induk. Kolom FK yang nullable menyatakan hubungan opsional. FK dengan UNIQUE pada kolom rujukan di sisi anak membatasi satu anak per induk. Relasi lintas kelompok tetap ada di DDL.

| Kelompok | Keputusan rancangan |
|---|---|
| Akun | Satu profiles dapat memiliki nol atau satu accounts. Klaim profil anak membuat akun tanpa mengganti ID profil. Identitas sosial ditautkan dengan konfirmasi pemilik. |
| Ruang | Satu profil dapat memiliki banyak members, satu baris per masa keanggotaan. Satu spaces berjenis personal untuk setiap pemilik. Core untuk keluarga inti, extended untuk keluarga besar. |
| Jurnal | Diary dan mood terikat ke penulis. Privat berarti tidak ada grant aktif. Berbagi sekeluarga membuat baris penerima untuk anggota yang aktif saat itu. |
| Agenda | Acara dan tanggal spesial menggunakan events. Satu trip menaut ke satu event. Peserta tercatat di attendees. Baris ballots yang belum punya option_id adalah pemilih yang diundang. |
| Media | Satu resources memegang kontrol akses bersama. Detail album, kapsul, resep, dan data sensitif memakai tipe khusus. File di Google Drive, hanya metadata dan referensi kredensial di database. |
| Kas | Jumlah rupiah berupa bigint positif. Satu transfer mengurangi satu dompet dan menambah dompet lain. Saldo dan arus kas dihitung lewat view. |

## Cara verifikasi

Gunakan database PostgreSQL 16 kosong yang terpisah. Jalankan dari direktori ini sebagai pemilik skema uji. Skrip pertama membuat skema rk dalam satu transaksi. Skrip kedua membatalkan data uji di akhir. Jangan jalankan ulang skrip inisialisasi pada skema yang sudah ada.

```sh
psql "$TEST_DATABASE_URL" -X -v ON_ERROR_STOP=1 -f 01_schema.sql
psql "$TEST_DATABASE_URL" -X -v ON_ERROR_STOP=1 -f tests/postgres.sql
python3 tests/check.py
```

Pemeriksaan lokal yang sudah dijalankan memakai SQLite dalam memori setelah mengadaptasi default UUID, waktu dan letak satu FK. Hasilnya ada di tests/hasil.txt. Pemeriksaan ini memvalidasi struktur FK, beberapa constraint, serta tiga view dengan data contoh. Tidak ada server PostgreSQL di lingkungan pembuatan. Sintaks khusus PostgreSQL, PL/pgSQL, kondisi balapan, role, migrasi TypeORM dan pengujian integrasi belum diverifikasi pada mesin target.

## Batas penegakan dan aturan tulis

1. ID ruang dan ID objek membentuk PK pada tabel berskala ruang. FK gabungan mencegah relasi antar-ruang yang salah. Untuk tabel family, sertakan space_kind core atau extended sesuai ruang. Pada tabel core dan personal, default dan CHECK mengunci jenisnya. ID dari klien bukan bukti izin.
2. Setiap operasi dimulai dari sesi aktif akun. Backend menentukan ID profil, memvalidasi jenis dan status ruang, keanggotaan aktif, peran, wali, serta hak pada objek. Tabel dasar tidak boleh tersedia ke klien. Skema belum menyertakan kebijakan RLS lengkap atau role runtime. Fungsi baca terbatas bukan pengganti pemeriksaan otorisasi semua endpoint. Konteks sesi hanya boleh ditetapkan backend tepercaya dan harus lokal per transaksi.
3. Buat ruang, pemilik dan keanggotaan dalam satu transaksi. Indeks owner mencegah dua owner aktif, tetapi tidak mencegah nol owner. Kunci baris ruang saat alih kepemilikan, pastikan penerima menyetujui, turunkan peran lama lalu naikkan peran baru sebelum commit. Hanya pemilik ruang pribadi dapat menjadi anggotanya. Penambahan anggota baru tidak boleh memakai ID masa keanggotaan lama.
4. QR memakai satu hash token unik. Usulan masa berlaku 24 jam. Kunci undangan saat keputusan, validasi status sebelum menyetujui, batalkan permintaan tertunda saat pencabutan. Untuk silsilah, periksa siklus dengan penelusuran leluhur dan kunci ruang selama perubahan. Cek waktu penutupan voting dan keanggotaan saat memperbarui ballot.
5. Penggantian pembaca dilakukan atomik. Cabut semua grant sebelumnya untuk entri, buat penerima baru hanya di satu ruang terpilih. Jangan berikan akses ke anggota yang bergabung kemudian. Saat keluar, tutup members.left_at, akhiri relasi wali dan izin, batalkan notifikasi serta putus akses Drive. Pertahankan transaksi historis. Saat profil meninggal, tandai memorial, nonaktifkan login dan cabut sesi. Jangan wariskan jurnal privat.
6. Jurnal menggunakan payload bytea yang harus disiapkan layanan sebelum insert. Tipe bytea sendiri tidak mengenkripsi data. Pemrosesan AI memerlukan persetujuan yang sesuai, pemisahan tugas dan pembatasan akses. Hasil hanya untuk versi aktif. Saat mengirim pekerjaan dan menyimpan hasil, periksa versi, penghapusan dan persetujuan ulang. Sumber suggestions tahap ini dibatasi pada acara yang diikuti penerima. Jangan memakai aktivitas jurnal untuk rekomendasi keluarga. Rekap menghitung ulang sumber yang diizinkan, bukan menyalin teks privat.
7. Periksa tipe resources terhadap tabel detail saat menulis. Periksa waktu buka kapsul dan akses langsung Drive. Media privat tidak boleh ditautkan ulang sebagai berkas publik atau album bersama. Izin akses dokumen, kartu darurat dan catatan medis harus terpisah. Metadata assets.status menandai keterlambatan pencabutan akses penyimpanan. Cegah penggunaan ulang berkas lintas klasifikasi saat unggah.
8. Soft delete memakai deleted_at, revoked_at, archived_at, ended_at atau left_at sesuai makna. Filter semua jalur termasuk daftar, ekspor, pencarian dan notifikasi. Penghapusan logis jurnal menonaktifkan grant dan menyisihkan refleksi. Pembersihan fisik data, turunan, dan salinan Drive memerlukan pekerjaan terpisah dengan kebijakan retensi yang disepakati. Audit hanya menyimpan metadata perubahan operasional, tidak merekam aktivitas diary keluarga.

## Kas, jajan dan konkurensi

Untuk anak, can_read_cash memeriksa tanggal lokal ruang dan batas usia per keanggotaan. Tanpa tanggal atau batas valid, tolak laporan. Mengubah mode tampilan tidak memengaruhi hak. Pastikan status child sesuai hubungan keluarga. Akses pencatat memerlukan penunjukan eksplisit. Hanya wali terverifikasi dengan sets_age yang boleh mengubah batas. Hak melihat rincian dompet jajan dibatasi ke anak tersebut dan wali aktifnya. Berikan laporan agregat tanpa note_cipher atau identitas belanja anak.

| Mutasi | Kas | Jajan | Beban gabungan |
|---|---:|---:|---:|
| Pemasukan dari luar Rp150.000 | 150.000 | 0 | 0 |
| Alokasi Rp100.000 | 50.000 | 100.000 | 0 |
| Jajan Rp25.000 | 50.000 | 75.000 | 25.000 |
| Pembalikan jajan | 50.000 | 100.000 | 0 |

Klasifikasi external khusus pihak di luar keluarga. Mutasi internal mencakup setoran tabungan. Aplikasi memvalidasi arah transfer, kategori serta kaitan wallet dan anak. Pembalikan merujuk transaksi asal dan memakai akun lawan yang ditukar. Trigger melarang mutasi biasa yang membuat saldo internal negatif. Proses scan baru menyimpan transfer setelah konfirmasi. Bungkus konfirmasi struk, transfer, dan audit dalam satu transaksi. Gunakan UUID request_key yang sama saat retry dan cocokkan payload sebelum mengembalikan hasil sebelumnya.

Untuk penulisan kas, gunakan transaksi SERIALIZABLE dengan retry terbatas saat konflik serialisasi atau deadlock. Ambil kunci kedua dompet berdasarkan urutan ID sebelum memeriksa saldo. Uji dua penarikan paralel Rp60.000 dari Rp100.000 dan pastikan hanya satu berhasil. Uji pula dua konfirmasi untuk satu receipt_id. Pengujian paralel masih tertunda.

## TypeORM dan implementasi berikutnya

- Gunakan schema rk dan synchronize false. Tabel lingkup keluarga memakai dua PrimaryColumn uuid, space_id dan id. Buat id eksplisit saat memakai entity, atau gunakan DEFAULT saat menulis SQL. Nama kolom snake_case. Gunakan JoinColumn gabungan pada relasi dalam satu ruang. Hindari findOne dengan id saja. Untuk tabel berjenis family, isi space_kind dari ruang terverifikasi.
- Petakan bigint dan SUM(bigint) sebagai string desimal atau bigint pada lapisan aplikasi. Kirim nominal sebagai string di JSON. Gunakan timestamptz untuk waktu kejadian dan date untuk tanggal lokal. Simpan zona IANA untuk jadwal berulang.
- Tulis migration awal dari 01_schema.sql. Jika TypeORM membuka transaksi migrasi sendiri, lepas hanya BEGIN dan COMMIT terluar. Jangan menghapus seluruh skema untuk rollback produksi. Uji pemulihan dari backup sebelum migrasi.
- Contoh berikut memakai profil dari sesi yang sudah diverifikasi. Backend memeriksa ruang sebelum memanggil fungsi. Semua query memakai manager transaksi yang sama.

```ts
return dataSource.transaction(async manager => {
  await manager.query(
    "SELECT set_config('rk.profile_id', $1, true), set_config('rk.space_id', $2, true)",
    [session.profileId, verifiedSpaceId]
  )
  const result = await manager.query(
    'SELECT * FROM rk.read_journal($1::uuid)', [entryId]
  )
  if (!result.length) throw new NotFoundException()
  return result[0] // hasil internal, jangan kirim ciphertext langsung ke UI
})
```

## Keputusan terbuka sebelum produksi

Verifikasi wali dan konflik antarwali, pemulihan akun anak tanpa akses jurnal, masa simpan AI, pengalihan Drive, dan akhir pemantauan jajan setelah anak mandiri masih terbuka. Saran lintas sumber RK-33 di luar agenda, penjadwalan pekerjaan latar, dukungan banyak mata uang, dan role database produksi belum diimplementasikan. Indeks awal perlu dievaluasi ulang dengan volume data uji dan EXPLAIN ANALYZE.


## Adendum Sprint 05 · migrasi 008

[008](../../database/migrations/008-child-accounts.sql) tidak membuat tabel baru. Tabel yang sudah ada dipakai ulang: `profiles` (profil anak tanpa akun), `accounts` (`managed=true` untuk akun kelolaan), `identities` (provider `username` dengan hash PIN), `members` (`child=true`), `guardians` (hubungan wali sah), `sessions` dan `audit_log`.

| Perubahan | Isi |
|---|---|
| `identities` | `pin_failures`, `pin_locked_until`, `pin_change_required`, `pin_changed_at`. Constraint bentuk username (huruf kecil, 3–30 karakter, terverifikasi) |
| `sessions` | `via` menerima `pin`. Akun kelolaan hanya sah dengan sesi `pin`, akun lain tidak |
| `members` | Constraint `child` hanya berperan `member` |
| `guardians` | `verified_by` (anggota yang memverifikasi, satu pasang dengan `verified_at`) |
| Fungsi baru untuk aplikasi (7) | `child_action`, `child_list`, `pin_secret`, `pin_failed`, `pin_start`, `pin_self`, `pin_change` |
| Fungsi bantu tanpa EXECUTE (11) | `is_adult`, `age_category`, `guardian_active`, `child_guarded`, `supervised`, `child_view`, `family_action_base` dan lainnya dari migrasi 005 |
| Diganti | `auth_state`, `auth_me` (akun kelolaan). `family_action` kini pembungkus, versi 005 menjadi `family_action_base` tanpa hak untuk aplikasi |

Usia tidak disimpan. `is_adult(born_on, zona)` dihitung saat dibaca dan tanggal lahir kosong dihitung belum dewasa. Tes hak: `apps/api/tests/privileges.mjs`.


## Adendum finalisasi Sprint 05 · migrasi 009

[009](../../database/migrations/009-guardian-approval-conversion.sql) juga tidak membuat tabel baru. `guardians` mendapat `requested_by` dan `requested_at` dengan constraint `guardians_two_party` (penyetuju bukan pengaju dan bukan calon wali). Baris lama yang disetujui oleh calonnya sendiri dikembalikan ke status menunggu. Konversi akun memakai `identities` (email tertunda bersubjek `pending:<email>` supaya pendaftaran biasa tidak menyentuhnya), `email_verifications`, `accounts.managed` dan `sessions`. `age_category` kini mengembalikan `child`, `teen`, `adult`, `elderly` atau `unknown`. Fungsi baru untuk aplikasi: `conversion_request`, `conversion_verify`. Fungsi bantu tanpa EXECUTE: `can_guard`, `finish_conversion`.


## Adendum penutupan keamanan Sprint 05 · migrasi 010

[010](../../database/migrations/010-declarative-guardian-adult-managers.sql) tidak membuat tabel baru. `guardians.basis` (`internal` atau `declarative`) dengan constraint `guardians_basis_shape` menggantikan `guardians_verified_pair`. Trigger `members_adult_manager` menolak peran Owner atau Admin di keluarga untuk profil yang belum dewasa. `rk.conversion_enabled()` (tertutup) menjaga konversi. Fungsi bantu tanpa EXECUTE: `single_manager`, `guardian_level`, `conversion_enabled`, `require_adult_manager`. `family_action`, `child_list`, `child_view`, `child_action`, `conversion_request` dan `conversion_verify` diganti dengan `CREATE OR REPLACE` sehingga hak EXECUTE tetap.
