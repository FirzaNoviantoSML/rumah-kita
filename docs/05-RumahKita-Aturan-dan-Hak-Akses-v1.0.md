# RumahKita | Aturan bisnis dan matriks hak akses

## Adendum 30 Desember 2026 · Matriks yang diterapkan di Sprint 04

Setiap pemeriksaan memakai sesi sah, ruang dan ID objek terkait. Keanggotaan di ruang lain, hubungan keluarga dan ruang terakhir tidak memberikan izin. Seluruh hak berikut berlaku untuk keluarga aktif kecuali pemulihan.

| Tindakan | Owner | Admin | Member | Di luar keluarga |
|---|---|---|---|---|
| Lihat keluarga, identitas publik, izin sendiri | Ya | Ya | Ya | Tidak |
| Lihat peran anggota dan audit administratif | Ya | Ya | Tidak | Tidak |
| Lihat kelayakan calon Owner | Ya | Tidak | Tidak | Tidak |
| Ubah nama, lambang dan zona | Ya | Ya | Tidak | Tidak |
| Terbitkan, ganti, cabut QR dan putuskan permintaan orang lain | Ya | Ya | Tidak | Tidak |
| Keluarkan anggota | Admin atau Member | Hanya Member | Tidak | Tidak |
| Tunjuk atau cabut Admin | Ya | Tidak | Tidak | Tidak |
| Ajukan atau batalkan transfer | Ya | Tidak | Tidak | Tidak |
| Terima atau tolak transfer | Tidak | Jika dituju | Jika dituju | Tidak |
| Keluar | Setelah transfer | Ya | Ya | Tidak |
| Arsipkan dan pulihkan | Ya | Tidak | Tidak | Tidak |
| Baca atau ubah draf | Milik sendiri | Milik sendiri | Milik sendiri | Tidak |
| Pratinjau QR dan ajukan | Tidak dapat bergabung dua kali | Sama | Sama | Akun mandiri dengan QR sah |

**BR-02 dan BR-15.** D-25–33 menggantikan usulan lama. QR tunggal per keluarga, 24 jam, dapat digunakan bersama. Pencabutan atau penggantian menghasilkan `cancelled`, habis waktu menghasilkan `expired`. Keduanya final. Penolakan mengizinkan permohonan baru, maksimum 10 percobaan per profil per menit di proses API ini. ID anggota baru setelah keluar mencegah pemulihan izin dan draf lama.

**BR-03 dan D-09.** Draf tidak berpindah. Versi draf lama ditolak. Batas 720 jam dihitung dari perubahan terakhir. Draf pribadi tidak masuk audit. **D-16 dan D-32** membatasi identitas publik ke ID anggota dan nama. Admin tidak dapat menaikkan izin sendiri, menetapkan diri sebagai wali, mengubah Admin, mengeluarkan Admin atau Owner, mentransfer atau mengarsipkan. Tidak ada hak turunan atas diary, Drive, kas, kesehatan atau dokumen.

**D-23 dan D-29–31.** Verifikasi ulang per sesi dalam lima menit untuk memulai transfer, mengarsipkan dan menutup akun. Transfer memerlukan penerima mandiri aktif dewasa pada zona keluarga, diperiksa saat pengajuan dan penerimaan. Owner tetap sampai disetujui. Mantan Owner menjadi Member. Arsip memblokir aktivitas, membatalkan transfer dan QR, menyimpan keanggotaan untuk pemulihan Owner. Penutupan akun menonaktifkan akses dan mengakhiri sesi tanpa penghapusan permanen. Pemulihan Owner sengketa dan retensi akhir masih menunggu keputusan.

## Adendum v1.1 · 29 Desember 2026

[Keputusan Product Owner](12-development/DECISIONS.md) berlaku jika berbeda dengan draf v1.0. Cakupan berikut adalah spesifikasi pengembangan. Status aktual tersedia di [progres](12-development/PROGRESS.md).

| Acuan | Aturan yang berlaku |
|---|---|
| BR-01/13/17 · D-10/16 | Pisahkan USER, EDITOR dan SUPER_ADMIN dari peran keluarga. Editor hanya mengelola panduan, operasi SUPER_ADMIN memerlukan izin eksplisit. Server menghitung izin efektif. Daftar umum hanya ID anggota, nama, avatar dan hubungan yang diizinkan. Pisahkan data pengelola dan peran serta izin diri sendiri. Wali hanya memperoleh tambahan akses untuk anak terverifikasi. Tidak ada pengecualian diary. |
| BR-02 · D-03 | Owner/Admin membuat QR keluarga selama 24 jam. Pratinjau hanya nama, jenis dan foto bila ada. Satu permohonan tertunda per pengguna per keluarga. Peninjau Owner/Admin selain pemohon. Cabut atau kedaluwarsa membatalkan permohonan terkait. |
| BR-03/04/15 · D-01/02/04/06/09 | Draf otomatis milik pembuat, tetap di asal dan tertutup saat akses hilang. Persetujuan profil anak terpisah dari verifikasi wali. Aktivasi akun kelolaan hanya oleh wali terverifikasi di keluarga inti. PIN 6–12 digit, percobaan dibatasi. Pertahankan ID dan seluruh riwayat. Jangan menggabungkan profil atau mencocokkan akun otomatis lewat email. Keluarga aktif punya tepat satu Owner. Transfer atomik setelah verifikasi ulang Owner dan persetujuan anggota dewasa aktif yang memenuhi syarat. Owner terakhir harus mengalihkan atau menutup ruang sebelum keluar. |
| BR-05–08 · D-07/08 | Izin keluarga hanya untuk anggota aktif saat pemberian. Bergabung kembali memerlukan izin baru. Revisi akses terpisah dari isi, konflik 409. Perubahan pembaca saja tidak memicu AI. Tanpa persetujuan sah per versi, simpan tanpa analisis. Cabut izin dan abaikan pekerjaan lama. Hapus turunan saat penghapusan, larang pelatihan model. |
| BR-09/10 · D-12 | Tolak laporan bila usia tidak valid. Batas baca awal 18 tahun dapat diubah orang tua yang memiliki izin wali khusus. Konflik membekukan perubahan dengan aturan sah terakhir. Dewasa mulai 18, terpisah dari hubungan CHILD, akun kelolaan dan kewenangan kas. Hanya Owner menunjuk pencatat dewasa yang memenuhi syarat. Pemantauan jajan berhenti pada 18 kecuali pemilik akun menyetujui kelanjutannya. Wali tanpa hak kas memerlukan sumber alokasi berizin khusus. |
| BR-11/12 · D-13 | Mutasi positif maksimal 18 digit, string JSON dan bigint di database. Tolak anggaran selain tanggal satu. Referensi permanen unik, kunci sama dan muatan sama mengulang hasil, konflik muatan 409. Alokasi internal, belanja dihitung sekali dengan kategori bawaan Uang Jajan Anak. Koreksi lewat pembalikan tanpa hapus fisik. Satu struk satu transaksi setelah konfirmasi. |
| BR-13/14/16 · D-11/14/15 | Ikat aset ke ruang penyimpanan dan izin induk. Pemilik menyetujui migrasi Drive. Data kesehatan privat, kartu darurat pribadi dibagikan eksplisit tanpa penyalinan medis. Hitung ulang saran dan rekap saat izin sumber berubah. |

## Arsip v1.0 · 24 Desember 2026

**Tahap 05 · Draf 1.0 · 24 Desember 2026**

Acuan dokumen ini adalah RumahKita-PRD-v1.0.md, modul RK-01 sampai RK-33. Gunakan halaman 2–5 untuk menentukan siapa yang boleh melakukan suatu tindakan, halaman 6 untuk perubahan status keluarga, dan halaman 7 untuk pengujian.

## 01   Keputusan produk

Satu akun bisa memiliki ruang pribadi dan beberapa keluarga. Keuangan bersama hanya tersedia di keluarga inti. Orang tua menentukan ambang usia akses anak. Anak dapat mencatat jajan dan wali dapat memantau pengeluaran anak yang diasuh.

AI memproses diary privat untuk memberi saran kepada penulis. Isi, konteks, dan hasil analisis pribadi tetap rahasia. AI tidak menjalankan tindakan atas nama pengguna. Undangan keluarga menggunakan QR dan media disimpan di Google Drive.

## Model peran yang diusulkan

Peran | Kewenangan tambahan | Batas
--- | --- | ---
Owner | Mengalihkan kepemilikan, menunjuk admin, dan mengarsipkan ruang. | Tidak mewarisi akses ke jurnal, dokumen pribadi, atau akun Drive anggota.
Admin | Mengelola undangan dan anggota biasa di ruangnya. | Tidak dapat mengangkat admin lain, mencopot Owner, atau menetapkan dirinya sebagai wali.
Anggota | Menggunakan fitur yang diizinkan dan mengelola konten sendiri. | Hak di satu keluarga tidak berlaku di keluarga lain.
Wali | Mengelola profil dan uang jajan anak yang terhubung secara sah di ruang itu. | Sebutan Ayah atau Ibu di silsilah tidak cukup untuk memperoleh hak wali.
Anak | Mengelola jurnal dan jajan sendiri jika memiliki akun. | Profil tanpa login tidak bertindak sendiri. Wali mencatat jajan atas nama profil dengan identitas pencatat.

**Cara membaca matriks.** Owner dan Admin juga anggota. Wali dan anak adalah hubungan tambahan. Setiap sel menyebut pelaku yang diizinkan. Tanda “—” berarti tindakan tidak tersedia. Semua rincian operasional di halaman berikut adalah usulan penerapan keputusan produk.

# 02   Akun, keanggotaan, dan ruang

**BR-01 · Urutan pemeriksaan.** Periksa sesi, jenis ruang, keanggotaan aktif, hubungan dengan objek, lalu batas tindakan. Untuk ruang pribadi periksa pemilik akun. Tolak jika syarat tidak terpenuhi, data acuan hilang, atau terdapat larangan khusus.

Modul | Buat | Baca | Ubah | Hapus atau cabut
--- | --- | --- | --- | ---
RK-01 · Autentikasi | Pengunjung mendaftar | Pemilik akun | Pemilik setelah verifikasi | Pemilik menutup akun
RK-02 · Profil | Pemilik atau wali untuk profil kelolaan | Pemilik, wali sebatas profil kelolaan, anggota sebatas identitas publik ruang | Pemilik atau wali untuk kolom kelolaan | Pemilik mengajukan penutupan, wali melepas tautan
RK-03 · Keluarga | Pengguna mandiri | Anggota aktif | Owner dan Admin untuk detail umum | Owner mengarsipkan ruang
RK-04 · Pindah ruang | Sistem membuat pilihan sesi | Pemilik sesi | Pemilik memilih ruang aktif | Pemilik mengakhiri sesi
RK-05 · Undangan QR | Owner atau Admin | Pengelola dan pemindai sebatas pratinjau | Pengelola menerbitkan ulang | Owner atau Admin
RK-06 · Hak akses | Owner menunjuk Admin | Anggota melihat izin sendiri, pengelola melihat peran ruang | Owner mengubah peran | Owner mencabut peran
RK-07 · Beranda adaptif | Sistem menyusun kartu | Pengguna sesuai izin sumber | Pengguna mengatur tampilan | Pengguna menyembunyikan kartu

## Perubahan akses

**BR-02 · Undangan.** QR berlaku 24 jam sebagai usulan awal. Pemindaian menampilkan nama dan jenis keluarga. Setelah konfirmasi pengguna, status menjadi menunggu. Owner atau Admin selain pemohon menyetujui. QR yang dicabut membatalkan permintaan tertunda. Pemindaian berulang tidak membuat anggota ganda.

**BR-03 · Pindah ruang.** Simpan draf di ruang asal atau batalkan perpindahan. Bersihkan kartu lama, abaikan respons terlambat, dan periksa tujuan saat menyimpan. Perubahan tampilan usia tidak mengubah izin data.

**BR-04 · Akun kelolaan.** Klaim profil memerlukan verifikasi pemilik dan hubungan wali. Pertahankan ID profil dan riwayat jajan. Pemulihan akun oleh wali tidak boleh memberikan sesi yang membuka jurnal lama.

# 03   Diary, suasana hati, dan rekomendasi

**BR-05 · Hak penulis.** Diary baru berstatus privat. Penulis dapat memilih anggota tertentu atau satu keluarga. Usulan awal membatasi pembaca pada anggota aktif saat berbagi. Anggota baru memerlukan pemberian akses baru untuk entri lama.

Modul | Buat | Baca | Ubah | Hapus atau cabut
--- | --- | --- | --- | ---
RK-08 · Daily Mood | Pemilik akun | Penulis dan penerima terpilih | Penulis | Penulis
RK-09 · Diary | Pemilik akun | Penulis dan pembaca yang masih diizinkan | Hanya penulis, termasuk privasi | Penulis menghapus atau menarik akses
RK-10 · Kalender | Pengguna di ruangnya | Pembuat dan peserta | Pembuat, peserta mengubah respons sendiri | Pembuat membatalkan
RK-11 · Hari spesial | Pengguna di ruangnya | Pembuat dan penerima | Pembuat | Pembuat
RK-12 · Notifikasi | Sistem | Penerima | Penerima mengatur preferensi | Penerima menghapus dari kotak masuk
RK-13 · Panduan | Pengelola konten aplikasi | Pengguna untuk artikel umum, pemilik untuk saran personal | Pengelola artikel | Pengelola menarik artikel
RK-14 · Refleksi AI | Layanan AI untuk penulis | Penulis saja | Sistem membuat ulang saat revisi | Penulis, atau sistem saat sumber dihapus

## Batas pemrosesan

**BR-06 · Refleksi privat.** Jelaskan pemrosesan sebelum entri pertama. AI pribadi memproses versi tersimpan terbaru. Bahkan saat diary dibagikan, refleksi tetap milik penulis. Kegagalan AI tidak membatalkan penyimpanan diary.

**BR-07 · Larangan kebocoran.** Jangan gunakan diary sebagai sumber rekomendasi keluarga, termasuk untuk memilih waktu kirim, peringkat, atau topik. Wali tidak menerima sinyal bahwa anak menulis. Kalender bersama dapat memicu saran secara independen.

**BR-08 · Tarik akses.** Periksa ulang izin saat membuka pencarian, notifikasi, lampiran, dan tautan lama. Setelah penghapusan, singkirkan hasil turunan dan abaikan pekerjaan AI yang selesai terlambat. Catatan audit tidak memuat teks, ringkasan, atau isi rekaman.

# 04   Keuangan inti dan penyimpanan

**BR-09 · Hak baca kas.** Anggota keluarga inti selain anak dapat membaca buku kas bersama. Untuk hubungan anak, bandingkan usia pada tanggal lokal keluarga dengan ambang pilihan orang tua di ruang tersebut. Jika ambang atau tanggal lahir belum valid, tutup laporan untuk anak. Uang jajannya sendiri tetap tersedia.

Modul | Buat | Baca | Ubah | Hapus atau cabut
--- | --- | --- | --- | ---
RK-15 · Google Drive | Pemilik Drive menghubungkan akun | Pemilik melihat koneksi, penerima sesuai izin berkas | Pemilik mengatur koneksi | Pemilik mencabut koneksi
RK-16 · Keuangan | Pencatat kas | Pembaca kas | Pencatat mengoreksi entri sendiri | Pencatat membalik entri sendiri
RK-17 · Uang jajan | Wali memberi alokasi, anak mencatat belanja | Anak terkait dan wali aktifnya | Pembuat mengoreksi catatan sendiri | Pembuat membalik catatan sendiri
RK-18 · Tabungan | Pencatat kas | Pembaca kas | Pembuat yang masih berizin | Pembuat mengarsipkan target
RK-19 · Scan struk | Pencatat kas memindai | Pengunggah sebelum konfirmasi | Pengunggah memeriksa hasil | Pengunggah membatalkan draf

## Pencatatan dan batas umur

**BR-10 · Pisahkan baca dan tulis.** Usulan awal memberi hak pencatat kepada anggota dewasa yang memiliki akses baca dan ditunjuk Owner. Pencapaian ambang usia hanya membuka laporan. Catat perubahan ambang beserta pelaku dan waktu. Jika ambang dinaikkan, periksa ulang akses termasuk ekspor dan kartu AI.

**BR-11 · Satu pengeluaran.** Alokasi Rp100.000 memindahkan dana dari kas ke saldo jajan. Belanja Rp25.000 menyisakan Rp75.000. Laporan gabungan menghitung Rp25.000 sekali dan menampilkan total kategori tanpa rincian anak. Jika dibatalkan, buat transaksi pembalik yang merujuk transaksi asli. Tolak saldo negatif.

**BR-12 · Struk dan berkas.** Hanya konfirmasi pengguna yang membuat transaksi. Konfirmasi ulang untuk struk yang sama tidak menambah transaksi kedua. Lampiran mengikuti izin objek induk. Jika Drive penuh, tampilkan kegagalan dan izinkan mencoba ulang tanpa menggandakan catatan.

# 05   Konten bersama dan data sensitif

**BR-13 · Ruang konten.** “Anggota” selalu berarti anggota aktif ruang terkait. Di ruang pribadi, hanya pemilik yang berwenang. Penerima harus tetap memenuhi izin objek induk. Pelaku yang mengunggah media bertanggung jawab memilih tujuan berbagi.

Modul | Buat | Baca | Ubah | Hapus atau cabut
--- | --- | --- | --- | ---
RK-20 · Kenangan | Anggota | Penerima album | Pembuat album atau pemilik media sendiri | Masing-masing menghapus objek sendiri
RK-21 · Liburan | Anggota | Peserta | Penyelenggara | Penyelenggara membatalkan
RK-22 · Darurat | Pemilik kartu | Pemilik dan kontak yang dipilih | Pemilik | Pemilik mencabut akses
RK-23 · Tugas | Anggota | Pembuat dan pelaksana | Pembuat, pelaksana untuk status | Pembuat
RK-24 · Belanja | Anggota | Anggota | Anggota menandai, pembuat menyunting | Pembuat
RK-25 · Voting | Anggota | Peserta | Pembuat sebelum suara pertama, peserta untuk suara sendiri sebelum tutup | Pembuat membatalkan dengan riwayat
RK-26 · Silsilah | Owner atau Admin | Anggota ruang | Owner atau Admin | Pengelola melepas relasi
RK-27 · Kesehatan | Pemilik atau wali profil kelolaan | Pemilik, wali profil kelolaan dan penerima pilihan | Pemilik atau wali profil kelolaan | Pemilik atau wali profil kelolaan
RK-28 · Dokumen | Pemilik dokumen | Pemilik dan penerima pilihan | Pemilik | Pemilik
RK-29 · Resep | Anggota | Penerima resep | Penulis | Penulis
RK-30 · Kapsul waktu | Pengirim | Pengirim, penerima setelah waktu buka | Pengirim sebelum waktu buka | Pengirim menarik sebelum dibuka
RK-31 · Rekaman suara | Pembuat konten induk | Pembaca konten induk | Pembuat | Pembuat
RK-32 · Rekap keluarga | Sistem | Anggota sesuai izin sumber | Sistem menghitung ulang | Sistem menarik hasil kedaluwarsa
RK-33 · Saran lanjutan | Sistem | Penerima sesuai izin sumber | Sistem menyegarkan | Penerima menyembunyikan

**BR-14 · Pengecualian.** Liburan keluarga besar hanya menampilkan estimasi yang dibagikan. Kartu darurat tidak meminta lokasi dan tidak otomatis menyalin data medis. Kapsul waktu memerlukan pemeriksaan penerima dan waktu pada berkas asli.

# 06   Ketika hubungan keluarga berubah

**BR-15 · Keanggotaan.** Permintaan yang menunggu, ditolak, atau dicabut tidak memberi akses. Saat anggota keluar atau dikeluarkan, cabut izin ruang, pengingat, dan tautan internalnya. Bergabung kembali memerlukan persetujuan baru.

Peristiwa | Tindakan yang diusulkan | Data yang dipertahankan atau dibatasi
--- | --- | ---
Anggota keluar | Anggota dapat keluar sendiri. Owner atau Admin dapat mengeluarkan anggota biasa. Hanya Owner dapat mencopot Admin. | Jurnal pribadi tetap milik penulis. Putuskan pembagian jurnal ke ruang lama. Transaksi bersama tetap tercatat.
Owner pindah | Calon pengganti dewasa menerima pengalihan sebelum Owner lama keluar. Jika belum ada penerima, tahan pengalihan. | Hak admin dan kepemilikan Drive tidak ikut berpindah otomatis.
Anak menikah | Izinkan keluarga inti baru tanpa keluar dari keluarga lama. | Data dan peran lama tetap terpisah. Pasangan tidak mewarisi akses keluarga asal.
Orang tua berpisah | Perbarui hubungan wali melalui verifikasi terpisah. Bekukan perubahan yang disengketakan sampai selesai ditinjau. | Anak dapat berada di dua keluarga. Saldo dan hak wali berlaku per ruang. Perubahan silsilah tidak mengubah izin.
Anggota meninggal | Setelah verifikasi, nonaktifkan akses akun dan tawarkan profil kenangan. Jika Owner, gunakan pemulihan kepemilikan terverifikasi. | Simpan konten bersama sesuai izin. Jangan menyerahkan diary privat, kredensial, atau refleksi AI kepada keluarga.
Pengelola Drive keluar | Inventarisasi berkas bersama, minta izin pemilik untuk migrasi, lalu periksa salinan dan hak penerima. | Cabut akses aplikasi segera. Tandai berkas yang masih dapat dibuka lewat Drive. Jangan pindahkan berkas privat.

## Batas kendali aplikasi

**BR-16 · Pencabutan berkas.** Bedakan pencabutan izin aplikasi dan izin langsung di Drive. Jika izin langsung masih ada, tampilkan status belum tuntas kepada pemilik. Salinan yang sudah diunduh penerima tidak dapat ditarik melalui aplikasi.

**BR-17 · Riwayat perubahan.** Untuk perubahan peran, wali, usia, dan transaksi, simpan ID pelaku, ruang, tindakan, waktu, serta hasil. Batasi tampilan riwayat menurut objek. Jangan merekam aktivitas diary ke riwayat keluarga.

# 07   Skenario uji dan keputusan terbuka

Skenario berikut adalah spesifikasi pengujian. Jalankan pada antarmuka dan layanan backend setelah implementasi. U-01 sampai U-07 mengikuti PRD. Uji tambahan memeriksa konflik peran dan perubahan keanggotaan.

Uji | Kondisi dan tindakan | Hasil yang harus terlihat
--- | --- | ---
U-01 | Admin sekaligus wali membuka diary privat anak. | Tolak tanpa judul, lampiran, maupun petunjuk keberadaan diary.
U-02 | Hanya isi diary privat yang berbeda pada dua keluarga uji. | Masukan, pemicu, dan prioritas saran keluarga tetap sama.
U-03 | Hapus diary sebelum analisis selesai. | Hasil terlambat tidak muncul di aplikasi.
U-04 | Buka keluarga besar ketika kas keluarga inti masih dimuat. | Tidak ada saldo, ekspor, atau saran kas dari ruang asal.
U-05 | Batas 17 tahun. Uji sehari sebelumnya, saat ulang tahun, lalu naikkan batas menjadi 18. | Akses baca berubah dari ditolak, diizinkan, lalu ditolak. Hak tulis tetap tertutup.
U-06 | Anak keluar lalu wali memakai tombol kembali. | Jurnal dan refleksi lama tidak muncul.
U-07 | Cabut izin aplikasi saat tautan langsung Drive masih aktif. | Aplikasi menolak akses dan melaporkan izin Drive yang tersisa.
U-08 | Pindai QR dua kali, lalu cabut sebelum disetujui. | Satu permintaan dibatalkan. Persetujuan lama gagal.
U-09 | Wali di ruang A meminta rincian jajan anak di B tanpa hubungan wali di B. | Tolak meskipun akun anak sama.
U-10 | Konfirmasi struk dua kali dan balik transaksi sekali. | Satu beban dan satu pembalik. Total bersih nol.
U-11 | Penerima kapsul keluar sebelum waktu buka. | Tidak ada pengiriman atau akses berkas pada waktu buka.

## Keputusan yang masih perlu disepakati

**Sebelum P0.** Tetapkan persetujuan dan masa berlaku QR, verifikasi wali, pemulihan akun anak, serta persetujuan, penyedia, dan masa simpan pemrosesan AI.

**Sebelum P1–P2.** Tentukan penengah bila wali berbeda pendapat, akhir pemantauan jajan setelah anak mandiri, pengelola kas, prosedur migrasi Drive, serta bukti untuk pemulihan Owner dan profil kenangan.


## Adendum Sprint 05 · 30 Desember 2026, direvisi 1 Januari 2027

Matriks profil anak dan wali yang diterapkan di server (migrasi 008 dan 009). Peran keluarga, hubungan keluarga, status wali, status akun kelolaan, kategori usia, preferensi tampilan dan izin efektif dipisahkan. Kategori usia (D-37): `child` 0–12, `teen` 13–17, `adult` 18–59, `elderly` 60 ke atas, `unknown`. Tampilan anak, remaja, dewasa dan lansia hanya preferensi dan tidak memberi atau mengurangi izin. Pernyataan `confirmed` pada status wali hanyalah pengakuan operasional, bukan bukti perwalian hukum (D-34).

| Tindakan | Owner | Admin | Wali sah | Member | Akun kelolaan |
|---|---|---|---|---|---|
| Buat profil anak | Ya | Ya | Tidak | Tidak | Tidak |
| Lihat daftar anak | Semua anak | Semua anak | Anak yang diwalikan | Tidak (kosong) | Tidak |
| Lihat tanggal lahir dan username anak | Hanya bila wali | Hanya bila wali | Ya | Tidak | Tidak |
| Ubah nama dan tampilan | Ya, selama belum 18 dan belum akun mandiri | Sama | Sama | Tidak | Tidak |
| Ubah tanggal lahir | Hanya bila wali | Hanya bila wali | Ya | Tidak | Tidak |
| Ajukan status wali (verifikasi ulang) | Ya, boleh untuk dirinya | Ya, boleh untuk dirinya | Tidak | Tidak | Tidak |
| Setujui pengajuan wali (verifikasi ulang) | Ya, bila bukan pengaju dan bukan calon | Sama | Tidak | Tidak | Tidak |
| Batalkan pengajuan atau akhiri wali | Ya | Ya, tidak untuk wali yang Owner | Tidak | Tidak | Tidak |
| Aktifkan akun kelolaan (keluarga inti) | Hanya bila wali sah | Hanya bila wali sah | Ya, verifikasi ulang | Tidak | Tidak |
| Atur ulang PIN, nonaktifkan login | Hanya bila wali sah | Hanya bila wali sah | Ya, verifikasi ulang, selama anak belum 18 dan akun masih kelolaan | Tidak | Tidak |
| Ganti PIN sendiri | n/a | n/a | n/a | n/a | Ya, dengan PIN lama |
| Ajukan akun mandiri (email, kata sandi, PIN) | n/a | n/a | n/a | n/a | Ya, usia 13 tahun ke atas dengan tanggal lahir diketahui |
| Putuskan permintaan akun mandiri 13–17 tahun | Hanya bila wali sah | Hanya bila wali sah | Ya, verifikasi ulang | Tidak | Tidak |
| Buat atau gabung keluarga, keluar, kelola, tutup akun | Ya | Sesuai D-32 | Sesuai perannya | Keluar | **Tidak** (D-38) |
| Baca diary privat, kesehatan, dokumen, Drive, refleksi AI anak lewat peran | Tidak | Tidak | **Tidak** | Tidak | Hanya pemilik |

Aturan dua pihak: persetujuan wali harus dari Owner atau Admin yang bukan pengaju dan bukan calon wali, dijaga constraint `guardians_two_party`. Pengajuan yang belum disetujui tidak memberi wewenang apa pun. Keluarga dengan satu pengelola belum dapat memperoleh wali sah (usulan D-39). Calon wali adalah anggota aktif ruang yang sama, bukan anak, berusia 18 tahun ke atas dan memakai akun mandiri. Status wali berakhir saat wali atau anak keluar atau dikeluarkan atau wali dicabut, dan tidak dipulihkan oleh bergabung kembali dengan ID anggota baru. Akun kelolaan hanya berfungsi selama anak berada di keluarga inti aktif yang punya wali sah. Pada usia 18 wewenang wali atas akun berakhir dan anak tetap dapat masuk dengan PIN-nya.

**Konversi ke akun mandiri (D-36).** Usia 0–12 dan tanggal lahir tidak diketahui: tidak ada. 13–17: email dibuktikan dengan kode, lalu wali sah menyetujui. 18 ke atas: selesai setelah email terbukti. Hasilnya: profil, ruang pribadi, keanggotaan dan hubungan keluarga tetap, PIN dan semua sesi dicabut, wali tidak lagi dapat mengatur ulang kredensial dan hanya melihat profil. Alamat yang sudah terdaftar tidak digabung. Klaim profil tanpa login tidak tersedia (D-41).

**Keterbatasan privasi yang diketahui (D-35, D-40).** Peran wali, Owner dan Admin tidak memberi akses diary. Namun wali yang mengatur ulang PIN menentukan PIN baru dan dapat memakainya untuk masuk sebagai anak. Perlindungan diary setelah reset PIN **belum terpenuhi** dan diary Sprint 06 menunggu keputusan D-40.


## Adendum penutupan keamanan Sprint 05 · 2 Januari 2027

Menggantikan bagian yang bertentangan dalam adendum Sprint 05 di atas.

- **Status wali:** pengajuan, deklaratif, terverifikasi internal, dicabut. Wali terverifikasi internal memerlukan dua pihak (penyetuju Owner atau Admin yang bukan pengaju dan bukan calon). **Wali deklaratif** hanya untuk Owner yang satu-satunya pengelola keluarga inti, untuk dirinya, dengan verifikasi ulang dan pernyataan tanggung jawab. Wali deklaratif tidak membaca diary, tidak membuka Diary Vault, tidak mengklaim profil, tidak menyetujui konversi dan tidak naik otomatis menjadi terverifikasi. Pengelola yang dikeluarkan atau diturunkan tidak membuka jalur deklaratif.
- **Konversi akun kelolaan ke mandiri:** diblokir (D-44) sampai pembuktian identitas independen tersedia. Baris konversi pada matriks di atas tidak berlaku saat ini.
- **Di bawah 18 tahun atau tanggal lahir tidak diketahui:** tidak membuat keluarga dan tidak menjadi Owner atau Admin. Bergabung, melihat, draf, keluar dan tutup akun tetap tersedia. Akun mandiri tidak otomatis berarti dewasa.
- **Reset PIN oleh wali** hanya selama anak di bawah 18 tahun dan akun masih kelolaan. Wali yang menentukan PIN dapat masuk sebagai anak. Perlindungan diary menunggu Diary Vault (D-40). Tidak ada jalur diary yang aktif.
