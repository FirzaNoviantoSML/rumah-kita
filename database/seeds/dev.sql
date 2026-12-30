INSERT INTO rk.articles(id,topic,title,body,published_at) VALUES
('b3ab8101-b83e-4abd-931f-b488f7000001','Waktu bersama','Jalan sore tanpa agenda','Ajak satu anggota keluarga berjalan sebentar. Biarkan ia memilih arah dan menceritakan bagian terbaik dari harinya.',now()),
('b3ab8101-b83e-4abd-931f-b488f7000002','Kenangan','Cerita di balik satu foto','Pilih foto lama saat makan bersama. Minta setiap orang menceritakan satu hal yang diingat dari hari itu.',now()),
('b3ab8101-b83e-4abd-931f-b488f7000003','Keseharian','Sarapan pilihan anak','Beri anak dua pilihan menu sederhana. Libatkan ia dalam menyiapkan meja dan memilih buah untuk dibagikan.',now())
ON CONFLICT (id) DO NOTHING;
