# Threat model · Diary Vault (D-40)

## Security closure · D-40 dan D-45

[Arsitektur berlaku](ADR-001-DIARY-VAULT.md) menggantikan alur A2 di bawah. Login yang dicuri hanya memberi akses ke pembungkus dan challenge. Kunci privat untuk tanda tangan terpisah dari DEK. Bukti terikat sesi, profil, aksi, versi, waktu dan muatan. Basis data menyimpan ciphertext. Pemegang PIN hasil reset tidak mendapat akses ke Vault kelolaan, termasuk jika ada rekaman lama. Pembaca lama tidak memberi isi. Penimpaan public key dan pemulihan dengan login saja ditolak.

XSS, client yang dimodifikasi, perangkat terinfeksi atau server yang menyajikan JavaScript berbahaya dapat mencuri frasa atau isi saat terbuka. Kunci non-ekstraktabel masih bisa dipakai skrip yang menguasai halaman. Pencabutan menghentikan permintaan selanjutnya. Salinan lokal, screenshot, kunci dan plaintext yang sudah diambil tetap dapat digunakan. Frasa lemah memudahkan tebakan luring. Penggantian pembungkus tidak mengubah DEK lama. Server masih mengetahui waktu, ukuran dan jumlah entri. HTTPS, integritas distribusi klien dan review keamanan diperlukan sebelum produksi.


### Batas operasional

Akses data di API membutuhkan signature yang diverifikasi proses NestJS. Database memeriksa sesi, versi, challenge, masa aktif dan pemilik. SQL langsung dengan role runtime yang dikompromikan berada di luar batas ini. Role itu dapat memanggil fungsi yang diberi EXECUTE, sehingga integritas dan ketersediaan ciphertext tetap bergantung pada kepercayaan terhadap API. Tidak ada kunci dekripsi yang tersedia bagi role tersebut. Pemulihan dan rewrap tidak menghapus kemampuan mendekripsi salinan lama apabila kunci lama sudah disalin. Login bersama verifikasi ulang sebelum enrollment pertama dapat membuat Vault kosong atas nama pengguna, tetapi tidak dapat mengganti Vault yang sudah ada.

### Draf, pembaca, mood dan refleksi

| Ancaman | Kontrol dan sisa risiko |
|---|---|
| Draf pindah ruang, ditimpa tab lama atau dibuka setelah kedaluwarsa | UUID revisi dicocokkan dan ciphertext terikat ke ruang pribadi asal, profil serta versi Vault. Akses berhenti setelah tenggat 30 hari. Pembersihan saat akses dan cadangan mengikuti batas penyimpanan lokal. Perubahan saat koneksi putus atau tab ditutup sebelum autosave dapat hilang. |
| Public key penerima diganti | Penggantian melalui produk memerlukan Vault aktif, bukti sah dan versi lama. Saat pendaftaran pertama akun kosong, sesi plus verifikasi ulang masih berisiko. Fingerprint luar aplikasi D-46 mendeteksi substitusi jika penulis benar-benar memverifikasi penerima dan kanalnya. Pencocokan versi dan kunci di server mencegah balapan direktori. |
| Mantan anggota membaca entri atau bergabung kembali | Server memeriksa ID keanggotaan asal penulis dan pembaca, status ruang, versi kunci dan revisi isi. Browser memeriksa ulang tampilan bersama. Pencabutan tidak bisa menarik plaintext, screenshot, amplop dan kunci yang sudah disalin penerima. |
| Metadata mood mengungkap hari, nilai, atau catatan | Semua berada dalam ciphertext. ID tanggal berbasis HMAC mengungkap kesamaan bucket dalam satu Vault. Volume, waktu, ukuran dan pola operasi tetap terlihat. Server tidak menghubungkan mood ke kalender keluarga atau diary bersama. |
| Refleksi bocor atau muncul setelah izin berubah | Browser mock memproses secara lokal dengan consent versi aktif dan Vault terbuka. Server memeriksa pemilik, revisi dan percobaan sebelum mencatat ciphertext. Pencabutan meniadakan hasil. Status atau waktu pemrosesan dapat terlihat pihak yang menguasai database. Penyedia eksternal dan persetujuan anak perlu keputusan sebelum pemrosesan data nyata. |

## Riwayat A2 dan daftar ancaman awal

**Kondisi sebelum security closure.** Lihat [adendum ADR](ADR-001-DIARY-VAULT.md) dan [hasil uji](PROGRESS.md). Akun kelolaan gagal tertutup sejak enrollment, termasuk setelah wali mereset PIN. Migrasi 012 menutup akses aplikasi ke fungsi lama. VK dibuat klien. Hanya amplop terenkripsi dengan tantangan sekali pakai terikat sesi diterima. Pencurian cookie atau access token tetap berisiko terhadap akun login dan memungkinkan gangguan seperti penguncian. Pencurian VK sekaligus sesi aktif, kontrol klien atau server, salinan plaintext sebelumnya dan pemilihan ulang kata sandi login sebagai rahasia Vault tidak diatasi. Tantangan tidak menggantikan HTTPS. Tidak ada bukti terintegrasi mengenai konten diary karena rute konten ditutup.


Berlaku untuk desain di [ADR-001](ADR-001-DIARY-VAULT.md). Setiap baris menyatakan apa yang dimitigasi oleh desain, bukti yang ada hari ini dan apa yang masih harus dibuktikan pada implementasi Sprint 06. Perlindungan tidak absolut.

**Aset:** isi diary privat, draf, refleksi AI pribadi, data turunan, cache, cadangan dan metadata sensitif milik satu pengguna (termasuk anak).
**Aktor tepercaya:** pemilik yang memegang rahasia Vault di perangkat yang tidak terkompromi.
**Batas kepercayaan:** server dan database dianggap jujur tetapi dapat bocor (cadangan, log, administrator basis data). Penyedia AI hanya menerima teks saat pemilik meminta refleksi.

| # | Ancaman | Mitigasi desain | Bukti saat ini | Wajib dibuktikan di Sprint 06 |
|---|---|---|---|---|
| 1 | Wali memakai **sesi wali** untuk membaca diary anak | Tidak ada jalur baca berdasarkan peran. Entri hanya ciphertext. Peran wali, Owner dan Admin tidak memberi kunci | `read_journal` untuk wali, Owner, Admin, anggota lain dan orang asing mengembalikan 0 (`children-db.mjs`, `sprint05.mjs`). Aplikasi tidak punya EXECUTE pada `read_journal`, `read_reflection` (`privileges.mjs`). PoC: sesi tanpa rahasia tidak membuka | Tes API tanpa VK mengembalikan 403 untuk semua pelaku selain pemilik dengan Vault terbuka |
| 2 | Wali **mereset PIN, mengetahui PIN baru, lalu masuk sebagai anak** | Rahasia Vault terpisah dan tidak dapat diatur ulang wali. Sesi login anak tidak memuat VK. Reset PIN menghapus sesi Vault | Tes "KETERBATASAN DIKETAHUI" membuktikan sesi login anak **terbentuk** dan tanpa Vault akan membuka `read_journal`. PoC membuktikan dengan Vault sesi itu tidak membuka entri | Tes integrasi: setelah reset PIN dan login sebagai anak, semua endpoint diary menolak tanpa VK |
| 3 | Wali mencoba **membuat Vault baru** untuk menimpa atau mengambil alih | Pembuatan Vault ditolak bila sudah ada. Penggantian memerlukan rahasia lama atau kunci pemulihan. Reset tanpa keduanya membuat DEK baru dan entri lama tetap tidak terbaca | PoC: Vault baru memakai DEK baru dan tidak membuka entri lama | Tes API. Pembuatan hanya oleh pemilik dengan verifikasi ulang dan hanya bila belum ada |
| 4 | **Pengambilalihan access token** | Token tidak memuat dan tidak dapat menurunkan VK atau DEK. Token tanpa VK hanya membuka metadata non-isi | PoC: token (diwakili data sesi dan DEK terbungkus-VK) tanpa VK tidak membuka | Tes API dengan token saja |
| 5 | **Pengambilalihan refresh token** | Sama dengan #4. Refresh tidak memperpanjang atau membuat VK. Logout dan reset PIN menghapus sesi Vault | PoC: pencabutan sesi menghapus pembungkus VK | Tes: refresh baru tidak membawa Vault terbuka |
| 6 | **Owner dan Admin keluarga** | Tidak ada izin diary di peran keluarga, tidak ada bypass administratif | Sama dengan #1. Matriks izin menyatakan tidak ada hak diary | Tes izin lintas peran pada endpoint nyata |
| 7 | **Pengguna keluarga lain** | Isolasi per profil, AAD mengikat ID profil dan ID entri | Isolasi keluarga teruji. PoC: ciphertext dipindah antar entri atau pengguna gagal diautentikasi | Tes lintas pengguna pada endpoint nyata |
| 8 | **Pemulihan akun login** (reset kata sandi, email, kode pemulihan akun) | Tidak menyentuh Vault. Rahasia dan kunci pemulihan Vault terpisah dari pemulihan login | Reset PIN dan reset kata sandi tidak mengubah kolom Vault (belum ada). PoC: penggantian login tidak mempengaruhi pembungkus | Tes: pemulihan login tidak membuka Vault |
| 9 | **Konversi akun kelolaan ke mandiri** | Konversi mempertahankan profil. Vault ikut profil, tetapi konversi tidak memberi rahasia. Konversi saat ini **diblokir** (D-44) karena kredensial hasil reset tidak membuktikan identitas anak. Rahasia Vault dapat menjadi bukti identitas independen di masa depan | Gerbang konversi tertutup dan teruji | Tinjau apakah bukti penguasaan Vault dapat menjadi syarat konversi |
| 10 | **Pencabutan keanggotaan dan status wali** | Wali tidak pernah memegang kunci, sehingga pencabutan tidak perlu mencabut kunci. Perubahan keanggotaan menghapus sesi Vault yang relevan | Status wali tidak memberi akses. Pencabutan wali mengakhiri sesi anak | Tes pencabutan menghapus sesi Vault |

## Di luar kemampuan mitigasi (tidak dijanjikan)

- Perangkat anak yang telah dikompromikan (malware, pencatat ketikan), layar yang diawasi atau rahasia Vault yang diketahui orang lain karena dibagikan atau diintip.
- Aplikasi yang dimodifikasi atau klien palsu yang mencuri rahasia saat dimasukkan. Server tidak dapat membuktikan integritas klien.
- Wali yang secara fisik memegang perangkat anak saat Vault terbuka (sesi terbuka, tidak ada pengaman layar).
- Server yang dikompromikan aktif saat pengguna membuka Vault (rahasia lewat server saat pembukaan). Model ini melindungi cadangan, kebocoran basis data dan pelaku internal pasif, bukan server yang sepenuhnya dikuasai penyerang.
- Tebakan rahasia lemah secara luring bila seluruh basis data bocor. Dimitigasi dengan Argon2id dan frasa sandi panjang, tidak dihilangkan.
- Penyedia AI setelah menerima teks refleksi, selama pemilik meminta refleksi.
- Paksaan hukum atau sosial terhadap pemilik rahasia.

## Aturan implementasi yang diturunkan

1. Jangan simpan rahasia Vault, VK atau DEK di `localStorage`, `sessionStorage`, cookie, log, respons, URL atau berkas. VK hanya di memori halaman.
2. Jangan menulis algoritma kriptografi sendiri. Pakai primitif terpelihara (AES-256-GCM, AES-KW, Argon2id, HKDF).
3. Jangan beri background worker DEK atau VK. Antrian hanya berisi ID.
4. Jangan buat endpoint diary yang otorisasinya hanya sesi login.
5. Setiap fitur yang membaca isi diary (pencarian, ringkasan, refleksi, ekspor) membutuhkan Vault terbuka.
