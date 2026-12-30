# RumahKita · Catatan keputusan

## D-46 · Verifikasi kunci penerima Diary · Accepted

Product Owner memilih verifikasi fingerprint di luar aplikasi sebelum pengiriman pertama dan setelah kunci penerima berubah. Berlaku untuk penerima akun mandiri. Penulis mengonfirmasi fingerprint SHA-256 melalui saluran yang telah dikenali. Klien mencocokkan seluruh fingerprint dan server memeriksa public key serta versinya ketika menerima perubahan audience. Konfirmasi dilakukan kembali pada penerbitan karena aplikasi tidak menyimpan daftar fingerprint yang dipercaya. Akun kelolaan dan profil tanpa login mengikuti D-45.

## D-45 · Enrollment Diary Vault · Accepted

Product Owner, Sprint 06 Security Closure, RK-01/02/09. Profile Only tanpa akses. Managed Account Deferred ke account lifecycle dan privacy sampai tersedia bukti independen yang aman. Sesi login, PIN hasil reset dan persetujuan wali saja tidak memenuhi syarat. Independent Account yang memenuhi syarat dapat memakai Vault setelah security gate. D-40 dipertegas dengan pemrosesan kunci dan isi privat di klien. A1 dan A2 diterima sebagai hasil lokal historis.


**Diperbarui 30 Desember 2026.** D-19–33 melengkapi keputusan versi 1.1 dan berlaku di atas usulan terdahulu. Bila sumber berbeda, dahulukan instruksi eksplisit pemilik. Gunakan [AGENTS.md](../../AGENTS.md) untuk batas kerja, [PRD](../04-RumahKita-PRD-v1.0.md) untuk tujuan dan penerimaan, serta [aturan akses](../05-RumahKita-Aturan-dan-Hak-Akses-v1.0.md) untuk skenario izin. Catat perbedaan sebelum menetapkan perilaku. Kode, contoh data dan hasil generator menunjukkan kondisi aktual tanpa menetapkan kebijakan produk.

## Batas yang berlaku

| ID | Dasar | Konsekuensi |
|---|---|---|
| K-01 | Arahan pemilik dan [konsep](../01-03-Konsep.md) | Produk gratis, web responsif dahulu, Android dan iOS menyusul. Tanpa gamifikasi, chat, chatbot, pelacakan lokasi atau tindakan AI otomatis. Pengguna mengonfirmasi perubahan. |
| K-02 | Arahan teknis dan [starter](../../README.md) | Next.js App Router dan React untuk web, NestJS dan TypeORM untuk API, PostgreSQL 16 melalui Docker atau lokal khusus pengembangan. Pertahankan pnpm workspace, `@rk/ui`, `@rk/config`, `@rk/contracts` dan migrasi lanjutan. Capacitor untuk tahap mobile. |
| K-03 | AGENTS, BR-01, BR-03, BR-13, BR-15 | Akun dapat memakai ruang pribadi tanpa keluarga. Verifikasi sesi, pemilik atau anggota aktif, jenis dan status ruang, objek dan tindakan di server. Query objek dalam ruang memakai `space_id` dan `id`. Nama hubungan, tampilan usia dan ruang terakhir tidak memberi hak. |
| K-04 | AGENTS, PRD, BR-05–08, BR-17 | Diary privat hanya untuk penulis, termasuk pada akun anak. Pembaca entri bersama tidak mewarisi refleksi. Jurnal tidak menjadi sumber, pemicu atau sinyal untuk keluarga. Periksa ulang pencabutan di daftar, detail, pencarian, tautan, notifikasi dan lampiran. Hindari isi sensitif di log, audit keluarga, analitik dan seed. |
| K-05 | AGENTS, BR-09–12 | Kas hanya untuk keluarga inti. Batas usia menentukan hak baca anak. Penunjukan terpisah menentukan hak tulis. Jajan dibatasi pada anak terkait dan wali sah di ruang tersebut. Kirim rupiah sebagai string, gunakan transaksi, kunci idempotensi dan pembalikan. Mutasi internal tidak menambah pendapatan atau beban. |
| K-06 | Arahan pemilik, [desain data](../09/README.md) dan [kontrak](../10/README.md) | Simpan media di Drive dengan persetujuan terpisah dari login. Cek hak berkas asli dan objek induk. Pakai data fiktif, tanpa koneksi Drive atau AI nyata saat pengujian lokal. Jangan menghapus data, mengatur ulang volume atau mengubah migrasi yang telah diterapkan. |

## Keputusan Product Owner · 29 Desember 2026

**Versi 1.1 berlaku untuk pengembangan berikutnya.** Pemberi keputusan adalah Product Owner RumahKita. K-01 sampai K-06 tetap berlaku. D-01–16 bertanggal 29 Desember 2026. Status menunjukkan persetujuan kebijakan. Kemajuan implementasi dicatat di [PROGRESS](PROGRESS.md).

- **Accepted** berlaku untuk 12 keputusan. Pelaksanaan boleh bertahap sesuai [roadmap](ROADMAP.md).
- **Partially Accepted** berlaku untuk empat keputusan. Bagian yang disetujui berlaku sekarang.
- **Deferred** menandai rincian yang masih membutuhkan keputusan lanjutan. Jangan menerapkan asumsi untuk menutupinya.

### D-01 · Registrasi dan orientasi awal · Accepted

RK-01/02/04. Registrasi email mewajibkan nama 1–100 karakter setelah membuang spasi tepi. Nama dapat diubah saat onboarding. Tanggal lahir diisi saat onboarding. Jangan mengarang identitas atau tanggal lahir. Pembuatan akun, profil dan ruang pribadi otomatis dalam satu transaksi, termasuk keanggotaan pemilik. Simpan `onboarding_completed_at` atau penanda setara. Arahkan profil yang belum lengkap kembali ke `/mulai`. Sesudah login dengan profil lengkap, buka ruang terakhir yang masih sah, atau ruang pribadi bila tidak tersedia. Bergabung dengan keluarga selalu opsional.

### D-02 · Autentikasi dan sesi · Accepted

RK-01. Token akses berlaku 15 menit. Rotasi token penyegaran tidak memperpanjang masa absolut 30 hari. Gunakan cookie HttpOnly, Secure dan SameSite yang sesuai di produksi. Pisahkan konfigurasi lokal tanpa melemahkan produksi. Verifikasi email wajib untuk registrasi email, dengan kirim ulang, lupa sandi dan reset. Sediakan daftar sesi perangkat aktif, keluar di perangkat ini atau semua perangkat, serta sinkronisasi masuk dan keluar antartab. Batasi laju permintaan dan lakukan verifikasi ulang untuk tindakan sensitif.

Gunakan Google dan Apple OAuth. Jangan menggabungkan akun otomatis berdasarkan email. Pisahkan penyedia tiruan dan nyata, tanpa membuat kredensial fiktif untuk penyedia nyata.

### D-03 · Undangan keluarga · Accepted

RK-05. Hanya Owner dan Admin dapat menerbitkan QR. QR berlaku 24 jam, dapat dicabut dan dibuat ulang. Tidak ada undangan di ruang pribadi. Pratinjau terbatas pada nama, foto keluarga bila ada dan jenis keluarga. Jangan tampilkan anggota sebelum disetujui. Satu permintaan tertunda per pengguna per keluarga. Owner atau Admin selain pemohon harus menyetujui. Kedaluwarsa atau pencabutan QR membatalkan permintaan tertunda yang terkait.

### D-04 · Akun anak dan wali · Partially Accepted

RK-01/02/06. Dukung profil anak tanpa login, akun anak kelolaan dan akun mandiri. Wali mengajukan profil, Owner atau Admin mengelola persetujuan. Verifikasi hubungan wali secara terpisah. Aktivasi akun kelolaan hanya di keluarga inti melalui wali terverifikasi. PIN 6–12 digit dengan pembatasan percobaan. Konversi ke mandiri mempertahankan ID profil dan seluruh riwayat. Pemulihan oleh wali tidak membuka diary privat anak. Jangan gabungkan profil otomatis.

**Deferred** — Bukti verifikasi wali, penanganan sengketa dan pemulihan jurnal lama perlu rancangan sebelum akun anak aktif di produksi.

### D-05 · Antarmuka · Accepted

RK-02/04/07/09 dan seluruh layar. [Sistem desain](../07/RumahKita-Design-System-v1.0.md) menjadi acuan utama dan [prototipe](../08/RumahKita-Prototipe-v1.0.html) menjadi referensi visual. Pertahankan nuansa emosional, hangat dan pastel lembut. Navigasi bawah di ponsel, sidebar yang dapat ditutup di tablet, sidebar 248 px di desktop dan lebar konten utama maksimal 1120 px. Dukung tema terang dan gelap, adaptasi usia, pilihan banyak pembaca diary dan tanggal maksimum aktual. Uji 360, 768 dan 1440 px.

### D-06 · Kepemilikan keluarga · Partially Accepted

RK-03/06. Setiap keluarga aktif memiliki tepat satu Owner. Pengalihan atomik memerlukan penerima dewasa yang memenuhi syarat, masih aktif dan menyetujui, serta verifikasi ulang Owner lama. Drive, diary dan data pribadi tidak turut berpindah otomatis. Owner terakhir hanya dapat keluar setelah pengalihan berhasil atau ruang ditutup.

**Deferred** — Pemulihan Owner yang meninggal dan penanganan sengketa kepemilikan menunggu modul terkait.

### D-07 · Refleksi AI dan persetujuan · Partially Accepted

RK-09/13/14. Refleksi pribadi merupakan fitur utama. Jelaskan pemrosesan sebelum penggunaan diary. Izin berlaku per versi kebijakan dan dapat dicabut. Tanpa persetujuan sah, pengguna tetap dapat menulis tanpa analisis. Dengan persetujuan sah, proses setiap simpan diary, termasuk privat, secara asinkron mengikuti D-08. Kegagalan AI tidak membatalkan penyimpanan. Hasil hanya bagi penulis. Tidak boleh ada isi, konteks, sinyal atau kesimpulan privat yang bocor kepada orang lain. Hapus hasil turunan saat diary dihapus. Dilarang memakai diary untuk melatih model. Gunakan layanan AI yang tidak bergantung pada satu penyedia dan penyedia tiruan saat pengembangan lokal.

**Deferred** — Pemilihan penyedia, masa retensi dan mekanisme persetujuan anak harus ditinjau sebelum AI menggunakan data nyata.

### D-08 · Pembaca dan revisi diary · Accepted

RK-08/09/14. Diary berawal privat. Pilihan lain adalah beberapa anggota tertentu atau satu keluarga. Untuk keluarga, simpan daftar anggota aktif saat berbagi. Anggota baru tidak mewarisi akses. Keluar mengakhiri akses, bergabung kembali tidak memulihkan izin lama. Pisahkan revisi isi dari revisi akses atau gunakan mekanisme konflik yang setara. Perubahan pembaca saja tidak memicu analisis ulang. Konflik revisi menghasilkan HTTP 409. Jangan mengindeks teks polos yang dapat dibaca pihak lain. Pencarian isi boleh ditunda bila perlindungan belum tersedia.

### D-09 · Draf, kalender dan notifikasi · Accepted

RK-04/10–12/21/23. Simpan draf otomatis di ruang asal selama 30 hari sejak perubahan terakhir. Hanya pembuat yang masih memiliki akses ruang dapat membukanya. Draf tidak pernah berpindah otomatis. Gunakan zona IANA, UTC untuk waktu absolut, tampilan menurut zona pengguna dan agenda, serta Asia/Jakarta sebagai cadangan awal. Dukung pengecualian pengulangan agenda. Buat kejadian tugas dalam jendela 30 hari dan perpanjang secara berkala. Perubahan jadwal membatalkan pengingat lama. Periksa ulang izin notifikasi. Sediakan operasi baca dan ubah preferensi.

### D-10 · Peran aplikasi · Accepted

RK-06/07/13. Pisahkan peran aplikasi `USER`, `EDITOR`, `SUPER_ADMIN` dari peran keluarga. EDITOR hanya mengelola artikel panduan. SUPER_ADMIN mengelola operasional sesuai izin yang diberikan. Owner atau Admin keluarga tidak otomatis menjadi editor. Peran aplikasi tidak memberikan akses otomatis ke diary privat atau data sensitif. Backend menghitung izin efektif untuk frontend dan tetap memeriksa tindakan di server.

### D-11 · Google Drive · Partially Accepted

RK-09/15/19/20/28/30/31. Pisahkan penyimpanan pribadi dan keluarga. Login Google tidak mengaktifkan Drive. Gunakan cakupan izin minimum. Batas awal 25 MiB per berkas dapat dikonfigurasi. Simpan klasifikasi tujuan unggahan. Penggunaan ulang media privat sebagai media bersama atau publik memerlukan tindakan eksplisit. Identifikasi aset dengan pasangan `space_id` dan `asset_id`. Migrasi penyimpanan memerlukan persetujuan pemilik. Tampilkan kegagalan kuota dan pilihan coba ulang. Periksa izin aplikasi dan Drive. Jangan hapus berkas pribadi otomatis saat anggota keluar.

**Deferred** — Rincian kebijakan retensi dan migrasi Drive harus ditinjau sebelum integrasi nyata.

### D-12 · Keuangan keluarga · Accepted

RK-06/16/17. Keuangan khusus keluarga inti. Usia dewasa awal dan batas baca bawaan masing-masing 18 tahun. Orang tua dapat mengubah batas baca melalui izin khusus wali. Tolak laporan bila informasi usia tidak valid. Hak baca tidak otomatis memberikan hak tulis. Owner menunjuk pencatat dari anggota dewasa yang memenuhi syarat. Pisahkan hubungan keluarga, status akun kelolaan, status dewasa dan izin finansial. Hubungan CHILD dapat dipertahankan saat dewasa.

Pemantauan jajan oleh wali berakhir secara bawaan pada usia 18 tahun. Setelah itu diperlukan persetujuan pemilik akun. Wali tanpa hak kas hanya dapat mengalokasikan dari sumber dana dengan otorisasi khusus. Jika terjadi konflik wali, pertahankan aturan sah terakhir dan bekukan perubahan sampai konflik selesai.

### D-13 · Transaksi · Accepted

RK-16–19. Gunakan string IDR dalam JSON, `bigint` di database, mutasi positif maksimal 18 digit dan tanggal satu untuk anggaran bulanan. Tolak tanggal lain. Gunakan transaksi database, kendali konkurensi, kunci idempotensi dan referensi transaksi yang unik secara permanen. Pengulangan dengan kunci serta muatan sama mengembalikan hasil sama setelah pemeriksaan izin. Muatan berbeda pada kunci sama menghasilkan 409. Koreksi dengan pembalikan. Jangan hapus transaksi secara fisik.

Alokasi jajan adalah transfer internal. Hitung belanja anak satu kali dengan kategori bawaan “Uang Jajan Anak”. Pratinjau struk memuat pedagang, tanggal, item, kategori dan total. Satu struk hanya menghasilkan satu transaksi setelah konfirmasi pengguna.

### D-14 · Darurat, kesehatan, dokumen dan resep · Accepted

RK-22/27–29. Kartu darurat milik akun pribadi, dengan penerima pilihan dari keluarga yang diikuti. Data kesehatan privat secara bawaan dan informasi medis tidak disalin otomatis ke kartu. Tidak ada pelacakan lokasi. Dokumen memiliki kategori dan penerima pilihan. Resep mendukung cerita keluarga dan pembagian eksplisit.

### D-15 · Rekomendasi · Accepted

RK-07/13/32/33. Berikan rekomendasi otomatis tanpa chatbot atau tindakan otomatis. Mulai dari agenda, lalu perluas bertahap ke keuangan, liburan, pengasuhan, hari spesial, resep dan kenangan. Periksa izin setiap sumber dan hitung ulang rekomendasi serta rekap saat izinnya berubah. AI keluarga tidak menggunakan diary pribadi, refleksi atau sinyal aktivitas privat. AI pribadi hanya boleh menggunakan diary pemilik dengan persetujuan sah.

### D-16 · Informasi anggota · Accepted

RK-02/03/06. Untuk daftar umum, `MemberPublicDto` hanya memuat ID anggota, nama tampilan, avatar dan hubungan yang diizinkan. Sembunyikan email, tanggal lahir lengkap, status akun kelolaan serta atribut administratif dari anggota biasa. `MemberManagementDto` hanya memuat informasi administratif yang dibutuhkan Owner atau Admin. Wali mendapat akses tambahan hanya untuk anak yang terhubung secara sah. `MyMembershipDto` memberikan peran dan izin efektif pengguna sendiri. Struktur ekuivalen diperbolehkan.

## Keputusan teknis Sprint 02

D-17 dan D-18 diterima Product Owner pada 29 Desember 2026 setelah tinjauan Sprint 02. D-19 diterima dengan penyesuaian (lihat di bawah). Semuanya dapat diganti tanpa mengubah migrasi.

### D-17 · Serah terima CSRF antartab · Superseded oleh D-20

RK-01. Kontrak tahap 10 menyimpan token CSRF di `sessionStorage` per tab dan meminta masuk ulang bila konteks hilang. Akibatnya setiap tab baru, dan setiap tab yang masuk sebagai pengguna lain, memaksa login ulang. Tab yang baru dibuka kini meminta nilai CSRF kepada tab lain lewat `BroadcastChannel` (satu origin) dan menunggu 400 ms. Hanya nilai CSRF sesi yang sama yang dikirim. Access token dan cookie refresh tidak pernah dikirim, dan cookie tetap HttpOnly. Refresh antartab diserialkan dengan `navigator.locks`. Masuk di satu tab membuat tab lain mengambil sesi baru, keluar membersihkan semua tab. Tanpa tab lain, perilaku lama berlaku: login ulang. Risiko: skrip same-origin yang dapat membaca `sessionStorage` juga dapat meminta nilai ini, jadi perlindungan terhadap XSS tidak berubah. Alternatif: tetap per tab dan terima login ulang.

**Syarat penerimaan: pengujian kompatibilitas dan fallback aman.** Diuji di Chrome, Firefox 162.0 dan WebKit 27.2 ([bukti](PROGRESS.md#finalisasi-sprint-02)): tab baru mengambil sesi, keluar dan masuk menyebar, dua profil browser tidak saling mengganggu. Bila `BroadcastChannel` atau `navigator.locks` tidak ada, satu tab tetap bekerja, tab kedua diminta masuk dan tidak ada galat. Batas: serah terima butuh tab lain yang masih terbuka, jeda tunggu 400 ms.

### D-18 · Menu dan kartu untuk modul yang belum ada · Accepted

RK-04/07. Beranda mengikuti prototipe (sidebar 248 px, panel yang bisa ditutup di tablet, tab bawah di ponsel). Agenda, Jurnal, Lainnya, mood dan kartu agenda ditampilkan sebagai keadaan kosong atau "Segera" tanpa data contoh, tidak dapat difokus dan tidak membuat permintaan API. Layar `/ruang` menawarkan ruang pribadi sebagai satu-satunya pilihan aktif. Buat keluarga dan pindai QR ditandai segera hadir sampai Sprint 04.

### D-19 · Komponen navigasi bersama, Retry-After dan alat uji · Accepted

RK-01/04, lintas aplikasi. (1) `@rk/ui` menyediakan `Sidebar`, `BottomNavigation`, `AccountMenu` dan `NavigationItem` sebagai komponen presentasi. Tautan dirender lewat properti `renderLink` yang diberikan aplikasi, sehingga paket tidak mengimpor router mana pun dan dapat dipakai aplikasi Capacitor nanti. Router, sesi, izin dan data ruang tetap di `apps/web`. Tes menjaga aturan ini. (2) Respons 429 membawa header `Retry-After` dalam detik (1–3600). OpenAPI tidak diubah, header dicatat di dokumen kontrak. (3) `pnpm smoke:proxy` dan `pnpm e2e` ditambahkan. `e2e` memakai Playwright dari lokasi yang ditunjuk `PLAYWRIGHT_MODULE`, repo tidak memiliki dependensi baru. Alternatif untuk (3): menambahkan Playwright sebagai devDependency agar `pnpm e2e` berjalan di CI.

**Disetujui Product Owner pada 29 Desember 2026 dengan penyesuaian.** Pertahankan `Sidebar`, `BottomNavigation`, `AccountMenu`, `NavigationItem` di `@rk/ui` dan `renderLink` sebagai adaptor, tanpa ketergantungan Next.js. Pertahankan `Retry-After` pada 429 dan dokumentasikan di OpenAPI JSON dan YAML. Pertahankan `smoke:proxy` sebagai tes regresi. Jadikan Playwright devDependency resmi, dengan binari browser dipasang terpisah agar instalasi pengembangan tidak berat. Siapkan E2E untuk GitHub Actions. Pelaksanaan: Sprint 03.

**Pelaksanaan Sprint 03.** Komponen navigasi dan `renderLink` tetap. Playwright 1.66.1 menjadi devDependency, `pnpm e2e:browsers` memasang browser, dan `.github/workflows/verify.yml` memuat job `e2e` (matriks Chromium, Firefox, WebKit) serta `smoke:proxy`. **Koreksi:** pernyataan di butir (2) dan di laporan Sprint 02 bahwa OpenAPI tidak memuat `Retry-After` keliru. Header itu sudah terdokumentasi pada respons bersama `RATE_LIMITED` di JSON, YAML dan Explorer. Sprint 03 menambahkan batas `minimum: 1` dan `maximum: 3600` di ketiganya.

## Keputusan teknis Sprint 03

Keputusan Product Owner 30 Desember 2026 setelah tinjauan Sprint 03. D-19 ditegaskan kembali, workflow ada dan eksekusi CI belum dibuktikan. Semuanya diterapkan lewat migrasi 004 dan kode, tanpa mengubah migrasi 001–003.

### D-20 · Cookie CSRF yang dapat dibaca skrip, menggantikan serah terima D-17 · Accepted dengan penyesuaian

RK-01. Server kini memasang cookie `rk_csrf` (produksi `__Host-rk_csrf`, `SameSite=Lax`, `Path=/`, bukan HttpOnly) bersama cookie refresh. Web membaca nilai itu dan mengirimnya di header `X-CSRF-Token`. Server tetap membandingkan header dengan hash yang terikat ke sesi di database, bukan dengan cookie, dan tetap memeriksa `Origin`. Penyerang lintas situs tidak dapat membaca cookie maupun memasang header, jadi perlindungan CSRF setara dengan pola double-submit yang terikat sesi. Akibatnya sesi tetap tersedia setelah semua tab ditutup dan setelah browser dimulai ulang, selama sesi refresh masih berlaku (rotasi, batas absolut 30 hari). Mekanisme `sessionStorage` dan permintaan nilai lewat `BroadcastChannel` dari D-17 dihapus. Kanal itu kini hanya membawa sinyal masuk dan keluar, dan `navigator.locks` tetap menyerialkan refresh. Risiko: skrip same-origin (XSS) dapat membaca cookie, sama seperti `sessionStorage` sebelumnya, sehingga tidak ada pelemahan baru. Alternatif: mempertahankan D-17 dan menerima login ulang bila tidak ada tab terbuka.

### D-21 · Pemulihan kata sandi · Accepted

RK-01. `POST /auth/recovery` selalu menjawab 202 yang sama. Tautan memuat token acak 32 bita di fragmen URL `/reset#token=…`, sehingga tidak tercatat di log server atau proxy. Hanya hash SHA-256 yang disimpan. Berlaku 30 menit, sekali pakai, permintaan baru membatalkan token lama. Jeda 60 detik dan 5 permintaan per jam per akun di database, ditambah pembatas laju per alamat. Reset mencabut semua sesi, tidak membuat sesi baru dan tidak mengubah profil atau ruang. Akun yang hanya memakai Google atau Apple tidak dikirimi tautan.

### D-22 · OAuth Google dan Apple · Partially Accepted

RK-01. Verifikasi `id_token` dilakukan sendiri (`apps/api/src/auth/oidc.ts`): hanya RS256, memeriksa `iss`, `aud`, `azp`, `exp` (toleransi 60 detik), `iat`, `nonce` dan `sub`, JWKS di-cache 1 jam dengan paling banyak satu pengambilan ulang per 30 detik. Transaksi disimpan di `rk.oauth_transactions` sebagai hash `state` dan hash cookie pengikat peramban `rk_oauth` (HttpOnly, 10 menit). Nonce dan pemverifikasi PKCE diturunkan dengan HMAC dari ID transaksi sehingga tidak disimpan. Transaksi dipakai sekali sebelum penukaran kode. Google memakai PKCE S256. Apple memakai `response_mode=form_post` dan client secret ES256. Callback POST Apple hanya meneruskan `code` dan `state` ke halaman web, pengikat diperiksa saat `POST /auth/oauth`. Email yang sudah dipakai akun lain menghasilkan 409 `OAUTH_LINK_REQUIRED` tanpa penggabungan, email belum terverifikasi 422. Mode dipilih lewat `RK_OAUTH_MODE` (`mock` bawaan pengembangan, ditolak di produksi). Penyedia uji di `/api/v1/mock-idp` hanya aktif di mode mock. Alternatif: pustaka OIDC pihak ketiga.

### D-23 · Verifikasi ulang · Accepted

RK-01. Hubungkan, putuskan, keluarkan perangkat lain, keluar dari perangkat lain dan keluar dari semua perangkat memerlukan verifikasi ulang dalam 5 menit terakhir untuk sesi yang sama, lewat kata sandi (`POST /me/reauth`) atau penyedia yang sudah terhubung. Tanpa itu server menjawab 403 `REAUTH_REQUIRED`. Kata sandi salah menghasilkan 403 `INVALID_PASSWORD`, bukan 401, agar klien tidak menganggap sesi tidak sah. Mengeluarkan perangkat sendiri dari daftar tidak memerlukan verifikasi ulang.

### D-24 · Daftar perangkat dan penggunaan ulang refresh token · Partially Accepted

RK-01. Label perangkat dibentuk kasar dari User-Agent ("Chrome di macOS"), alamat IP tidak disimpan. Sesi sebelum migrasi 004 tampil sebagai "Perangkat tidak dikenal". Penggunaan ulang refresh token lama menjawab 401 tanpa mencabut seluruh keluarga sesi, supaya balapan refresh antartab tidak mengeluarkan pengguna. Alternatif yang lebih ketat: cabut sesi saat penggunaan ulang terdeteksi, dengan risiko logout tak terduga.

**Ketentuan tambahan 30 Desember 2026.** D-20 mempertahankan access token 15 menit hanya di memori, refresh HttpOnly berotasi dengan batas absolut 30 hari, Origin dan CSRF terikat sesi. D-21 memerlukan uji pengiriman nyata sebelum produksi. D-22 menunda kredensial resmi kedua penyedia, evaluasi pustaka dan tinjauan OIDC sampai integrasi atau staging sebelum produksi. D-23 juga berlaku untuk memulai transfer, mengarsipkan keluarga dan menutup akun. D-24 menunda penilaian reuse, pembedaan balapan yang sah dan kebijakan pencabutan terkait sampai tinjauan keamanan sebelum produksi. Perilaku kini hanya untuk pengembangan.

## Keputusan Product Owner Sprint 04

Seluruh keputusan berikut diterima pada 30 Desember 2026. Keputusan ini memperinci D-03, D-06 dan D-16 serta mengesampingkan contoh lama yang berbeda.

### D-25 · Multiple Family Membership · Accepted

RK-03/04/06. Banyak keluarga inti dan besar tanpa batas bisnis awal agar satu akun dapat mewakili keanggotaan nyata. Pisahkan data, izin dan keanggotaan per ruang.

### D-26 · Multiple Family Ownership · Accepted

RK-03/06. Satu akun dapat memiliki banyak keluarga. Tepat satu Owner per keluarga aktif menjaga tanggung jawab jelas tanpa memberi hak lintas ruang.

### D-27 · Reusable QR Invitation · Accepted

RK-05. QR dipakai bersama selama 24 jam agar undangan kelompok mudah. Tiap pemohon perlu persetujuan sendiri. Satu keanggotaan aktif dan satu permintaan tertunda maksimal per orang per keluarga.

### D-28 · QR Regeneration · Accepted

RK-05. Maksimal satu QR aktif per keluarga agar tautan lama dapat ditarik. Penerbitan ulang mencabut QR lama. Cabut, ganti dan kedaluwarsa mengakhiri semua permintaan tertunda terkait. Jelaskan dampak sebelum tindakan.

### D-29 · Ownership Transfer Expiration · Accepted

RK-03/06. Owner sah terverifikasi ulang mengajukan transfer 24 jam kepada anggota aktif yang memenuhi syarat dan berusia minimal 18 tahun. Owner lama tetap menjabat sampai penerima secara eksplisit menyetujui transaksi atomik. Tolak, batal dan kedaluwarsa mencegah pelimpahan tanpa persetujuan.

### D-30 · Previous Owner Role · Accepted

RK-03/06. Mantan Owner menjadi Member untuk mencegah pewarisan izin. Admin perlu penunjukan terpisah. Diary, Drive, dokumen dan kepemilikan pribadi tetap.

### D-31 · Family Archive · Accepted

RK-03/05. Konfirmasi konsekuensi dan arsipkan secara lunak agar Owner bisa memulihkan. Blokir aktivitas, undangan dan permintaan baru. Durasi retensi final dan kebijakan penghapusan permanen Deferred.

### D-32 · Admin Restrictions · Accepted

RK-03/06. Admin mengelola anggota biasa sesuai matriks. Untuk mencegah peningkatan hak, Admin tidak dapat mengeluarkan Owner atau Admin, menunjuk atau mencabut Admin, mentransfer kepemilikan, mengarsipkan keluarga, menambah izin sendiri atau menunjuk diri sebagai wali.

### D-33 · Rejected Join Request · Accepted

RK-05. Penolakan tidak memberi akses. Izinkan pengajuan baru dengan QR sah dan batasi laju agar kesalahan dapat diperbaiki tanpa membuka spam.

## Keputusan teknis Sprint 05 · 30 Desember 2026

Status di bawah menunjukkan apa yang diterapkan di kode. **Proposed** berarti diterapkan sebagai tafsiran sementara atas D-04 dan menunggu penegasan Product Owner. Tidak ada yang menggantikan D-04 atau D-32.

### D-34 · Verifikasi wali · Partially Accepted dengan koreksi (1 Januari 2027)

*Teks asli di bawah dipertahankan sebagai riwayat. Bagian "Owner boleh menunjuk dirinya" dan "Admin tidak dapat menunjuk dirinya" digantikan oleh [adendum](#adendum-keputusan-product-owner--finalisasi-sprint-05): pengajuan boleh oleh siapa pun yang mengelola, persetujuan harus pihak lain.*

RK-02/06. Status wali hanya lahir dari tindakan eksplisit. Owner atau Admin menunjuk wali dengan verifikasi ulang 5 menit dan pengakuan `confirmed=true` bahwa hubungan sudah diperiksa di luar aplikasi. Calon harus anggota aktif ruang yang sama, bukan anak, berusia 18 tahun atau lebih menurut tanggal lahir, dengan akun mandiri aktif. Hubungan keluarga, peran dan label tidak pernah menjadi wali. Admin tidak dapat menunjuk dirinya (D-32). **Konflik dokumen:** kontrak awal berbunyi "larang penunjukan diri sendiri" untuk Owner dan Admin, sedangkan D-32 hanya menyebut Admin. Diterapkan D-32 sebagai keputusan terbaru, sehingga Owner dapat menunjuk dirinya. Tanpa itu keluarga dengan satu orang tua sebagai Owner tidak dapat memiliki wali. Admin tidak dapat mencabut wali yang Owner. Kontrak awal memakai bidang `proof` bebas. Diganti `confirmed` (boolean) karena bentuk bukti belum ditentukan, sehingga tidak ada teks bukti yang disimpan. `setsAge=true` ditolak sampai D-12 memutuskan siapa yang mengubah batas usia. **Tetap Deferred:** bukti perwalian hukum, penengah sengketa antarwali dan pemulihan jurnal lama. Tidak ada yang dibuat tanpa persetujuan.

### D-35 · Akun kelolaan dan PIN · Accepted dengan penyesuaian (1 Januari 2027)

*Klaim "reset PIN tidak membuka diary" pada teks asli tidak berlaku. Lihat adendum dan D-40.*

RK-01/02. Akun kelolaan hanya dibuat oleh wali sah di keluarga inti untuk anak yang belum dewasa dan memiliki tanggal lahir. Wali memilih username unik dan PIN awal 6–12 digit. PIN disimpan sebagai hash scrypt yang sama dengan kata sandi dan wajib diganti anak pada masuk pertama. PIN yang seluruhnya berulang (000000) atau berurutan naik atau turun (123456, 987654) ditolak di server dan di formulir. Lima kegagalan berturut-turut mengunci identitas 15 menit di PostgreSQL, ditambah pembatas laju per alamat dan per username di API. Lockout berlaku walau PIN benar. Pesan gagal selalu sama. Reset PIN oleh wali mengakhiri semua sesi anak, membuka kunci dan mewajibkan penggantian PIN. Wali tidak pernah mendapat sesi anak. Akun kelolaan hanya berfungsi selama anak menjadi anggota keluarga inti aktif yang punya wali sah. Bila wali terakhir dicabut, keluar atau dikeluarkan, sesi anak langsung tidak sah. Pada usia 18 wewenang wali atas akun berakhir (reset PIN dan nonaktifkan ditolak) dan anak tetap dapat masuk dengan PIN-nya tanpa wali. **Perlu keputusan:** pemulihan bagi anak dewasa yang lupa PIN (lihat D-36).

### D-36 · Konversi ke akun mandiri dan klaim profil · Accepted untuk kebijakan usia dan konversi akun kelolaan (1 Januari 2027)

RK-02. Endpoint `POST /spaces/{spaceId}/children/{childId}/claim` **tidak diaktifkan**. D-04 hanya menyebut "konversi ke mandiri mempertahankan ID profil dan riwayat" tanpa aturan pelaksana. Perlu diputuskan: (1) siapa yang memulai, anak sendiri atau wali; (2) apakah persetujuan wali diperlukan bila anak masih di bawah 18; (3) identitas mandiri apa yang diizinkan (email dengan OTP, Google, Apple) dan apakah username PIN dihapus; (4) apa yang terjadi pada wali dan keanggotaan setelah konversi; (5) pemulihan bagi anak dewasa yang masih berakun kelolaan dan lupa PIN; (6) calon pemilik yang sudah punya profil sendiri, dengan larangan penggabungan otomatis tetap berlaku. Rekomendasi teknis: konversi hanya oleh pemilik akun yang sedang masuk dengan PIN dan lolos verifikasi ulang PIN, menambahkan email terverifikasi OTP pada akun yang sama (tanpa membuat profil baru), tanpa persetujuan wali untuk anak 18 tahun ke atas dan dengan persetujuan wali untuk di bawahnya. Yang sudah tersedia: profil tanpa login ke akun kelolaan dan kembali ke profil tanpa login, dengan profil, ruang pribadi dan keanggotaan dipertahankan.

### D-37 · Kategori usia dan preferensi tampilan · Accepted (1 Januari 2027)

RK-02/07. Dokumen menyebut empat tampilan tetapi tidak menetapkan angka usia. Sprint 05 hanya menyimpan pilihan tampilan (`child`, `teen`) di profil anak dan tidak menurunkan izin dari tampilan. Izin hanya bergantung pada batas dewasa 18 tahun yang sudah ada di BR-09/10. Perlu angka batas untuk remaja dan lansia sebelum beranda adaptif di Sprint 08.

### D-38 · Pembatasan akun kelolaan di server · Accepted (teknis)

RK-01/06. Akun kelolaan hanya boleh membaca keluarganya dan menyimpan draf. Membuat atau bergabung ke keluarga, keluar, mengubah peran, mengelola undangan, menutup akun dan semua tindakan pengelola ditolak di PostgreSQL. `members.child` tidak pernah berperan Admin atau Owner (constraint). Sesi akun kelolaan berjenis `pin` dan sesi jenis lain tidak sah untuk akun itu, begitu pula sebaliknya. `family_action` dari migrasi 005 tetap utuh sebagai `family_action_base` dan tidak dapat dipanggil aplikasi.


## Adendum keputusan Product Owner · finalisasi Sprint 05

Riwayat D-34 sampai D-37 di atas dipertahankan. Isi di bawah menggantikan bagian yang bertentangan.

**D-34 (koreksi).** Peran keluarga dan hubungan wali tetap terpisah. Owner maupun Admin boleh *mengajukan* status wali (termasuk untuk dirinya), tetapi tidak boleh *menyetujui* pengajuannya sendiri. Diterapkan sebagai aturan dua pihak yang dijaga constraint database: penyetuju harus Owner atau Admin yang bukan pengaju dan bukan calon wali, dengan verifikasi ulang. Pernyataan `confirmed` hanya pengakuan operasional, bukan bukti perwalian hukum. Tahapan: pengakuan (`confirmed`), pengajuan (`pending`), persetujuan (`verified`). Tafsiran saya sebelumnya bahwa Owner boleh menunjuk dirinya dicabut. Bukti perwalian hukum dan penyelesaian sengketa tetap Deferred. **Akibat:** keluarga dengan satu pengelola tidak dapat memperoleh wali sah (lihat D-39).

**D-35 (penyesuaian).** Semua kontrol PIN dipertahankan. Temuan keamanan: wali yang mengatur ulang PIN menentukan PIN baru, sehingga dapat masuk sebagai anak lewat `POST /auth/child`. **Perlindungan diary privat setelah reset PIN tidak terpenuhi** dan tidak boleh diklaim. Kalimat "tidak membuka diary" dihapus dari antarmuka dan kontrak. Diary Sprint 06 diblokir sampai D-40 disetujui.

**D-36 (kebijakan).** 0–12 tahun: profil tanpa login atau akun kelolaan. 13–17: konversi ke mandiri dengan persetujuan wali sah. 18 ke atas: diajukan sendiri. Tanggal lahir tidak diketahui: tidak ada konversi. Tidak ada konversi otomatis karena ulang tahun. Akun kelolaan menjadi mandiri memakai email terverifikasi (OTP) dan kata sandi, verifikasi ulang PIN, mempertahankan ID profil, ruang pribadi, keanggotaan dan hubungan keluarga, serta mencabut PIN dan semua sesi. Yang belum didefinisikan dan tidak diaktifkan: klaim profil tanpa login (D-41), jalur OAuth untuk konversi (Deferred, hanya email dan kata sandi) dan pemulihan anak dewasa yang lupa PIN (D-42).

**D-35 (utang teknis yang dicatat).** Pembatas laju terdistribusi sebelum produksi. Mitigasi penguncian akun yang dapat dipakai menunda login anak (DoS terarah). Pengujian brute force berkelanjutan dan pengujian keamanan reset PIN yang lebih luas (bukti sekarang: `children-db.mjs` dan `sprint05.mjs`).

**D-37.** Kategori usia `child` 0–12, `teen` 13–17, `adult` 18–59, `elderly` 60 ke atas, `unknown`. Dihitung dari tanggal lahir saat dibaca. Pilihan tampilan (`child`, `teen`, `adult`, `senior`) terpisah dan tidak memengaruhi izin. Tanggal lahir tidak diketahui memakai tampilan umum (`adult`).

### Usulan yang menunggu keputusan Product Owner (belum diaktifkan)

**D-39 · Verifikasi wali untuk keluarga dengan satu pengelola.** Opsi: (a) peninjau platform (SUPER_ADMIN, BR-01) memeriksa bukti di luar aplikasi dan menyetujui, dengan audit, (b) calon penyetuju pihak ketiga yang diundang hanya untuk satu pengesahan tanpa menjadi anggota, (c) kode pengesahan dari lembaga terpercaya. Rekomendasi: (a) sebagai langkah pertama karena tidak menambah anggota dan tidak mengarang bukti hukum. Sampai diputuskan, pengajuan tetap `pending`.

**D-40 · Pemisahan kunci diary dari kredensial login.** Masalah: siapa pun yang memegang PIN dapat menjadi pengguna itu. Usulan: setiap diary dienkripsi dengan kunci data pengguna yang dibungkus kunci turunan dari rahasia terpisah ("kunci jurnal": frasa sandi atau passkey) yang tidak pernah ditentukan atau diatur ulang pihak lain, dengan kode pemulihan yang dipegang penulis. Reset PIN tidak mengubah kunci itu. Konsekuensi: lupa kunci tanpa kode pemulihan berarti entri lama tidak terbaca. Perlu persetujuan sebelum Sprint 06 dan keputusan untuk pembaca yang berbagi.

**D-41 · Bukti kepemilikan klaim profil tanpa login.** Usulan: kode klaim sekali pakai yang dibuat wali sah (13–17) atau, untuk 18 ke atas, pengelola keluarga dengan verifikasi ulang, diserahkan langsung, kedaluwarsa pendek, hanya hash disimpan, dipakai saat pendaftaran akun baru yang menempel pada profil yang sama (tanpa profil baru dan tanpa penggabungan). Perlu diputuskan penerbit untuk dewasa dan siapa menyetujui.

**D-42 · Pemulihan anak dewasa yang lupa PIN.** Usulan: setelah 18 tahun anak dapat menambahkan email terverifikasi sebelum lupa PIN. Tanpa email, pemulihan hanya lewat peninjau platform dengan bukti identitas di luar aplikasi. Wali tidak mendapat kembali kontrol. Belum ada jalur otomatis dan tidak ada bypass.


## Adendum keputusan Product Owner · penutupan keamanan Sprint 05 (2 Januari 2027)

Riwayat di atas dipertahankan. Tabel status aktual:

| Keputusan | Status | Catatan |
|---|---|---|
| D-34 Verifikasi wali | **Accepted** | Aturan dua pihak untuk wali terverifikasi internal. Owner dan Admin tidak menyetujui pengajuannya sendiri. Peran keluarga tidak memberi hak wali. Pengakuan bukan bukti hukum. Keluarga satu pengelola memakai D-39 |
| D-35 PIN | **Accepted** | Kebijakan PIN disetujui. Utang teknis: pembatas laju terdistribusi, mitigasi lockout terarah. Reset PIN tidak melindungi diary sebelum D-40 terpenuhi |
| D-36 Konversi | **Partially Accepted**, konversi **diblokir** (D-44) | Email dan kata sandi dipertahankan sebagai mekanisme. Deferred: Google, Apple, klaim profil tanpa login, pemulihan dewasa tanpa PIN |
| D-37 Kategori usia | **Accepted** | Diimplementasikan (migrasi 009). Pembatasan di bawah 18 tahun (D-43) |
| D-38 Pembatasan akun kelolaan | **Accepted** | Tidak berubah |
| D-39 Wali deklaratif | **Accepted dengan penyesuaian**, diimplementasikan (migrasi 010) | Lihat di bawah |
| D-40 Diary Vault | **Accepted sebagai kebijakan keamanan** | [ADR-001](ADR-001-DIARY-VAULT.md), [threat model](THREAT-MODEL-DIARY-VAULT.md) dan PoC tersedia. Implementasi adalah acceptance gate pertama Sprint 06 |
| D-41 Klaim profil | **Deferred** | Backlog account lifecycle. Endpoint tetap tidak aktif dan tidak dihitung selesai |
| D-42 Pemulihan dewasa | **Partially Accepted** | Kebijakan disetujui, implementasi Deferred. Wewenang reset PIN wali berakhir pada 18 tahun (teruji) |
| D-43 Pembatasan di bawah 18 tahun | **Accepted**, diimplementasikan (migrasi 010) | Lihat di bawah |
| D-44 Gerbang konversi | **Accepted (teknis, keamanan)**, diimplementasikan | Lihat di bawah |

### D-39 · Wali deklaratif untuk keluarga dengan satu pengelola

Status wali dibedakan: **pengajuan** (menunggu pihak lain), **wali deklaratif**, **wali terverifikasi internal** (dua pihak) dan **dicabut atau tidak aktif**. Wali deklaratif hanya untuk keluarga inti yang tidak pernah memiliki pengelola lain: satu-satunya pengelola adalah Owner, tidak ada anggota lain berperan Owner atau Admin (termasuk yang sudah dikeluarkan atau keluar, karena perannya tetap tercatat), tidak pernah ada perubahan peran atau alih Owner di keluarga itu. Pemanggil harus dewasa dengan akun mandiri aktif dan keanggotaan aktif, verifikasi ulang, pernyataan tanggung jawab eksplisit dan hanya untuk dirinya. Anak tidak boleh sudah memiliki status wali aktif atau pengajuan. Tercatat di audit (`guardian.declare`). Tidak memberi status perwalian hukum.

Boleh: mengelola profil anak, mengaktifkan akun kelolaan, reset PIN login selama anak di bawah 18. **Tidak boleh:** membaca diary privat atau membuka Diary Vault, mereset rahasia Vault, mengklaim profil anak, mengambil alih akun mandiri, memberikan dirinya status terverifikasi internal (persetujuan dua pihak menolak baris deklaratif) dan menyetujui konversi akun mandiri.

Risiko yang ditinjau: (1) *mengeluarkan atau menurunkan pengelola lain untuk melewati verifikasi*: ditutup karena peran Owner atau Admin dan kejadian ganti peran tetap tercatat sehingga keluarga itu tidak lagi memenuhi syarat satu pengelola, (2) *pengelola tambahan datang kemudian*: status deklaratif tidak naik otomatis, peningkatan hanya dengan mengakhiri lalu mengajukan dua pihak, (3) *pencabutan*: pengelola yang berwenang dapat mengakhiri, Admin tidak mengakhiri wali yang Owner, tanpa wali sah sesi anak berakhir, (4) *keluarga baru dibuat sendiri untuk anak rekaan*: hanya menghasilkan profil yang ditulis sendiri tanpa akses ke profil nyata orang lain karena klaim dan konversi tidak aktif. Pembuktian perwalian hukum dan penyelesaian sengketa tetap Deferred.

### D-43 · Pembatasan di bawah 18 tahun

Pengguna yang belum 18 tahun atau tanggal lahirnya tidak diketahui tidak dapat membuat keluarga, menjadi Owner atau Admin, atau memakai tindakan pengelola. Backend memeriksa di fungsi `family_action` dan `child_action` dan trigger `members_adult_manager` menjaga di tingkat tabel. Akun mandiri tidak otomatis berarti dewasa. Tampilan tidak memengaruhi izin. Bergabung ke keluarga tetap diizinkan. Tindakan yang tetap tersedia bagi pengelola yang belum dewasa (data lama): melihat, draf, keluar, alih Owner dan tutup akun. Data lama tidak diubah otomatis.

### D-44 · Gerbang konversi akun kelolaan

Temuan: wali yang mereset PIN menentukan kredensial anak. Dengan kredensial itu wali dapat masuk sebagai anak, mengajukan konversi dengan email miliknya dan, untuk usia 13–17, juga menyetujui konversi itu sebagai wali. Untuk 18 ke atas tidak ada persetujuan sama sekali. Verifikasi email baru tidak membuktikan kepemilikan profil lama. Risiko ada, jadi konversi **diblokir**: `rk.conversion_enabled()` bernilai salah, `conversion_request`, `conversion_verify` dan keputusan wali mengembalikan `CONVERSION_BLOCKED`, antarmuka tidak menampilkan formulir dan ketiga operasi tidak dihitung aktif. Mekanisme (verifikasi PIN, kode email, persetujuan wali internal, atomik, pencabutan PIN dan sesi) tetap ada dan diuji dengan gerbang dibuka sementara dalam transaksi uji yang dibatalkan. Gerbang baru boleh dibuka bila pembuktian identitas independen yang tidak dapat dipalsukan wali tersedia, misalnya penguasaan Diary Vault (D-40) dan persetujuan Product Owner.

## Riwayat versi

Versi 1.1 menggantikan usulan v1.0 sejauh disebut dalam D-01–16. Rincian teknis lain dalam arsip tidak memperoleh persetujuan otomatis. Lihat [roadmap](ROADMAP.md), [backlog](BACKLOG.md) dan [catatan perubahan](CHANGELOG.md). Untuk perubahan berikutnya, catat tanggal, pengambil keputusan, alasan, RK dan keputusan yang digantikan.

<details>
<summary>Arsip v1.0 · Audit 24 dan 29 Desember 2026 sebelum keputusan Product Owner</summary>

## Urutan peninjauan

| Kapan | Keputusan yang dibutuhkan | Dampak bila belum disepakati |
|---|---|---|
| Saat merencanakan Sprint 01 | D-01, D-02 dan D-16 untuk ruang pribadi, sesi dan atribut anggota. Tentukan apakah pengaturan mencakup perangkat lain. | Tes teknis dapat memakai sesi fiktif. Kontrak registrasi, navigasi dan profil publik masih terbuka. |
| Sebelum P0 menurut PRD dan tahap 05 | D-03 untuk persetujuan dan masa berlaku QR, D-04 untuk verifikasi wali dan pemulihan anak, D-07 untuk persetujuan, penyedia dan retensi AI. | Catat persetujuan atau penundaan eksplisit dari pemilik. Jangan menganggap 24 jam, PIN contoh atau pemrosesan anak telah disetujui. |
| Sebelum P1 dan P2 | D-06 untuk sengketa dan pemulihan Owner, D-11 untuk pengalihan Drive, D-12 untuk konflik wali, akhir pemantauan jajan dan pengelola kas. | Peran, pembagian berkas dan dana harus tetap dibatasi pada kewenangan yang sudah dapat dibuktikan. |

## Daftar terbuka

Semua D di bawah **belum diputuskan**. Kolom terakhir menyatakan peninjau dan waktu penerapan menurut [roadmap](ROADMAP.md). Ikuti waktu peninjauan yang lebih awal pada tabel di atas jika diminta PRD. Urutan, durasi dan cakupan sprint masih usulan.

### Identitas, akses dan tampilan

| ID | Ketidaksesuaian atau kebutuhan | Usulan yang perlu ditinjau | Peninjau dan waktu |
|---|---|---|---|
| D-01 | RK-01/02/04. [Prototipe](../08/RumahKita-Prototipe-v1.0.html) menanyakan nama setelah daftar. `PostAuthRegisterDto` mewajibkannya saat daftar. Nama dibatasi 24 karakter di prototipe dan 120 di skema. Mekanisme melanjutkan profil dan memilih ruang terakhir belum eksplisit. | Pertimbangkan meminta nama saat daftar dan mengisinya kembali di `/mulai`. Tentukan penanda profil selesai, sumber ruang terakhir yang sah dan kapan ruang pribadi dibuat. Jangan membuat nama atau tanggal lahir fiktif untuk akun pengguna. | Pemilik dan tim teknis, sebelum sprint 02 |
| D-02 | RK-01. Tahap 10 menyebut 900 detik sebagai usulan tetapi `Session.expiresIn` mengunci 900. Cookie `__Host-rk_refresh` memakai Secure, sementara starter memakai HTTP lokal. Penyimpanan transaksi OAuth, pemulihan, pembatasan percobaan dan pencabutan rangkaian token belum lengkap. | Tentukan masa berlaku dan rotasi, aturan verifikasi email, pengaitan identitas, verifikasi ulang serta alur lintas tab. Uji cookie pada origin lokal yang sesuai tanpa menurunkan aturan produksi. Pisahkan penyedia tiruan dan kredensial nyata. | Teknis bersama pemilik untuk perilaku akun, sprint 01–03 |
| D-03 | RK-05. Masa berlaku QR 24 jam dan persetujuan Owner/Admin masih usulan BR-02. Pratinjau API menambah ID dan zona pada nama serta jenis keluarga. Contoh `personal` bertentangan dengan FK dan CHECK undangan. | Putuskan masa berlaku, pemutus, data minimum pemohon dan pratinjau serta status permintaan saat kedaluwarsa. Usulkan persetujuan pengelola selain pemohon, satu permintaan tertunda dan pembatalan atomik saat dicabut. Koreksi contoh kontrak saat modul dikerjakan. | Pemilik, sebelum QR pada sprint 04 |
| D-04 | RK-01/02/06. [Sitemap](../06-RumahKita-Sitemap-dan-Alur-v1.0.md) mengarahkan wali membuat profil. API membatasi pembuat ke Owner/Admin, dan aktivasi akun anak ke keluarga inti. PIN 6–12 digit masih usulan. | Tetapkan siapa mengajukan dan memverifikasi, bukti wali, klaim profil, penanganan sengketa, pemulihan tanpa membuka jurnal lama dan langkah jika calon pemilik sudah punya profil. Pertahankan ID profil dan riwayat jajan. | Pemilik, sebelum merancang peran dan akun anak di sprint 04–05 |
| D-05 | RK-02/07/09. Tahap 06–07 dan [HTML tahap 08](../08/RumahKita-Prototipe-v1.0.html) berbeda pada navigasi tablet, ukuran desktop dan pemilih penerima. | Gunakan prototipe untuk komposisi dan tema. Tinjau panel yang dapat ditutup di 768 px, sidebar 248 px serta konten 1120 px di 1440 px. Pertahankan opsi memilih beberapa penerima sesuai PRD. Jangan mengunci tanggal maksimum ke tanggal demo. | Pemilik dan desain, sebelum komponen terkait |
| D-06 | RK-03/06. API menerima `acceptanceProof` saat pengalihan Owner tanpa alur penerbitan bukti. BR-15 mencakup konflik, perpisahan, kematian dan profil kenangan. | Sepakati bukti persetujuan penerima dewasa, pemulihan Owner terakhir, verifikasi kematian, penanganan sengketa serta batas data historis. Kepemilikan ruang tidak memindahkan Drive atau hak jurnal. | Pemilik, sebelum alih Owner dan siklus keanggotaan |
| D-16 | RK-02/03/06. Matriks RK-06 membedakan izin sendiri dari peran yang boleh dilihat pengelola. [Member](../10/openapi.yaml#L11649) selalu menyertakan peran dan penanda anak. Daftar anggota dapat dibaca anggota aktif. | Tentukan apakah peran dan status anak boleh ditampilkan kepada anggota biasa. Pertimbangkan identitas minimum untuk daftar umum, tampilan pengelola terpisah serta identitas keanggotaan dan izin efektif pengguna sendiri. Hindari menerka hubungan lewat nama atau urutan daftar. | Pemilik dan teknis, rancangan sprint 01, sebelum daftar anggota sprint 04 |

### Jurnal, agenda dan pekerjaan latar

| ID | Ketidaksesuaian atau kebutuhan | Usulan yang perlu ditinjau | Peninjau dan waktu |
|---|---|---|---|
| D-07 | RK-09/14. PRD meminta pemrosesan setiap simpan. Kontrak mensyaratkan persetujuan yang masih berlaku. Belum ada ketentuan untuk anak yang belum memenuhi persetujuan. | Tentukan apakah penulisan dapat berlanjut tanpa analisis, siapa menyetujui, versi kebijakan, penyedia, retensi dan penghapusan termasuk salinan serta hasil turunan. Jangan mengirim ke penyedia saat izin belum sah. Kegagalan AI tidak membatalkan simpan. | Pemilik, sebelum sprint 06 dan sebelum data nyata |
| D-08 | RK-08/09/14. BR-05 mengusulkan daftar penerima pada saat berbagi. Perubahan grant tidak otomatis menaikkan versi. Pencarian teks atas isi terlindungi belum dirancang. | Tinjau daftar tetap untuk mode keluarga, pembagian ulang saat bergabung kembali, konflik 409, kebijakan revisi saat hanya pembaca berubah, dan pencarian yang tidak menyalin teks privat ke indeks terbuka. Selaraskan batas revisi API dengan database. | Pemilik untuk perilaku berbagi, teknis untuk versi dan pencarian, sprint 06 |
| D-09 | RK-04/10–12/21/23. Tahap 06 meminta draf tersimpan di asal dan tautan notifikasi. Kontrak belum menetapkan penyimpanan draf, tujuan notifikasi dan pembacaan preferensi. | Putuskan masa hidup draf, penanganan ketika izin hilang, aturan pengulangan dan pengecualian, zona waktu, jendela pembuatan tugas dan pembatalan pekerjaan lama. Tinjau pembukaan notifikasi melalui pemeriksaan izin baru. | Teknis dan pemilik, draf sebelum sprint 04, jadwal sebelum sprint 07 |
| D-10 | RK-07/13. `x-access` memerlukan editor aplikasi. `members.role` hanya mewakili peran ruang. Pengiriman izin efektif ke navigasi juga belum dirinci. | Definisikan penunjukan dan pencabutan editor di tingkat aplikasi serta informasi tindakan yang boleh tampil. Pisahkan artikel umum, kartu yang bersumber dari agenda dan saran pribadi penulis. | Pemilik dan teknis, sebelum sprint 08 |

### Penyimpanan, keuangan dan fase lanjutan

| ID | Ketidaksesuaian atau kebutuhan | Usulan yang perlu ditinjau | Peninjau dan waktu |
|---|---|---|---|
| D-11 | RK-09/15/19/20/28/30/31. Pemilik Drive bisa keluar. Batas 25 MiB dan scope `drive.file` masih usulan. Tujuan unggahan belum tersimpan di aset. ID aset hanya unik per ruang (A08). | Putuskan penanggung jawab, kuota, migrasi, klasifikasi, deduplikasi, masa simpan dan status izin langsung. Tinjau rujukan lampiran lewat entri bersama dan verifikasi ruang penyimpanan penulis sebelum membuka berkas. | Pemilik dan teknis, sebelum sprint 09 |
| D-12 | RK-16/17. Belum ada ambang usia bawaan, penengah beberapa wali, akhir pemantauan atau aturan pendanaan bagi wali tanpa hak baca kas. DDL melarang pencatat berstatus anak, termasuk setelah dewasa (A09). | Tetapkan wali yang boleh mengubah batas, syarat dewasa, perubahan status anak, penunjukan pencatat dan sumber alokasi sah. Jangan membakukan angka 17 dari skenario uji. Jika data usia kurang, tutup laporan anak sambil menjaga akses jajan yang sah. | Pemilik, sebelum sprint 10 |
| D-13 | RK-16–19. Konflik contoh bulan (A07), batas mutasi 18 digit, hasil percobaan ulang, agregat kategori, tanggal struk dan koreksi item perlu diselaraskan. | Usulan teknis untuk bulan adalah menolak tanggal selain tanggal satu dan memperbaiki contoh. Tinjau asal kategori jajan, cakupan dan retensi kunci, validasi muatan, koreksi lewat pembalik serta kolom pratinjau. Satu struk hanya menghasilkan satu transfer saat dikonfirmasi. | Pemilik untuk perilaku, teknis untuk transaksi, sprint 10–12 |
| D-14 | RK-22/27–29. Kartu darurat berada di halaman pribadi tetapi penerima berada dalam satu ruang. DTO dokumen belum memuat kategori dan detail resep belum punya cerita. | Tentukan ruang penerima dan informasi pilihan, pemisahan kesehatan dari darurat, kategori dan penerima dokumen, serta bentuk cerita resep. Hindari penyalinan data medis otomatis. | Pemilik, sebelum modul terkait di sprint 13–16 |
| D-15 | RK-32/33. PRD mencakup saran beberapa sumber. Skema dan API tahap 10 hanya menyediakan sumber agenda. | Tinjau sumber per kategori dan penerima, persetujuan serta perubahan kontrak sebelum memperluas. Jangan memakai jurnal, refleksi atau sinyal aktivitas privat. Hitung ulang rekap setelah pencabutan. | Pemilik dan teknis, sebelum sprint 18 |

## Pemutakhiran

Saat keputusan diberikan, tambahkan tanggal, pemberi keputusan, pilihan beserta alasan, RK terdampak dan artefak yang perlu diselaraskan. Tandai keputusan yang digantikan dengan rujukan ke pengganti. Catat perubahan yang benar-benar diterapkan di [CHANGELOG](CHANGELOG.md), lalu perbarui [backlog](BACKLOG.md) dan [progres](PROGRESS.md).

</details>
