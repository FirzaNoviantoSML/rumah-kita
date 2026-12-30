# RumahKita | Dokumen kebutuhan produk

## Adendum 30 Desember 2026 · RK-01 dan RK-03–06

Acuan kebijakan adalah [D-19–33](12-development/DECISIONS.md). Uji pembuatan lebih dari satu keluarga inti dan besar oleh akun yang sama, peran berbeda per ruang, perpindahan saat respons tertunda, tautan lama, dan pencabutan saat layar terbuka. Uji nama dan lambang, draf privat yang kedaluwarsa 30 hari sejak edit, pembatalan pindah saat simpan gagal dan akses setelah bergabung kembali.

QR berlaku 24 jam untuk banyak pemohon. Harus ada keputusan per pemohon. Setelah penolakan boleh mengajukan kembali dengan QR sah. Penggantian, pencabutan atau kedaluwarsa mengakhiri permintaan yang menunggu. Pratinjau hanya nama dan jenis. Uji kamera ditolak, unggah gambar lokal dan kode manual.

Owner terverifikasi ulang mengajukan transfer 24 jam. Anggota aktif mandiri berusia 18 tahun atau lebih harus menerima sendiri. Saat berhasil, Owner lama menjadi Member. Tolak penutupan akun selama masih ada kepemilikan keluarga. Uji arsip lunak, pemulihan, penolakan aktivitas baru, dan terjaganya data pribadi. Lihat [kriteria dan bukti](12-development/SPRINT-04.md).

## Adendum v1.1 · 29 Desember 2026

[Keputusan Product Owner](12-development/DECISIONS.md) berlaku jika berbeda dengan draf v1.0. Cakupan berikut adalah spesifikasi pengembangan. Status aktual tersedia di [progres](12-development/PROGRESS.md).

| Modul | Perubahan kriteria penerimaan |
|---|---|
| RK-01–04 | Nama 1–100 karakter setelah trim saat daftar email, verifikasi wajib dengan kirim ulang, nama dapat diubah dan tanggal lahir diisi saat onboarding. Akun, profil dan ruang pribadi dibuat atomik. Lanjutkan onboarding yang tertunda, kemudian gunakan ruang terakhir yang sah atau pribadi. Uji keluar satu dan semua perangkat serta sinkronisasi antartab. |
| RK-02–07 | Persetujuan QR 24 jam oleh Owner/Admin selain pemohon. Uji pencabutan dan kedaluwarsa saat menunggu. Wali mengajukan profil, pengelola menyetujui, hubungan diverifikasi terpisah. Peralihan akun mempertahankan seluruh riwayat. Uji transfer Owner dengan persetujuan dan verifikasi ulang, serta daftar anggota sesuai pelaku. |
| RK-08/09/13/14 | Menulis tetap tersedia tanpa persetujuan AI. Jika sah, proses isi tersimpan termasuk privat secara asinkron untuk penulis. Tanpa pelatihan model. Pisahkan konflik revisi isi dan akses. Uji beberapa penerima, keluar dan bergabung kembali tanpa izin lama. Pencarian isi boleh ditunda sampai terlindungi. |
| RK-04/10–12/21/23 | Uji simpan otomatis draf privat selama 30 hari sejak perubahan terakhir di ruang asal, pengecualian agenda berulang, pembatalan pengingat lama serta baca dan ubah preferensi. Jendela kejadian tugas bergulir 30 hari. |
| RK-15/20/28/30/31 | Uji penyimpanan pribadi dan keluarga terpisah, klasifikasi, batas awal 25 MiB per berkas yang bisa diubah, serta izin aplikasi dan Drive. Keluar tidak menghapus berkas pribadi. |
| RK-16–19 | Ambang baca bawaan 18, dapat diubah wali berizin. U-05 dengan 17 tetap menguji pengaturan khusus. Tambahkan uji dewasa dengan hubungan CHILD, berakhirnya pemantauan jajan, kategori “Uang Jajan Anak”, anggaran tanggal satu, 409 saat muatan berbeda dan pratinjau lengkap sebelum konfirmasi tunggal. |
| RK-22/27–29 | Kartu darurat pribadi dengan pilihan penerima keluarga. Kesehatan privat secara bawaan. Dokumen memiliki kategori serta penerima. Resep memiliki cerita dan bisa dibagikan secara eksplisit. |
| RK-32/33 | Mulai dengan agenda. Perluasan meliputi keuangan, liburan, pengasuhan, hari spesial, resep dan kenangan. Hitung ulang saran dan rekap setelah izin sumber berubah. |

U-01–07 tetap berlaku bersama U-08–11 tahap 05. Kebijakan yang ditunda terbatas pada rincian D-04, D-06, D-07 dan D-11. Batas 18 tahun untuk kedewasaan adalah aturan awal aplikasi.

## Arsip v1.0 · 24 Desember 2026

**Versi 1.0 · 24 Desember 2026 · Draf untuk ditinjau**

RumahKita membantu pasangan dan keluarga mengatur kegiatan, memahami pengeluaran, dan menyimpan cerita bersama. Anggota tetap memiliki ruang pribadi meski tergabung dalam beberapa keluarga.

## 01   Tujuan dan batas produk

Pengguna baru dapat mulai menulis jurnal tanpa mengundang siapa pun. Setelah bergabung, mereka bisa menyusun agenda bersama dan menentukan cerita yang ingin dibagikan. Orang tua dapat mendampingi anak mengelola uang jajan.

**Keputusan produk.** Website responsif diluncurkan lebih dahulu, disusul Android dan iOS. Semua fitur gratis. Desain memakai warna pastel hangat dengan tampilan adaptif untuk anak, remaja, dewasa, dan lansia.

**Di luar lingkup.** Tidak ada gamifikasi, percakapan antaranggota, chatbot, pelacakan lokasi, atau tindakan otomatis oleh AI. Asisten memberi saran. Pengguna yang memutuskan dan menyimpan perubahan.

## Peta rilis yang diusulkan

Tahap | Hasil yang dapat dicoba pengguna | Modul
--- | --- | ---
P0 · Versi awal | Masuk, berganti keluarga, membuat agenda, serta menulis diary dan menerima refleksi pribadi. | RK-01–14
P1 · Kegiatan keluarga | Mengatur uang jajan dan liburan, menyimpan foto, membuka kontak darurat, serta membagi tugas. | RK-15–25
P2 · Riwayat keluarga | Merawat silsilah, dokumen, resep, rekaman suara, kapsul waktu, serta rangkuman keluarga. | RK-26–33

## Cara membaca dokumen

Halaman 2 memetakan ruang dan pengguna. Halaman 3–6 merinci 33 modul. Halaman 7 memuat uji privasi. Halaman 8 memuat ukuran keberhasilan dan keputusan terbuka. Kode RK menghubungkan kebutuhan dengan skenario uji.

Urutan rilis, detail perilaku, dan target pengujian adalah usulan kerja. Dokumen ini belum menetapkan teknologi, vendor AI, atau batas usia bawaan.

# 02   Pengguna dan ruang aktif

Satu akun dapat memiliki peran berbeda di setiap keluarga. Misalnya, Budi adalah ayah di rumahnya sendiri, anak di keluarga orang tuanya, dan cucu di keluarga besar. Ia dapat berpindah ruang tanpa masuk ulang.

## Batas data setiap ruang

Ruang | Aktivitas utama | Batas akses
--- | --- | ---
Pribadi | Menulis diary, mencatat suasana hati, dan membaca panduan. | Tetap tersedia tanpa keluarga. Bergabung tidak membagikan catatan lama.
Keluarga inti | Mengelola agenda, kenangan, keuangan, dan uang jajan. | Keuangan terlihat bagi anggota yang memenuhi aturan usia di ruang itu.
Keluarga besar | Merencanakan acara, liburan, dan album lintas generasi. | Tidak ada buku kas, saldo, atau laporan keluarga inti, termasuk lewat rekomendasi.

## Alur pertama kali masuk

1. Pengguna masuk melalui email, Google, atau Apple, lalu mengisi profil dan memilih tampilan. Aplikasi menjelaskan pemrosesan diary sebelum entri pertama.

2. Pengguna dapat langsung membuka ruang pribadi, membuat keluarga inti atau besar, atau memindai QR undangan. Izin kamera yang ditolak tidak menghalangi penggunaan ruang pribadi.

3. Setelah bergabung, nama keluarga aktif muncul di header dan formulir berbagi. Perpindahan ruang memuat ulang data, izin, serta rekomendasi sesuai tujuan.

## Akun anak dan peran pengelola

Anak dapat menggunakan akun mandiri, akun yang dikelola wali, atau profil tanpa login. Profil tanpa login tidak dapat menulis diary sendiri. Saat profil diklaim, riwayat uang jajan tetap terhubung ke identitas yang sama.

Usulan peran operasional mencakup pemilik, admin, dan anggota. Hubungan wali–anak dicatat terpisah. Izin mengundang anggota tidak memberi akses ke diary privat atau hak mengubah transaksi orang lain.

**Kasus uji lintas ruang.** Saat Budi mengisi agenda keluarga A lalu beralih ke B, aplikasi menawarkan untuk menyimpan draf di A atau membatalkan perpindahan. Agenda tidak boleh tersimpan di B tanpa pilihan baru.

# 03   P0 · Akun dan akses keluarga

**Tujuan pengguna.** Saya ingin masuk, memilih ruang yang tepat, dan mengundang keluarga tanpa membuat akun baru untuk setiap ruang.

ID dan modul | Perilaku yang dibutuhkan | Kriteria penerimaan
--- | --- | ---
RK-01 · Autentikasi | Sediakan pendaftaran dan login email, Google, dan Apple serta pemulihan akun email. | Ketiga metode membuka akun yang sesuai. Pembatalan login tidak membuat sesi. Setelah keluar, halaman pribadi meminta login ulang.
RK-02 · Profil | Simpan nama panggilan, tanggal lahir, dan preferensi tampilan. Dukung tiga jenis akun anak. | Perubahan nama terlihat di semua ruang. Mengubah tampilan dewasa tidak membuka akses keuangan anak.
RK-03 · Keluarga | Buat keluarga inti atau besar, kelola anggota, dan sediakan opsi keluar. | Anggota yang keluar kehilangan akses ke ruang tersebut. Diary pribadinya tetap dapat dibuka.
RK-04 · Pindah ruang | Tampilkan ruang pribadi dan semua keluarga yang diikuti. | Saat berganti ruang, saldo dan kartu keluarga lama langsung hilang meskipun data keluarga baru masih dimuat.
RK-05 · Undangan QR | Admin membuat dan mencabut QR. Pemindai melihat nama serta jenis keluarga sebelum mengonfirmasi. | QR yang dicabut atau kedaluwarsa ditolak. Pemindaian ulang oleh anggota yang sama tidak membuat keanggotaan ganda.
RK-06 · Hak akses | Periksa keanggotaan, ruang, kepemilikan, serta izin tindakan di server. | Mengakses tautan milik keluarga lain ditolak tanpa menampilkan judul, cuplikan, atau lampiran.
RK-07 · Beranda adaptif | Sesuaikan prioritas kartu untuk empat kelompok usia. Sediakan pilihan tampilan manual. | Mode anak menonjolkan mood dan agenda. Mode lansia memperbesar teks. Semua mode mempertahankan izin akun.

## Saat belum ada keluarga

Beranda menawarkan tindakan pertama yang bisa langsung dilakukan, seperti menulis diary atau mencatat mood. Tombol membuat keluarga dan memindai QR tetap tersedia tanpa memaksa pengguna menyelesaikan keduanya.

# 04   P0 · Jurnal, agenda, dan panduan

**Tujuan pengguna.** Saya ingin mencatat perasaan, menentukan siapa yang boleh membaca, dan menerima saran yang relevan tanpa mengungkapkan cerita saya.

ID dan modul | Perilaku yang dibutuhkan | Kriteria penerimaan
--- | --- | ---
RK-08 · Daily Mood | Catat perasaan harian dan catatan singkat. Pilih apakah mood dibagikan. | Perubahan mood tersimpan pada tanggal yang dipilih. Mood pribadi tidak muncul di beranda keluarga.
RK-09 · Diary | Buat, sunting, hapus, dan cari entri. Pilih privat, anggota tertentu, atau satu keluarga. | Entri baru berawal privat. Setelah akses dicabut, pembaca lama tidak dapat membuka entri melalui tautan atau pencarian.
RK-10 · Kalender | Buat agenda pribadi atau bersama dengan waktu, peserta, dan pengingat. | Mengubah waktu memperbarui agenda peserta. Pembatalan menghentikan pengingat lama.
RK-11 · Hari spesial | Simpan ulang tahun, hari jadi, dan tanggal khusus dengan hitung mundur. | Acara tahunan muncul sekali pada tahun berikutnya. Hitung mundur mengikuti tanggal lokal pengguna.
RK-12 · Notifikasi | Sediakan pusat notifikasi dan preferensi per kategori. | Pengingat yang dimatikan tidak dikirim. Membuka notifikasi lama memeriksa ulang izin penerima.
RK-13 · Panduan | Sajikan tips keluarga berdasarkan topik serta panduan personal dari refleksi AI. | Pengguna tanpa diary tetap dapat membaca panduan umum. Saran personal hanya muncul bagi pemiliknya.
RK-14 · Refleksi AI | Proses setiap diary yang disimpan, termasuk entri privat, untuk rekomendasi penulis. | Jika AI gagal, entri tetap tersimpan. Percobaan ulang tidak menggandakan saran atau memakai versi lama.

## Contoh pengalaman penulis

Dina menyimpan catatan privat tentang hari yang melelahkan. Hanya Dina melihat saran untuk mengambil jeda. Keluarganya tidak menerima pemberitahuan, perubahan prioritas kartu, atau petunjuk bahwa Dina baru saja menulis.

# 05   P1 · Keuangan dan aktivitas bersama

**Tujuan pengguna.** Saya ingin keluarga mengetahui aliran dana, melihat sisa uang jajan, dan menyiapkan kegiatan bersama tanpa menghitung transaksi dua kali.

ID dan modul | Perilaku yang dibutuhkan | Kriteria penerimaan
--- | --- | ---
RK-15 · Google Drive | Hubungkan Drive terpisah dari login. Pilih penyimpanan sesuai pemilik media. | Jika kuota penuh atau akses dicabut, unggahan ditandai gagal. Coba ulang tidak menggandakan berkas.
RK-16 · Keuangan | Catat pemasukan, pengeluaran, kategori, anggaran, dan tagihan keluarga inti. | Anak di bawah batas pilihan orang tua tidak melihat laporan. Saat memenuhi batas, ia dapat membaca tanpa otomatis memperoleh hak edit.
RK-17 · Uang jajan | Wali mengalokasikan saldo. Anak mencatat belanja. Wali melihat rincian anak yang diasuh. | Alokasi Rp100.000 dan belanja Rp25.000 menyisakan Rp75.000. Pengeluaran gabungan hanya Rp25.000.
RK-18 · Tabungan | Tetapkan target, nominal setoran, dan tenggat. | Setoran Rp200.000 dari target Rp1 juta menampilkan 20%. Koreksi setoran memperbarui progres.
RK-19 · Scan struk | AI mengisi pratinjau toko, tanggal, item, total, dan kategori. | Pengguna dapat mengoreksi hasil. Batal tidak mencatat transaksi. Konfirmasi ganda hanya mencatat sekali.
RK-20 · Kenangan | Susun foto dan video menurut album, tanggal, serta agenda. | Peserta yang berhak dapat membuka album. Anggota ruang lain tidak melihat gambar kecil.
RK-21 · Liburan | Tentukan peserta, tanggal, rencana harian, biaya, dan checklist. | Jadwal masuk kalender sekali. Keluarga besar dapat melihat estimasi perjalanan tanpa akses kas keluarga inti.
RK-22 · Darurat | Sediakan kontak cepat dan kartu informasi yang dipilih pemilik. | Tindakan panggil menampilkan nomor tujuan tanpa meminta lokasi. Data medis tersembunyi secara bawaan.
RK-23 · Tugas | Bagi tugas, tenggat, dan pengulangan. | Menyelesaikan tugas hari ini tidak menutup tugas minggu depan.
RK-24 · Belanja | Tambahkan dan tandai belanjaan bersama. | Status terbeli terlihat bagi keluarga tanpa otomatis mencatat pengeluaran.
RK-25 · Voting | Tetapkan opsi, peserta, dan waktu tutup. | Satu suara per peserta. Perubahan mengganti suara lama sebelum batas waktu.

# 06   P2 · Kenangan dan riwayat keluarga

**Tujuan pengguna.** Saya ingin menjaga cerita lintas generasi dan membagikan informasi penting hanya kepada anggota yang tepat.

ID dan modul | Perilaku yang dibutuhkan | Kriteria penerimaan
--- | --- | ---
RK-26 · Silsilah | Hubungkan profil orang tua, anak, dan pasangan dalam pohon interaktif. | Sistem menolak hubungan yang membuat seseorang menjadi leluhurnya sendiri. Profil tanpa akun dapat ditampilkan.
RK-27 · Kesehatan | Catat alergi, jadwal obat, dan pemeriksaan dengan pilihan penerima. | Hanya orang yang ditunjuk dapat membuka rincian. Pengingat umum tidak menyebut kondisi medis.
RK-28 · Dokumen | Simpan dokumen penting di Drive dengan kategori, izin, dan tanggal kedaluwarsa. | Pengingat hanya diterima pihak berhak. Jika berkas hilang, aplikasi menampilkan status dan pilihan hubungkan ulang.
RK-29 · Resep | Simpan bahan, langkah, porsi, dan cerita keluarga. | Pengguna memilih bahan sebelum menambahkannya ke daftar belanja ruang aktif.
RK-30 · Kapsul waktu | Tentukan isi, penerima, dan waktu pembukaan. | Sebelum waktunya, penerima tidak dapat membuka isi melalui tautan langsung. Izin diperiksa lagi saat membuka.
RK-31 · Rekaman suara | Rekam, tinjau, dan lampirkan suara pada diary atau album. | Penolakan mikrofon tidak menghapus teks. Rekaman mengikuti hak akses entri induk.
RK-32 · Rekap keluarga | Buat ringkasan bulanan dan tahunan dari acara serta kenangan bersama. | Rekap mengecualikan diary privat dan konten yang izinnya sudah dicabut. Periode kosong tidak menghasilkan aktivitas fiktif.
RK-33 · Saran lanjutan | Berikan saran otomatis untuk agenda, pengeluaran, liburan, dan pengasuhan. | Kartu menyebut sumber yang boleh dilihat penerima. AI tidak membuat agenda atau transaksi sendiri.

## Ketergantungan yang perlu diuji

Sebelum rilis kapsul waktu dan dokumen, uji hak akses berkas langsung di Drive. Jika penerima sudah memiliki akses langsung ke berkas, menyembunyikan tombol di RumahKita tidak cukup untuk menjaga kerahasiaan.

# 07   Privasi dan pengujian lintas modul

## Aturan pemrosesan diary

AI membaca diary privat untuk memberi refleksi kepada penulis. Aplikasi menjelaskan hal ini sebelum penulisan pertama. Label yang diusulkan berbunyi “Hanya kamu yang dapat membaca catatan ini. Asisten RumahKita memprosesnya untuk memberi saran pribadi.”

Izin membaca entri bersama tidak otomatis mengizinkan analisis bagi pembaca. Untuk versi awal, seluruh sumber diary dibatasi pada rekomendasi penulis. AI keluarga hanya memakai data bersama yang dapat dilihat oleh setiap penerima.

## Skenario yang wajib lulus sebelum modul dirilis

Uji | Kondisi | Hasil yang diharapkan
--- | --- | ---
U-01 | Wali atau admin membuka tautan diary privat anak. | Akses ditolak. Tidak ada judul, isi, foto, atau ringkasan yang terlihat.
U-02 | Dua keluarga uji memiliki agenda identik. Satu anak menulis diary privat. | Sumber data, pemicu, dan jadwal saran keluarga tidak berubah karena entri privat. Tidak ada sinyal untuk wali.
U-03 | Entri dihapus saat analisis berjalan. | Hasil yang datang terlambat dibuang. Refleksi lama tidak muncul lagi di aplikasi.
U-04 | Anggota beralih keluarga saat laporan lama masih dimuat. | Respons lama tidak mengisi layar baru. Ekspor, pencarian, dan saran memakai izin ruang aktif.
U-05 | Orang tua menetapkan usia 17 tahun. Uji sehari sebelum dan tepat saat ulang tahun. | Akses laporan keluarga inti berubah sesuai batas. Hak edit dan akses ruang lain tidak ikut berubah.
U-06 | Anak memakai akun kelolaan di perangkat bersama. | Setelah keluar, tombol kembali dan pratinjau notifikasi tidak mengungkap diary atau refleksi.
U-07 | Hak berbagi media dicabut di aplikasi saat ada tautan Drive lama. | Periksa akses di kedua sistem. Jika pencabutan gagal, laporkan keterbatasannya dan jangan menyatakan berkas sudah privat.

## Batas pengumpulan data

Jangan masukkan isi diary, foto struk, identitas medis, atau hasil refleksi ke analitik produk dan log kesalahan. Catat status pemrosesan serta kode masalah seperlunya. Siapkan prosedur penghapusan salinan dan hasil turunan sebelum uji dengan data nyata.

# 08   Kriteria rilis dan keputusan terbuka

## Usulan syarat uji coba versi awal

Seluruh RK-01 sampai RK-14 serta U-01 sampai U-04 dan U-06 harus lulus pada desktop dan ponsel. Uji juga pergantian ruang saat koneksi lambat, pengiriman formulir berulang, dan kegagalan AI. Kebocoran lintas akun atau ruang menghentikan rilis.

Uji layar selebar 360, 768, dan 1440 piksel. Pastikan pengguna dapat menyimpan diary dan agenda dengan papan ketik, membaca teks yang diperbesar, dan memahami status tanpa mengandalkan warna.

## Ukuran keberhasilan yang diusulkan

Indikator | Cara mengukur | Target awal
--- | --- | ---
Aktivasi pribadi | Akun baru yang menyimpan mood, diary, atau agenda dalam 24 jam dibagi akun baru yang menyelesaikan profil. | ≥ 60%
Undangan berhasil | Pemindaian QR valid yang berakhir dengan keanggotaan dalam 24 jam dibagi pemindaian valid unik. | ≥ 80%
Pemahaman privasi | Peserta yang dapat menyebutkan siapa yang membaca diary privat dan peran AI setelah melihat layar penulisan. | 10 dari 10 peserta uji

Target ini belum diuji. Tinjau kembali setelah empat minggu uji coba. Gunakan hitungan agregat tanpa mengumpulkan teks atau isi aktivitas.

## Keputusan sebelum implementasi

Prioritas | Hal yang perlu diputuskan | Usulan awal
--- | --- | ---
Sebelum P0 | Siapa menyetujui QR dan berapa lama QR aktif? | Admin menyetujui anggota baru. QR berlaku 24 jam dan bisa dicabut.
Sebelum P0 | Bagaimana akun anak dipulihkan tanpa membuka diary kepada wali? | Pisahkan pemulihan akun dari akses jurnal. Uji proses sebelum mengaktifkan diary anak.
Sebelum P0 | Siapa memproses diary dan berapa lama data disimpan? | Tetapkan penyedia, mekanisme persetujuan anak dan wali, serta jadwal penghapusan sebelum pilot.
Sebelum P1 | Siapa mengatur batas usia jika ada beberapa wali? | Catat wali berwenang per anak dan riwayat setiap perubahan.
Sebelum P1 | Siapa pemilik Drive bersama jika pengelola keluar? | Uji migrasi, kuota, dan pemulihan akses sebelum mengizinkan pergantian pemilik.
