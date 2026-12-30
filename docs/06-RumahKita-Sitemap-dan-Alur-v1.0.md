# RumahKita | Sitemap dan alur pengguna

## Alur aktif Sprint 04 · 30 Desember 2026

Gunakan `F = /keluarga/[fid]`. Setiap kunjungan memeriksa sesi dan ruang di server. Sesudah masuk, pilih ruang terakhir yang sah atau ruang pribadi. Tautan keluarga langsung memeriksa akses sebelum menampilkan nama. Saat pilihan berubah, data lama disembunyikan dan respons lama diabaikan.

| Halaman | Tindakan dan hasil |
|---|---|
| `/ruang` | Ruang pribadi, seluruh keluarga aktif, buat, pindai, status, arsip milik sendiri dan konfirmasi pemulihan |
| `/keluarga/baru` | Jenis, nama, lambang, zona, draf otomatis di asal, konfirmasi, buka F sebagai Owner |
| F | Jenis, peran, izin efektif, tautan sesuai akses, jawaban transfer atau pembatalan |
| F/anggota dan F/anggota/[id] | Identitas sesuai izin, tindakan per anggota dengan konfirmasi |
| F/peran | Owner menunjuk atau mencabut Admin dan memulai transfer. Penerima menjawab di F |
| F/undangan | QR, batas waktu, ganti, cabut, salin kode dan tinjau permohonan |
| `/gabung` dan `/gabung/status` | Kamera, gambar atau kode, pratinjau, konfirmasi, status sendiri dan tautan masuk setelah disetujui |
| F/pengaturan | Ubah identitas dengan draf privat, riwayat administratif, keluar atau arsip sesuai hak |
| `/akun` | Konfirmasi tutup akun dan verifikasi ulang. Selesaikan semua kepemilikan dahulu |

Setelah verifikasi melalui penyedia, ulangi tindakan yang dipilih agar konteks dan persetujuan tetap eksplisit. Agenda dan Jurnal masih berlabel Segera. Alur wali dan akun anak belum dimulai.

## Adendum v1.1 · 29 Desember 2026

[Keputusan Product Owner](12-development/DECISIONS.md) berlaku jika berbeda dengan draf v1.0. Cakupan berikut adalah spesifikasi pengembangan. Status aktual tersedia di [progres](12-development/PROGRESS.md).

- **Akun (D-01/02).** Di `/daftar` minta nama untuk registrasi email. Sediakan verifikasi dan kirim ulang serta jalur `/pulihkan` dan `/reset`. Di `/mulai` izinkan perubahan nama dan isian tanggal lahir. Profil belum lengkap kembali ke sini. Pilihan awal di `/ruang` tetap opsional. Login berikutnya menuju ruang sah terakhir atau `/saya`. Pengaturan menampilkan sesi aktif, keluar perangkat ini dan keluar semua perangkat. Sinkronkan antartab.
- **Navigasi (D-05/10/16).** Gunakan izin efektif server, tab bawah ponsel, panel samping yang dapat ditutup di tablet, sidebar desktop 248 px dan konten maksimal 1120 px. Pisahkan daftar anggota umum, informasi pengelola dan izin sendiri.
- **Keluarga (D-03/04/06).** Pratinjau QR hanya nama, jenis dan foto bila tersedia. Tampilkan pembatalan akibat kedaluwarsa atau pencabutan. Tambahkan pengajuan profil anak, persetujuan pengelola, verifikasi wali terpisah, persetujuan penerima Owner dan verifikasi ulang Owner lama.
- **Jurnal (D-07/08).** Jelaskan AI, tampilkan versi persetujuan, pilihan menulis tanpa AI dan pencabutan. Izinkan beberapa pembaca. Tampilkan konflik isi dan akses secara terpisah. Ubah pembaca tanpa analisis ulang.
- **Draf dan pengingat (D-09).** Simpan otomatis di ruang asal, tawarkan tetap di asal jika gagal. Hentikan akses begitu izin hilang. Tampilkan zona agenda dan pengguna, pengecualian pengulangan, preferensi yang tersimpan dan tindakan memperbaruinya.
- **P1/P2 (D-11–15).** Tampilkan tujuan penyimpanan dan status izin Drive, berakhirnya akses pemantauan jajan, persetujuan lanjutan dan pratinjau struk lengkap. Pilih penerima kartu darurat dari keluarga sah, kategori serta penerima dokumen dan cerita resep. Perbarui saran dan rekap setelah perubahan izin.

## Arsip v1.0 · 24 Desember 2026

**Tahap 06 · Draf 1.0 · 24 Desember 2026**

Pengguna bisa mulai menulis di ruang pribadi tanpa membuat keluarga. Setelah bergabung, mereka dapat beralih ke agenda dan album keluarga tanpa memindahkan jurnal pribadinya. Nama ruang aktif selalu terlihat saat membuat atau membagikan konten.

## 01   Peta menu setelah masuk

Menu utama | Halaman di dalamnya | Kapan ditampilkan
--- | --- | ---
Beranda | Ringkasan hari ini, agenda terdekat, aksi cepat, saran otomatis | Semua ruang. Kartu mengikuti izin sumber.
Agenda | Kalender, hari spesial, liburan, tugas, belanja, voting | Kalender dan hari spesial tersedia pribadi. Kegiatan kelompok tampil di ruang keluarga.
Jurnal | Diary saya, suasana hati, refleksi pribadi, dibagikan kepada saya | Jurnal pribadi tetap milik akun. Tampilan keluarga hanya berisi entri yang dibagikan.
Kenangan | Album, kapsul waktu, rekap keluarga | Album dan kapsul tersedia sejak P1 dan P2. Rekap hanya di ruang keluarga.
Keluarga | Anggota, undangan QR, peran, silsilah, pengaturan ruang | Keluarga inti dan besar. Pengelolaan mengikuti peran.
Keuangan | Ringkasan, transaksi, anggaran, tagihan, tabungan, scan struk, uang jajan | Hanya keluarga inti. Uang jajan punya akses tersendiri.
Panduan | Artikel, tips personal, resep | Artikel umum tersedia tanpa keluarga. Saran personal hanya untuk pemilik.
Kesehatan dan dokumen | Catatan kesehatan, pengingat, dokumen penting | Usulan untuk ruang pribadi dan keluarga inti dengan izin per objek.

## Akses tetap

Di bagian atas tersedia pemilih ruang, notifikasi, serta profil dan pengaturan. Mulai P1, tombol Darurat dapat dijangkau dari setiap halaman utama. Asisten hadir melalui kartu rekomendasi tanpa menu percakapan.

**Acuan.** PRD RumahKita v1.0 dan Aturan dan Hak Akses v1.0. Susunan menu, nama rute, dan pola interaksi berikut merupakan usulan desain. Kode RK mengikuti PRD. Halaman 3–6 memetakan 33 modul, halaman 7–8 merinci alur dan kondisi layar.

# 02   Navigasi desktop dan ponsel

## Tata letak menurut perangkat

Perangkat | Navigasi utama | Perilaku saat berpindah
--- | --- | ---
Desktop | Sidebar berisi menu halaman 1. Pemilih ruang di atas menu. Profil dan notifikasi di header. | Sorot menu aktif. Tampilkan jalur halaman pada detail, misalnya Agenda › Liburan › Bandung.
Tablet | Sidebar dapat ditutup. Judul dan nama ruang tetap terlihat. | Saat panel terbuka, fokus berada di panel. Setelah ditutup, fokus kembali ke tombol menu.
Ponsel P0 | Beranda, Agenda, Jurnal, Lainnya | Lainnya membuka daftar menu yang tersedia. Pertahankan posisi daftar saat kembali dari detail.
Ponsel P1–P2 | Beranda, Agenda, Jurnal, Kenangan, Lainnya | Keuangan tersedia di Lainnya dan melalui kartu beranda bagi pengguna berizin. Anak dapat langsung membuka Jajan Saya.

## Penyesuaian berdasarkan pengguna

Tampilan | Isi beranda yang didahulukan | Contoh tindakan
--- | --- | ---
Anak | Suasana hati, agenda hari ini, tugas dan saldo sendiri jika tersedia | Ketuk Catat Jajan, isi nominal, lalu periksa saldo baru.
Remaja | Jurnal, agenda, refleksi pribadi, uang jajan | Buka diary dan periksa siapa yang dapat membaca sebelum menyimpan.
Dewasa | Agenda bersama, kebutuhan rumah, tagihan dan kas jika diizinkan | Buka acara, pilih peserta, lalu atur pengingat.
Lansia | Acara terdekat, foto baru, kontak darurat dan pengingat pilihan | Gunakan tombol berlabel teks besar untuk membuka kontak pilihan.

**Aturan navigasi.** Pengguna dapat mengganti tampilan dari Profil. Susunan menu dan prioritas kartu dapat berubah tanpa mengubah hak data. Jangan tampilkan grup menu kosong atau fitur fase mendatang.

**Saat Jurnal dibuka dari keluarga.** Pilihan “Dibagikan di sini” tetap di ruang keluarga. Pilihan “Jurnal saya” membuka ruang pribadi dengan penanda yang jelas. Tombol kembali mengembalikan pengguna ke ruang asal bila ia masih menjadi anggota.

# 03   P0 · Mulai menggunakan RumahKita

## Cara membaca rute Next.js

Rute lengkap dimulai dengan garis miring. P berarti /saya, F berarti /keluarga/[fid], I memakai awalan F khusus keluarga inti. S berarti P atau F. Contoh F/agenda untuk keluarga 42 menjadi /keluarga/42/agenda. Parameter dalam kurung siku adalah segmen dinamis.

Setiap koleksi yang mendukung pembuatan memakai /baru, detail memakai /[id], dan penyuntingan memakai /[id]/ubah. Terapkan hanya jika diizinkan matriks tahap 05. Tombol hapus membuka konfirmasi di halaman detail. Hasil dan tindakan sistem tidak mempunyai formulir tambah.

Modul | Rute atau layar | Alur utama dan tujuan
--- | --- | ---
RK-01 · Autentikasi | / · /masuk · /daftar · /pulihkan · /reset | Dari halaman awal pilih email, Google atau Apple. Akun baru menuju /mulai. Akun lama membuka ruang terakhir yang masih sah atau /saya.
RK-02 · Profil | /mulai · /saya/profil · /saya/pengaturan | Lengkapi nama, tanggal lahir dan tampilan. Simpan lalu pilih ruang. Pengaturan memuat privasi, notifikasi, koneksi, sesi dan penutupan akun.
RK-03 · Keluarga | /keluarga/baru · F/anggota · F/pengaturan | Pilih inti atau besar, beri nama, periksa dan buat. Buka F. Dari Anggota, wali dapat membuat profil kelolaan atau profil tanpa login.
RK-04 · Pindah ruang | /ruang | Pilih pribadi, keluarga aktif, Buat Keluarga atau Pindai QR. Buka beranda tujuan setelah izin diperiksa.
RK-05 · Undangan QR | /gabung · /gabung/status · F/undangan | Admin membuat QR. Pemohon memindai, meninjau nama dan jenis, lalu mengonfirmasi. Selama menunggu, kembali ke P.
RK-06 · Hak akses | F/peran · F/anggota/[id] | Owner memilih anggota, meninjau perubahan peran dan mengonfirmasi. Segarkan menu pengguna terdampak.
RK-07 · Beranda adaptif | P · F · S/lainnya | Susun kartu menurut izin. Ketuk kartu untuk membuka sumber. Beranda pribadi kosong menawarkan Tulis Diary atau Catat Mood.

**Akun kelolaan.** Gunakan pilihan masuk akun anak di /masuk. Profil tanpa login hanya terlihat melalui halaman anggota. Jika proses masuk dibatalkan, kembali ke layar masuk tanpa sesi baru.

# 04   P0 · Jurnal dan keseharian

Modul | Rute atau layar | Alur utama dan tujuan
--- | --- | ---
RK-08 · Daily Mood | P/mood · F/mood | Pilih tanggal dan perasaan, tambahkan catatan opsional, pilih penerima, lalu simpan. F hanya memuat mood yang dibagikan ke ruang itu.
RK-09 · Diary | P/diary · F/diary | Tulis di P, pilih Privat, Anggota Tertentu atau Satu Keluarga. Periksa nama penerima lalu simpan. Pembaca di F membuka detail tanpa tombol ubah.
RK-10 · Kalender | S/agenda | Pilih hari, buat agenda, konfirmasi ruang dan peserta, tetapkan pengingat, lalu simpan ke kalender. Perubahan waktu menggantikan pengingat lama.
RK-11 · Hari spesial | S/agenda/spesial | Pilih tanggal, pengulangan dan penerima. Simpan untuk melihat hitung mundur dan kemunculan berikutnya di kalender.
RK-12 · Notifikasi | /notifikasi · P/pengaturan/notifikasi | Pilih notifikasi. Periksa ruang dan izin sebelum membuka sumber. Jika akses hilang, kembali ke daftar tanpa cuplikan.
RK-13 · Panduan | P/panduan · P/panduan/[id] | Pilih topik, baca artikel, kembali ke daftar dengan filter yang sama. Menu Panduan di keluarga mengarahkan ke halaman pribadi berlabel.
RK-14 · Refleksi AI | P/diary/[id]/refleksi | Buka refleksi dari entri tersimpan. Saat masih diproses, penulis dapat menutup layar dan kembali ke entri. Hasil tidak ikut terbagi.

## Alur privasi yang terlihat oleh penulis

**Entri pertama.** Sebelum menulis, tampilkan “Hanya kamu yang dapat membaca diary privat. Asisten RumahKita memproses isinya untuk memberi saran pribadi.” Sediakan pilihan lanjut atau kembali ke jurnal.

**Berbagi.** Jika memilih anggota tertentu, pilih keluarga lebih dahulu lalu pilih pembaca aktif di sana. Jika daftar kosong, tawarkan Simpan Privat. Jangan mengganti pilihan menjadi seluruh keluarga.

**Menarik akses.** Penulis membuka detail, memilih Ubah Pembaca, kembali ke Privat dan menyimpan. Tautan pembaca lama menampilkan pesan umum. Pencarian, lampiran dan notifikasi lama harus mengikuti izin terbaru.

# 05   P1 · Uang jajan dan kegiatan bersama

Modul | Rute atau layar | Alur utama dan tujuan
--- | --- | ---
RK-15 · Google Drive | P/koneksi/drive · F/pengaturan/drive | Hubungkan akun penyimpanan, tinjau pemilik dan pilih tujuan. Kembali ke formulir unggah. Membatalkan koneksi tidak mengeluarkan pengguna.
RK-16 · Keuangan | I/kas · I/kas/transaksi · I/kas/anggaran · I/kas/tagihan | Pilih periode dan lihat ringkasan. Pencatat memilih transaksi manual, meninjau nominal, menyimpan dan memeriksa laporan. Koreksi tetap tercatat.
RK-17 · Uang jajan | I/jajan · I/jajan/[anakId] | Wali memilih anak dan mengalokasikan dana. Anak membuka Jajan Saya, mencatat belanja, dan melihat sisa saldo tanpa melewati ringkasan kas.
RK-18 · Tabungan | I/kas/tabungan | Buka target, masukkan setoran, tinjau nominal dan simpan. Perbarui progres. Pembaca tanpa izin tulis hanya melihat rincian.
RK-19 · Scan struk | I/kas/scan | Foto atau unggah struk, periksa hasil, koreksi lalu konfirmasi. Buka detail transaksi. Jika gagal, tawarkan input manual.
RK-20 · Kenangan | S/album · S/album/[id]/media/[mid] | Pilih album, unggah media ke Drive sesuai ruang, periksa penerima, lalu buka pratinjau. Kembali ke posisi foto terakhir.
RK-21 · Liburan | F/liburan | Pilih peserta dan tanggal. Susun rencana harian, estimasi dan checklist di detail. Tambahkan ke kalender sekali. Buka album setelah acara.
RK-22 · Darurat | P/darurat · P/darurat/kartu | Pilih kontak, periksa nomor, lalu buka panggilan. Kartu menampilkan data pilihan pemilik. Tidak meminta lokasi.
RK-23 · Tugas | F/tugas | Buat tugas, pilih pelaksana dan jadwal. Pelaksana menandai kejadian hari ini selesai. Jadwal berikutnya tetap terbuka.
RK-24 · Belanja | F/belanja | Tambah barang, tandai terbeli atau batalkan tanda. Daftar diperbarui tanpa membuat transaksi kas.
RK-25 · Voting | F/voting | Buat opsi dan batas waktu. Peserta memilih dan dapat mengganti suara sebelum ditutup. Sesudahnya tampilkan hasil.

**Batas ruang.** Tombol Darurat dari keluarga membuka halaman pribadi. Di keluarga besar, estimasi liburan tidak menautkan saldo atau laporan keluarga inti. Jika hak baca kas dicabut, alihkan ke beranda keluarga dan pertahankan akses jajan yang sah.

# 06   P2 · Riwayat keluarga dan saran

Modul | Rute atau layar | Alur utama dan tujuan
--- | --- | ---
RK-26 · Silsilah | F/silsilah | Buka pohon, pilih profil, lalu lihat hubungan. Pengelola menambah relasi dan memeriksa konflik sebelum menyimpan. Jika ada siklus, pertahankan pohon lama.
RK-27 · Kesehatan | P/kesehatan · I/kesehatan | Pilih profil berizin, masukkan catatan atau pengingat, lalu pilih penerima. Konfirmasi sebelum berbagi. Kartu darurat tidak otomatis terisi.
RK-28 · Dokumen | P/dokumen · I/dokumen | Unggah berkas, isi masa berlaku, tentukan akses dan simpan. Buka detail untuk mengatur pengingat atau meninjau izin Drive.
RK-29 · Resep | P/resep · F/resep | Buka resep, sesuaikan porsi dan pilih bahan. Jika hendak menambah ke belanja, konfirmasi keluarga tujuan. Tanpa keluarga, resep tetap dapat dibaca.
RK-30 · Kapsul waktu | S/kapsul | Pengirim memilih penerima, isi dan waktu buka. Tampilkan pratinjau lalu jadwalkan. Penerima melihat isi hanya setelah waktunya dan izin diperiksa ulang.
RK-31 · Rekaman suara | Panel Rekam di P/diary dan S/album | Minta izin mikrofon saat tombol ditekan. Rekam, dengarkan, pilih ulang atau lampirkan. Menolak izin tidak menghilangkan teks.
RK-32 · Rekap keluarga | F/rekap · F/rekap/[periode] | Pilih bulan atau tahun, lihat rangkuman dan buka sumber yang masih diizinkan. Jika izin berubah, hitung ulang isi sebelum ditampilkan.
RK-33 · Saran lanjutan | Kartu di S · S/saran/[id] | Baca alasan saran, tinjau sumber, lalu buka fitur terkait atau sembunyikan kartu. Setiap tindakan tetap memerlukan konfirmasi pengguna.

## Tiga keputusan untuk rancangan layar

**Media.** Rekaman tidak memiliki galeri publik tersendiri. Saat pemilik mengubah privasi diary, rekaman mengikuti entri tersebut.

**Kapsul.** Di P, penerima awal adalah diri sendiri. Untuk mengirim ke anggota lain, pilih F dan verifikasi penerima sebelum menjadwalkan.

**Saran.** Kartu keluarga hanya menggunakan sumber yang boleh dibaca seluruh penerima. Refleksi diary tetap di P. Tidak ada kolom percakapan atau pengiriman pesan.

# 07   Alur lintas halaman

## A · Masuk dan memilih ruang

Tahap | Jalur utama | Jika pengguna tidak dapat lanjut
--- | --- | ---
1 · Masuk | Verifikasi akun. Pengguna baru mengisi profil. Pengguna lama membuka ruang sah terakhir. | Jika sesi habis, minta masuk lagi. Periksa kembali tujuan sebelum membuka tautan awal.
2 · Pilih ruang | Tawarkan Gunakan Pribadi, Buat Keluarga atau Pindai QR. | Jika belum siap bergabung, izinkan pengguna langsung membuka jurnal di P.
3 · Pindai QR | Tampilkan nama dan jenis keluarga, minta konfirmasi, lalu tunjukkan status menunggu. | Jika kamera ditolak, tawarkan unggah gambar QR. Jika QR kedaluwarsa, minta QR baru. Pemindaian ulang membuka status yang sama.
4 · Persetujuan | Pengelola membuka Undangan dan memutuskan permintaan. Setelah disetujui, pemohon memilih Buka Keluarga. | Saat ditolak atau dibatalkan, tetap di P tanpa menampilkan data keluarga. Persetujuan admin masih usulan.

## B · Pindah ruang saat ada draf

Dari formulir agenda keluarga A, pengguna memilih B. Tampilkan “Simpan draf di A dan pindah” serta “Tetap di A”. Jika penyimpanan gagal, pertahankan formulir. Jika berhasil, kosongkan data A, periksa keanggotaan B, lalu muat beranda B. Abaikan respons A yang terlambat. Jika B tidak tersedia, arahkan ke pemilih ruang.

## C · Uang jajan tanpa akses laporan

Wali membuka Keluarga Inti › Jajan › Pilih Anak dan memberi Rp100.000. Anak membuka Jajan Saya, membelanjakan Rp25.000, lalu melihat saldo Rp75.000. Wali melihat rinciannya. Laporan gabungan hanya mencatat pengeluaran Rp25.000 sekali. Ketika ambang usia tercapai, menu kas muncul dengan hak baca sesuai aturan.

## D · Rencana liburan menjadi kenangan

Buka hasil voting, pilih destinasi, buat liburan, konfirmasi peserta, lalu simpan tanggal ke kalender. Setelah acara, buat album dari detail liburan. Salin judul dan tanggal sebagai draf. Tinjau penerima album sebelum mengunggah foto. Jika Drive belum terhubung, kembali ke draf yang sama setelah koneksi berhasil.

# 08   Kondisi layar dan pemeriksaan desain

Kondisi | Tampilan yang disarankan | Aksi dan hasil
--- | --- | ---
Belum ada data | “Belum ada agenda di ruang ini.” Sebutkan nama ruang. | Tampilkan Buat Agenda bila diizinkan. Pengguna hanya baca dapat mengganti tanggal.
Memuat | Tampilkan kerangka daftar dan label ruang tujuan. Jangan tampilkan nilai lama. | Cegah pengiriman ganda. Umumkan status pemuatan kepada pembaca layar.
Koneksi terputus | “Perubahan belum tersimpan.” Pertahankan isian di formulir. | Coba lagi setelah tersambung. Periksa hasil sebelumnya agar transaksi tidak ganda.
Akses berakhir | “Konten ini tidak tersedia.” Tanpa nama penulis, judul atau cuplikan. | Kembali ke daftar yang masih sah. Bila keanggotaan berakhir, buka /ruang.
Drive penuh | “Unggahan belum selesai.” Tandai berkas yang gagal. | Kelola penyimpanan atau coba ulang hanya berkas gagal. Jangan tandai unggahan berhasil.
AI belum siap | “Diary tersimpan. Refleksi belum tersedia.” | Kembali ke jurnal atau coba lagi. Jika entri sudah dihapus, buang hasil terlambat.
Keluar keluarga | Tampilkan nama ruang, dampak pada konten dan status koneksi Drive. | Owner mengalihkan kepemilikan dahulu. Setelah keluar, hapus data ruang dari tampilan lalu buka P.

## Pemeriksaan sebelum desain visual

**Navigasi.** Uji pada lebar 360, 768 dan 1440 piksel. Pastikan tombol simpan dapat dijangkau saat papan ketik terbuka, fokus kembali setelah dialog ditutup, dan teks besar tidak menutupi pemilih ruang.

**Privasi.** Uji pengguna yang menjadi wali di A dan anggota biasa di B. Periksa tautan lama, tombol kembali, perpindahan dengan koneksi lambat, dan perubahan izin selama formulir terbuka.

**Batas rancangan.** Alur ini menggambarkan perilaku yang diharapkan. Persetujuan QR, pemulihan akun anak, retensi AI dan migrasi Drive masih memerlukan keputusan. Komponen pertama untuk tahap 07 adalah pemilih ruang, kartu konten, kontrol pembaca, formulir, dialog konfirmasi dan status layar.
