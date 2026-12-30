# Kamus data RumahKita · skema rk

## Migrasi 019–020 · Agenda Sprint 07

- `events` menambah audience, batas tanggal sepanjang hari dengan akhir eksklusif, pengecualian dan batas pengulangan, jenis hari spesial, revisi isi serta waktu pembaruan. `starts_at` dan `ends_at` tetap `timestamptz`. Agenda lama tanpa audience tidak ikut kalender baru.
- `attendees` tetap mengikat penerima dan RSVP pada ID keanggotaan dalam `space_id`. Audience keluarga mengambil snapshot keanggotaan saat disimpan.
- `notifications` menambah revisi sumber dan tanggal kemunculan. `dedup_key` mengikat entri, revisi, dan tanggal tersebut. `preferences.changed_at` mencegah pengaktifan ulang pengingat yang sudah lewat.
- `drafts` memakai kunci `agenda` dan batas D-09. Relasi dan kunci utama pada ERD tahap 09 tetap. [Migrasi 019](../../database/migrations/019-agenda.sql) · [migrasi 020](../../database/migrations/020-agenda-reminders.sql).

## Migrasi 013–018 · Sprint 06

| Objek | Batas dan penggunaan |
|---|---|
| vault_access, vault_challenges | Akses terikat sesi dan masa berlaku. Challenge ada pada sesi, tujuan, versi pembungkus dan tenggat. |
| vaults.verification_key, journals.private_vault | Public key ECDSA dan penanda entri privat baru. Tanggal aktual entri ada dalam ciphertext. |
| diary_drafts | PK ruang dan ID anggota asal. FK gabungan pemilik. Tenant personal, versi UUID, ciphertext dan kedaluwarsa. |
| private_moods | PK profil dan ID tanggal pseudonim. Revisi dan ciphertext. Baris penghapusan berisi ciphertext NULL. |
| diary_recipient_keys | Public key ECDH, pembungkus privat berbasis Vault dan versi UUID per profil. |
| diary_audiences, diary_reader_keys | Revisi akses dipisah dari isi. Snapshot penerima terikat ID keanggotaan asli dan versi kunci. Ciphertext publikasi dan amplop penerima terpisah dari isi Vault penulis. |
| consents, reflections | Tujuan `diary-reflection-mock` dan kebijakan `mock-local-v1`. Hasil terikat ID consent, revisi entri, UUID percobaan serta masa berlaku. |

Role aplikasi mengakses tabel Sprint 06 lewat fungsi terdaftar. Lihat [arsitektur dan daftar migrasi](../12-development/SPRINT-06.md).

## Migrasi 005–007 · 30 Desember 2026

| Objek | Kolom dan batas baru | Penggunaan |
|---|---|---|
| spaces | emblem text wajib, home, leaf, sun atau heart | Identitas visual keluarga. archived_at yang sudah ada untuk arsip lunak |
| members | Tetap memakai ix_members_5 dan ix_members_6 | Satu keanggotaan aktif per profil per ruang dan paling banyak satu Owner. Trigger family_created dan family_owner_changed memeriksa batas minimum saat commit |
| invites | invites_one_current pada space_id saat revoked_at kosong | Hanya hash token, satu QR belum dicabut, waktu berlaku juga diperiksa. Entri lama diakhiri sebelum penggantian |
| join_requests | Tambahan status expired. Batas unik historis per QR dan pemohon dilepas | ix_join_requests_13 membatasi satu pending per profil dan ruang. Pengajuan ulang punya ID baru. Label tidak dikembalikan untuk riwayat tertutup atau akses lama |
| ownership_transfers | PK (space_id,id), owner_id, successor_id, created_at, expires_at, status, decided_at | Dua FK ke members dalam satu ruang. Satu pending per ruang lewat transfer_pending. Hasil accepted, rejected, cancelled atau expired |
| drafts | PK (space_id,member_id,draft_key), content text hingga 10.000 karakter, revision uuid, updated_at timestamptz | FK ke anggota asal. Kunci 1–64 karakter. Konflik revisi 409. Tidak dapat dibuka setelah 720 jam |
| audit_log | Skema lama, daftar tindakan administratif terbatas | Pelaku, tindakan, jenis dan ID objek, waktu serta hasil. Tidak menyimpan nama, isi draf, diary atau token |

Fungsi masuk aplikasi tambahan adalah `rk.family_action(uuid,text,uuid,uuid,jsonb)` dan `rk.family_list(uuid,text,uuid)`. Keduanya memeriksa ulang sesi. Helper `record_family`, `family_member`, `end_membership`, `expire_family` dan trigger `require_family_owner` tidak tersedia langsung bagi login aplikasi. Kedaluwarsa dibatasi saat baca dan diperbarui ketika tindakan terkait berjalan. Tidak ada pembersihan massal.

**29 Desember 2026 · Sprint 01.** Nama historis 01_schema.sql merujuk ke [migrasi 001](../../database/migrations/001-initial.sql). Definisi 48 tabel di bawah tidak berubah. Indeks tambahan dirangkum di bawah tiap tabel.

[Migrasi 002](../../database/migrations/002-demo-guides.sql) menambahkan view `rk.demo_guides` dengan kolom `id` (uuid), `topic`, `title` dan `body` (text). View membatasi pembacaan ke tiga ID seed yang telah terbit dan belum dihapus. Login API lokal hanya memiliki hak baca melalui view ini di skema rk. Lihat [adendum desain](README.md) untuk rencana tahap berikutnya.

## Tambahan migrasi 003 dan 004

Definisi di bawahnya adalah dasar migrasi 001. Kolom dan tabel ini ditambahkan kemudian. Login aplikasi tidak memiliki hak tabel, semua akses lewat fungsi `SECURITY DEFINER`.

| Objek | Kolom | Keterangan |
|---|---|---|
| profiles (003) | onboarding_completed_at timestamptz, hide_name boolean | Penanda onboarding dan preferensi sembunyikan nama |
| sessions (003) | csrf_hash text, space_selected_at timestamptz | Hash token CSRF dan waktu pemilihan ruang |
| email_verifications (003) | identity_id, challenge_hash, code_hash, attempts, sends, issued_at, expires_at, consumed_at | Verifikasi OTP email |
| sessions (004) | device_label text (1–80), last_seen_at timestamptz, reauth_at timestamptz, via text (`email`, `google`, `apple`) | Label kasar dari User-Agent tanpa IP, waktu aktif terakhir, waktu verifikasi ulang terakhir (berlaku 5 menit), cara masuk |
| identities (004) | display_hint text (1–120) | Petunjuk tersamar, misalnya `d***@example.test`, untuk daftar cara masuk |
| password_resets (004) | id, identity_id → identities, token_hash (hex 64, unik), created_at, expires_at, consumed_at | Token reset sekali pakai. Hanya hash SHA-256 |
| oauth_transactions (004) | id, state_hash (unik), binding_hash, provider (`google`, `apple`), purpose (`login`, `link`, `reauth`), session_id → sessions (wajib kecuali `login`), created_at, expires_at, consumed_at | Transaksi OAuth sekali pakai. Nonce dan PKCE diturunkan dari id, tidak disimpan |

## 01 · Akun dan ruang

![ERD 1](erd/01.svg)

### profiles

Profil stabil, termasuk anak tanpa login · RK-02 RK-07 RK-26

```sql
id uuid NOT NULL DEFAULT gen_random_uuid()
created_at timestamptz NOT NULL DEFAULT now()
deleted_at timestamptz
display_name text NOT NULL
born_on date
layout text DEFAULT 'adult' NOT NULL
zone text DEFAULT 'Asia/Jakarta' NOT NULL
status text DEFAULT 'active' CHECK (status IN ('active','memorial','closed')) NOT NULL

PRIMARY KEY (id)

```

### accounts

Satu akun per profil yang dapat masuk · RK-01 RK-02

```sql
id uuid NOT NULL DEFAULT gen_random_uuid()
created_at timestamptz NOT NULL DEFAULT now()
profile_id uuid NOT NULL
managed boolean DEFAULT false NOT NULL
disabled_at timestamptz

PRIMARY KEY (id)
FOREIGN KEY (profile_id) REFERENCES profiles (id)
UNIQUE (profile_id)

```

### identities

Identitas email, sosial, atau username anak · RK-01

```sql
id uuid NOT NULL DEFAULT gen_random_uuid()
created_at timestamptz NOT NULL DEFAULT now()
account_id uuid NOT NULL
provider text CHECK (provider IN ('email','google','apple','username')) NOT NULL
subject text NOT NULL
secret_hash text
verified_at timestamptz

PRIMARY KEY (id)
FOREIGN KEY (account_id) REFERENCES accounts (id)
UNIQUE (provider,subject)
CHECK (provider NOT IN ('email','username') OR secret_hash IS NOT NULL)

CREATE INDEX ix_identities_1 ON identities (account_id);
```

### sessions

Sesi perangkat dan ruang terakhir · RK-01 RK-04

```sql
id uuid NOT NULL DEFAULT gen_random_uuid()
created_at timestamptz NOT NULL DEFAULT now()
account_id uuid NOT NULL
token_hash text UNIQUE NOT NULL
expires_at timestamptz NOT NULL
revoked_at timestamptz
last_space_id uuid

PRIMARY KEY (id)
FOREIGN KEY (account_id) REFERENCES accounts (id)
FOREIGN KEY (last_space_id) REFERENCES spaces (id)

CREATE INDEX ix_sessions_2 ON sessions (account_id);
CREATE INDEX ix_sessions_3 ON sessions (last_space_id);
```

### spaces

Ruang pribadi, keluarga inti atau besar · RK-03 RK-04

```sql
id uuid NOT NULL DEFAULT gen_random_uuid()
created_at timestamptz NOT NULL DEFAULT now()
personal_owner uuid
kind text CHECK (kind IN ('personal','core','extended')) NOT NULL
label text NOT NULL
zone text DEFAULT 'Asia/Jakarta' NOT NULL
archived_at timestamptz

PRIMARY KEY (id)
FOREIGN KEY (personal_owner) REFERENCES profiles (id)
UNIQUE (id,kind)
UNIQUE (personal_owner)
CHECK ((kind='personal')=(personal_owner IS NOT NULL))

```

### members

Satu masa keanggotaan per baris · RK-03 RK-04 RK-06 RK-07

```sql
space_id uuid NOT NULL
id uuid NOT NULL DEFAULT gen_random_uuid()
created_at timestamptz NOT NULL DEFAULT now()
profile_id uuid NOT NULL
role text DEFAULT 'member' CHECK (role IN ('owner','admin','member')) NOT NULL
kin_label text
left_at timestamptz
child boolean DEFAULT false NOT NULL
cashier boolean DEFAULT false NOT NULL
cash_age smallint CHECK (cash_age BETWEEN 0 AND 120)

FOREIGN KEY (space_id) REFERENCES spaces (id)
PRIMARY KEY (space_id,id)
FOREIGN KEY (profile_id) REFERENCES profiles (id)
UNIQUE (space_id,id,profile_id)
CHECK (NOT child OR NOT cashier)

CREATE INDEX ix_members_4 ON members (profile_id);
CREATE UNIQUE INDEX ix_members_5 ON members (space_id,profile_id) WHERE left_at IS NULL;
CREATE UNIQUE INDEX ix_members_6 ON members (space_id) WHERE role='owner' AND left_at IS NULL;
```

### guardians

Hak wali yang disahkan untuk satu anak · RK-06 RK-17

```sql
space_id uuid NOT NULL
space_kind text NOT NULL CHECK (space_kind IN ('core','extended'))
id uuid NOT NULL DEFAULT gen_random_uuid()
created_at timestamptz NOT NULL DEFAULT now()
guardian_id uuid NOT NULL
child_id uuid NOT NULL
verified_at timestamptz
ended_at timestamptz
sets_age boolean DEFAULT false NOT NULL

FOREIGN KEY (space_id,space_kind) REFERENCES spaces (id,kind)
PRIMARY KEY (space_id,id)
FOREIGN KEY (space_id,guardian_id) REFERENCES members (space_id,id)
FOREIGN KEY (space_id,child_id) REFERENCES members (space_id,id)
CHECK (guardian_id<>child_id)

CREATE INDEX ix_guardians_7 ON guardians (space_id,guardian_id);
CREATE INDEX ix_guardians_8 ON guardians (space_id,child_id);
CREATE UNIQUE INDEX ix_guardians_9 ON guardians (space_id,guardian_id,child_id) WHERE ended_at IS NULL;
```

### invites

QR berisi token acak, database hanya menyimpan hash · RK-05

```sql
space_id uuid NOT NULL
space_kind text NOT NULL CHECK (space_kind IN ('core','extended'))
id uuid NOT NULL DEFAULT gen_random_uuid()
created_at timestamptz NOT NULL DEFAULT now()
issuer_id uuid NOT NULL
token_hash text UNIQUE NOT NULL
expires_at timestamptz NOT NULL
revoked_at timestamptz

FOREIGN KEY (space_id,space_kind) REFERENCES spaces (id,kind)
PRIMARY KEY (space_id,id)
FOREIGN KEY (space_id,issuer_id) REFERENCES members (space_id,id)
CHECK (expires_at>created_at)

CREATE INDEX ix_invites_10 ON invites (space_id,issuer_id);
```

### join_requests

Permintaan masuk dan keputusan · RK-05

```sql
space_id uuid NOT NULL
space_kind text NOT NULL CHECK (space_kind IN ('core','extended'))
id uuid NOT NULL DEFAULT gen_random_uuid()
created_at timestamptz NOT NULL DEFAULT now()
invite_id uuid NOT NULL
applicant_id uuid NOT NULL
reviewer_id uuid
status text DEFAULT 'pending' CHECK (status IN ('pending','approved','rejected','cancelled')) NOT NULL
decided_at timestamptz

FOREIGN KEY (space_id,space_kind) REFERENCES spaces (id,kind)
PRIMARY KEY (space_id,id)
FOREIGN KEY (space_id,invite_id) REFERENCES invites (space_id,id)
FOREIGN KEY (applicant_id) REFERENCES profiles (id)
FOREIGN KEY (space_id,reviewer_id) REFERENCES members (space_id,id)
UNIQUE (space_id,invite_id,applicant_id)

CREATE INDEX ix_join_requests_11 ON join_requests (applicant_id);
CREATE INDEX ix_join_requests_12 ON join_requests (space_id,reviewer_id);
CREATE UNIQUE INDEX ix_join_requests_13 ON join_requests (space_id,applicant_id) WHERE status='pending';
```

### kinships

Hubungan keluarga untuk silsilah · RK-26

```sql
space_id uuid NOT NULL
space_kind text NOT NULL CHECK (space_kind IN ('core','extended'))
id uuid NOT NULL DEFAULT gen_random_uuid()
created_at timestamptz NOT NULL DEFAULT now()
deleted_at timestamptz
source_id uuid NOT NULL
target_id uuid NOT NULL
kind text CHECK (kind IN ('parent','partner')) NOT NULL

FOREIGN KEY (space_id,space_kind) REFERENCES spaces (id,kind)
PRIMARY KEY (space_id,id)
FOREIGN KEY (space_id,source_id) REFERENCES members (space_id,id)
FOREIGN KEY (space_id,target_id) REFERENCES members (space_id,id)
CHECK (source_id<>target_id)
UNIQUE (space_id,source_id,target_id,kind)

CREATE INDEX ix_kinships_14 ON kinships (space_id,target_id);
```

## 02 · Jurnal dan asisten

![ERD 2](erd/02.svg)

### journals

Diary dan mood melekat ke profil penulis · RK-08 RK-09 RK-14

```sql
id uuid NOT NULL DEFAULT gen_random_uuid()
created_at timestamptz NOT NULL DEFAULT now()
deleted_at timestamptz
author_id uuid NOT NULL
kind text CHECK (kind IN ('diary','mood')) NOT NULL
local_day date NOT NULL
body_cipher bytea
mood smallint CHECK (mood BETWEEN 1 AND 5)
revision integer DEFAULT 1 CHECK (revision>0) NOT NULL
updated_at timestamptz DEFAULT now() NOT NULL

PRIMARY KEY (id)
FOREIGN KEY (author_id) REFERENCES profiles (id)
CHECK ((kind='mood' AND mood IS NOT NULL) OR (kind='diary' AND body_cipher IS NOT NULL))
UNIQUE (id,author_id)

CREATE INDEX ix_journals_15 ON journals (author_id);
CREATE UNIQUE INDEX ix_journals_16 ON journals (author_id,local_day) WHERE kind='mood' AND deleted_at IS NULL;
CREATE INDEX ix_journals_17 ON journals (author_id,local_day DESC) WHERE deleted_at IS NULL;
```

### journal_grants

Satu penerima per entri, termasuk snapshot seluruh keluarga · RK-08 RK-09

```sql
space_id uuid NOT NULL
space_kind text NOT NULL CHECK (space_kind IN ('core','extended'))
id uuid NOT NULL DEFAULT gen_random_uuid()
created_at timestamptz NOT NULL DEFAULT now()
journal_id uuid NOT NULL
sender_id uuid NOT NULL
reader_id uuid NOT NULL
audience text CHECK (audience IN ('selected','family')) NOT NULL
revoked_at timestamptz
author_profile uuid NOT NULL

FOREIGN KEY (space_id,space_kind) REFERENCES spaces (id,kind)
PRIMARY KEY (space_id,id)
FOREIGN KEY (journal_id) REFERENCES journals (id)
FOREIGN KEY (space_id,sender_id) REFERENCES members (space_id,id)
FOREIGN KEY (space_id,reader_id) REFERENCES members (space_id,id)
FOREIGN KEY (journal_id,author_profile) REFERENCES journals (id,author_id)
FOREIGN KEY (space_id,sender_id,author_profile) REFERENCES members (space_id,id,profile_id)
CHECK (sender_id<>reader_id)

CREATE INDEX ix_journal_grants_18 ON journal_grants (journal_id);
CREATE INDEX ix_journal_grants_19 ON journal_grants (space_id,sender_id);
CREATE INDEX ix_journal_grants_20 ON journal_grants (space_id,reader_id);
CREATE UNIQUE INDEX ix_journal_grants_21 ON journal_grants (space_id,journal_id,reader_id) WHERE revoked_at IS NULL;
```

### consents

Riwayat persetujuan pemrosesan pribadi · RK-14

```sql
id uuid NOT NULL DEFAULT gen_random_uuid()
created_at timestamptz NOT NULL DEFAULT now()
subject_id uuid NOT NULL
approver_id uuid NOT NULL
purpose text NOT NULL
policy_version text NOT NULL
revoked_at timestamptz

PRIMARY KEY (id)
FOREIGN KEY (subject_id) REFERENCES profiles (id)
FOREIGN KEY (approver_id) REFERENCES profiles (id)

CREATE INDEX ix_consents_22 ON consents (subject_id);
CREATE INDEX ix_consents_23 ON consents (approver_id);
```

### reflections

Hasil AI per versi jurnal, pemilik diturunkan dari entri · RK-14

```sql
id uuid NOT NULL DEFAULT gen_random_uuid()
created_at timestamptz NOT NULL DEFAULT now()
journal_id uuid NOT NULL
revision integer NOT NULL
result_cipher bytea
status text DEFAULT 'pending' CHECK (status IN ('pending','ready','failed','discarded')) NOT NULL

PRIMARY KEY (id)
FOREIGN KEY (journal_id) REFERENCES journals (id)
UNIQUE (journal_id,revision)

```

### articles

Panduan umum terbitan editor · RK-13

```sql
id uuid NOT NULL DEFAULT gen_random_uuid()
created_at timestamptz NOT NULL DEFAULT now()
deleted_at timestamptz
topic text NOT NULL
title text NOT NULL
body text NOT NULL
published_at timestamptz

PRIMARY KEY (id)

```

### notifications

Kotak masuk per anggota, muat ulang izin sumber · RK-12

```sql
space_id uuid NOT NULL
id uuid NOT NULL DEFAULT gen_random_uuid()
created_at timestamptz NOT NULL DEFAULT now()
deleted_at timestamptz
recipient_id uuid NOT NULL
kind text NOT NULL
source_id uuid
due_at timestamptz NOT NULL
read_at timestamptz
dedup_key text NOT NULL

FOREIGN KEY (space_id) REFERENCES spaces (id)
PRIMARY KEY (space_id,id)
FOREIGN KEY (space_id,recipient_id) REFERENCES members (space_id,id)
UNIQUE (space_id,recipient_id,dedup_key)

CREATE INDEX ix_notifications_24 ON notifications (space_id,recipient_id,due_at) WHERE read_at IS NULL AND deleted_at IS NULL;
```

### preferences

Pengaturan notifikasi per pengguna · RK-12

```sql
id uuid NOT NULL DEFAULT gen_random_uuid()
created_at timestamptz NOT NULL DEFAULT now()
profile_id uuid NOT NULL
category text NOT NULL
enabled boolean DEFAULT true NOT NULL

PRIMARY KEY (id)
FOREIGN KEY (profile_id) REFERENCES profiles (id)
UNIQUE (profile_id,category)

```

## 03 · Agenda dan kegiatan

![ERD 3](erd/03.svg)

### events

Agenda, tanggal spesial dan acara perjalanan · RK-07 RK-10 RK-11 RK-21 RK-32 RK-33

```sql
space_id uuid NOT NULL
id uuid NOT NULL DEFAULT gen_random_uuid()
created_at timestamptz NOT NULL DEFAULT now()
deleted_at timestamptz
creator_id uuid NOT NULL
kind text CHECK (kind IN ('event','special','trip')) NOT NULL
title text NOT NULL
starts_at timestamptz NOT NULL
ends_at timestamptz
zone text NOT NULL
rrule text
remind_minutes integer CHECK (remind_minutes>=0)

FOREIGN KEY (space_id) REFERENCES spaces (id)
PRIMARY KEY (space_id,id)
FOREIGN KEY (space_id,creator_id) REFERENCES members (space_id,id)
CHECK (ends_at IS NULL OR ends_at>=starts_at)

CREATE INDEX ix_events_25 ON events (space_id,creator_id);
CREATE INDEX ix_events_26 ON events (space_id,starts_at) WHERE deleted_at IS NULL;
```

### attendees

Peserta dan konfirmasi kehadiran · RK-10 RK-21 RK-33

```sql
space_id uuid NOT NULL
id uuid NOT NULL DEFAULT gen_random_uuid()
created_at timestamptz NOT NULL DEFAULT now()
event_id uuid NOT NULL
member_id uuid NOT NULL
status text DEFAULT 'invited' CHECK (status IN ('invited','yes','no','maybe')) NOT NULL

FOREIGN KEY (space_id) REFERENCES spaces (id)
PRIMARY KEY (space_id,id)
FOREIGN KEY (space_id,event_id) REFERENCES events (space_id,id)
FOREIGN KEY (space_id,member_id) REFERENCES members (space_id,id)
UNIQUE (space_id,event_id,member_id)

CREATE INDEX ix_attendees_27 ON attendees (space_id,member_id);
```

### trips

Satu liburan per agenda, tanpa tautan saldo kas · RK-21

```sql
space_id uuid NOT NULL
space_kind text NOT NULL CHECK (space_kind IN ('core','extended'))
id uuid NOT NULL DEFAULT gen_random_uuid()
created_at timestamptz NOT NULL DEFAULT now()
event_id uuid NOT NULL
destination text NOT NULL
estimate_idr bigint DEFAULT 0 CHECK (estimate_idr>=0) NOT NULL

FOREIGN KEY (space_id,space_kind) REFERENCES spaces (id,kind)
PRIMARY KEY (space_id,id)
FOREIGN KEY (space_id,event_id) REFERENCES events (space_id,id)
UNIQUE (space_id,event_id)

```

### trip_items

Rencana harian, biaya dan checklist · RK-21

```sql
space_id uuid NOT NULL
space_kind text NOT NULL CHECK (space_kind IN ('core','extended'))
id uuid NOT NULL DEFAULT gen_random_uuid()
created_at timestamptz NOT NULL DEFAULT now()
deleted_at timestamptz
trip_id uuid NOT NULL
label text NOT NULL
planned_at timestamptz
done boolean DEFAULT false NOT NULL
cost_idr bigint CHECK (cost_idr>=0)

FOREIGN KEY (space_id,space_kind) REFERENCES spaces (id,kind)
PRIMARY KEY (space_id,id)
FOREIGN KEY (space_id,trip_id) REFERENCES trips (space_id,id)

CREATE INDEX ix_trip_items_28 ON trip_items (space_id,trip_id);
```

### tasks

Definisi tugas berulang · RK-23

```sql
space_id uuid NOT NULL
space_kind text NOT NULL CHECK (space_kind IN ('core','extended'))
id uuid NOT NULL DEFAULT gen_random_uuid()
created_at timestamptz NOT NULL DEFAULT now()
deleted_at timestamptz
creator_id uuid NOT NULL
assignee_id uuid NOT NULL
title text NOT NULL
rrule text

FOREIGN KEY (space_id,space_kind) REFERENCES spaces (id,kind)
PRIMARY KEY (space_id,id)
FOREIGN KEY (space_id,creator_id) REFERENCES members (space_id,id)
FOREIGN KEY (space_id,assignee_id) REFERENCES members (space_id,id)

CREATE INDEX ix_tasks_29 ON tasks (space_id,creator_id);
CREATE INDEX ix_tasks_30 ON tasks (space_id,assignee_id);
```

### task_runs

Status terpisah untuk tiap jatuh tempo · RK-23

```sql
space_id uuid NOT NULL
space_kind text NOT NULL CHECK (space_kind IN ('core','extended'))
id uuid NOT NULL DEFAULT gen_random_uuid()
created_at timestamptz NOT NULL DEFAULT now()
task_id uuid NOT NULL
due_at timestamptz NOT NULL
completed_at timestamptz

FOREIGN KEY (space_id,space_kind) REFERENCES spaces (id,kind)
PRIMARY KEY (space_id,id)
FOREIGN KEY (space_id,task_id) REFERENCES tasks (space_id,id)
UNIQUE (space_id,task_id,due_at)

```

### shopping

Barang dan penanda pembelian · RK-24 RK-29

```sql
space_id uuid NOT NULL
space_kind text NOT NULL CHECK (space_kind IN ('core','extended'))
id uuid NOT NULL DEFAULT gen_random_uuid()
created_at timestamptz NOT NULL DEFAULT now()
deleted_at timestamptz
creator_id uuid NOT NULL
buyer_id uuid
label text NOT NULL
quantity text NOT NULL
bought_at timestamptz

FOREIGN KEY (space_id,space_kind) REFERENCES spaces (id,kind)
PRIMARY KEY (space_id,id)
FOREIGN KEY (space_id,creator_id) REFERENCES members (space_id,id)
FOREIGN KEY (space_id,buyer_id) REFERENCES members (space_id,id)

CREATE INDEX ix_shopping_31 ON shopping (space_id,creator_id);
CREATE INDEX ix_shopping_32 ON shopping (space_id,buyer_id);
```

### polls

Pemungutan suara dan waktu tutup · RK-25

```sql
space_id uuid NOT NULL
space_kind text NOT NULL CHECK (space_kind IN ('core','extended'))
id uuid NOT NULL DEFAULT gen_random_uuid()
created_at timestamptz NOT NULL DEFAULT now()
creator_id uuid NOT NULL
question text NOT NULL
closes_at timestamptz NOT NULL
cancelled_at timestamptz

FOREIGN KEY (space_id,space_kind) REFERENCES spaces (id,kind)
PRIMARY KEY (space_id,id)
FOREIGN KEY (space_id,creator_id) REFERENCES members (space_id,id)
CHECK (closes_at>created_at)

CREATE INDEX ix_polls_33 ON polls (space_id,creator_id);
```

### options

Opsi per pertanyaan · RK-25

```sql
space_id uuid NOT NULL
space_kind text NOT NULL CHECK (space_kind IN ('core','extended'))
id uuid NOT NULL DEFAULT gen_random_uuid()
created_at timestamptz NOT NULL DEFAULT now()
poll_id uuid NOT NULL
label text NOT NULL

FOREIGN KEY (space_id,space_kind) REFERENCES spaces (id,kind)
PRIMARY KEY (space_id,id)
FOREIGN KEY (space_id,poll_id) REFERENCES polls (space_id,id)
UNIQUE (space_id,poll_id,id)
UNIQUE (space_id,poll_id,label)

```

### ballots

Baris undangan pemilih, pilihan kosong sebelum memilih · RK-25

```sql
space_id uuid NOT NULL
space_kind text NOT NULL CHECK (space_kind IN ('core','extended'))
id uuid NOT NULL DEFAULT gen_random_uuid()
created_at timestamptz NOT NULL DEFAULT now()
poll_id uuid NOT NULL
voter_id uuid NOT NULL
option_id uuid
voted_at timestamptz

FOREIGN KEY (space_id,space_kind) REFERENCES spaces (id,kind)
PRIMARY KEY (space_id,id)
FOREIGN KEY (space_id,poll_id) REFERENCES polls (space_id,id)
FOREIGN KEY (space_id,voter_id) REFERENCES members (space_id,id)
UNIQUE (space_id,poll_id,voter_id)
FOREIGN KEY (space_id,poll_id,option_id) REFERENCES options (space_id,poll_id,id)

CREATE INDEX ix_ballots_34 ON ballots (space_id,voter_id);
CREATE INDEX ix_ballots_35 ON ballots (space_id,poll_id,option_id);
```

## 04 · Media dan akses

![ERD 4](erd/04.svg)

### drive_links

Referensi kredensial di penyimpan rahasia · RK-15

```sql
id uuid NOT NULL DEFAULT gen_random_uuid()
created_at timestamptz NOT NULL DEFAULT now()
owner_id uuid NOT NULL
vault_ref text NOT NULL
revoked_at timestamptz

PRIMARY KEY (id)
FOREIGN KEY (owner_id) REFERENCES profiles (id)

CREATE INDEX ix_drive_links_36 ON drive_links (owner_id);
```

### storage

Folder Drive yang disetujui pemilik · RK-15

```sql
space_id uuid NOT NULL
id uuid NOT NULL DEFAULT gen_random_uuid()
created_at timestamptz NOT NULL DEFAULT now()
connection_id uuid NOT NULL
manager_id uuid NOT NULL
folder_ref text NOT NULL
disconnected_at timestamptz

FOREIGN KEY (space_id) REFERENCES spaces (id)
PRIMARY KEY (space_id,id)
FOREIGN KEY (connection_id) REFERENCES drive_links (id)
FOREIGN KEY (space_id,manager_id) REFERENCES members (space_id,id)

CREATE INDEX ix_storage_37 ON storage (connection_id);
CREATE INDEX ix_storage_38 ON storage (space_id,manager_id);
```

### assets

Metadata berkas, tanpa tautan publik · RK-15 RK-19 RK-28 RK-31

```sql
space_id uuid NOT NULL
id uuid NOT NULL DEFAULT gen_random_uuid()
created_at timestamptz NOT NULL DEFAULT now()
deleted_at timestamptz
storage_id uuid NOT NULL
uploader_id uuid NOT NULL
provider_key text NOT NULL
mime_type text NOT NULL
bytes bigint CHECK (bytes>=0) NOT NULL
status text DEFAULT 'pending' CHECK (status IN ('pending','ready','failed','missing','revoking')) NOT NULL

FOREIGN KEY (space_id) REFERENCES spaces (id)
PRIMARY KEY (space_id,id)
FOREIGN KEY (space_id,storage_id) REFERENCES storage (space_id,id)
FOREIGN KEY (space_id,uploader_id) REFERENCES members (space_id,id)
UNIQUE (space_id,storage_id,provider_key)

CREATE INDEX ix_assets_39 ON assets (space_id,uploader_id);
```

### journal_media

Lampiran jurnal hanya di ruang pribadi penulis · RK-09 RK-31

```sql
space_id uuid NOT NULL
space_kind text NOT NULL DEFAULT 'personal' CHECK (space_kind='personal')
id uuid NOT NULL DEFAULT gen_random_uuid()
created_at timestamptz NOT NULL DEFAULT now()
journal_id uuid NOT NULL
asset_id uuid NOT NULL
author_profile uuid NOT NULL

FOREIGN KEY (space_id,space_kind) REFERENCES spaces (id,kind)
PRIMARY KEY (space_id,id)
FOREIGN KEY (journal_id) REFERENCES journals (id)
FOREIGN KEY (space_id,asset_id) REFERENCES assets (space_id,id)
FOREIGN KEY (journal_id,author_profile) REFERENCES journals (id,author_id)
UNIQUE (space_id,asset_id)

CREATE INDEX ix_journal_media_40 ON journal_media (journal_id);
```

### resources

Induk untuk konten dengan daftar pembaca · RK-20 RK-22 RK-27 RK-28 RK-29 RK-30

```sql
space_id uuid NOT NULL
id uuid NOT NULL DEFAULT gen_random_uuid()
created_at timestamptz NOT NULL DEFAULT now()
deleted_at timestamptz
creator_id uuid NOT NULL
kind text CHECK (kind IN ('album','capsule','recipe','medical','document','emergency')) NOT NULL
title_cipher bytea NOT NULL
unlock_at timestamptz

FOREIGN KEY (space_id) REFERENCES spaces (id)
PRIMARY KEY (space_id,id)
FOREIGN KEY (space_id,creator_id) REFERENCES members (space_id,id)
CHECK ((kind='capsule')=(unlock_at IS NOT NULL))

CREATE INDEX ix_resources_41 ON resources (space_id,creator_id);
```

### recipients

Izin baca untuk satu anggota · RK-20 RK-22 RK-27 RK-30

```sql
space_id uuid NOT NULL
id uuid NOT NULL DEFAULT gen_random_uuid()
created_at timestamptz NOT NULL DEFAULT now()
resource_id uuid NOT NULL
member_id uuid NOT NULL
revoked_at timestamptz

FOREIGN KEY (space_id) REFERENCES spaces (id)
PRIMARY KEY (space_id,id)
FOREIGN KEY (space_id,resource_id) REFERENCES resources (space_id,id)
FOREIGN KEY (space_id,member_id) REFERENCES members (space_id,id)
UNIQUE (space_id,resource_id,member_id)

CREATE INDEX ix_recipients_42 ON recipients (space_id,member_id);
```

### resource_files

Berkas album, audio, dokumen atau kapsul · RK-20 RK-28 RK-31

```sql
space_id uuid NOT NULL
id uuid NOT NULL DEFAULT gen_random_uuid()
created_at timestamptz NOT NULL DEFAULT now()
deleted_at timestamptz
resource_id uuid NOT NULL
asset_id uuid NOT NULL
caption_cipher bytea

FOREIGN KEY (space_id) REFERENCES spaces (id)
PRIMARY KEY (space_id,id)
FOREIGN KEY (space_id,resource_id) REFERENCES resources (space_id,id)
FOREIGN KEY (space_id,asset_id) REFERENCES assets (space_id,id)
UNIQUE (space_id,asset_id)

CREATE INDEX ix_resource_files_43 ON resource_files (space_id,resource_id);
```

### albums

Album dapat terhubung ke agenda · RK-20 RK-32

```sql
space_id uuid NOT NULL
id uuid NOT NULL DEFAULT gen_random_uuid()
created_at timestamptz NOT NULL DEFAULT now()
resource_id uuid NOT NULL
event_id uuid

FOREIGN KEY (space_id) REFERENCES spaces (id)
PRIMARY KEY (space_id,id)
FOREIGN KEY (space_id,resource_id) REFERENCES resources (space_id,id)
FOREIGN KEY (space_id,event_id) REFERENCES events (space_id,id)
UNIQUE (space_id,resource_id)

CREATE INDEX ix_albums_44 ON albums (space_id,event_id);
```

### capsules

Pesan yang terkunci hingga waktu buka · RK-30

```sql
space_id uuid NOT NULL
id uuid NOT NULL DEFAULT gen_random_uuid()
created_at timestamptz NOT NULL DEFAULT now()
resource_id uuid NOT NULL
message_cipher bytea NOT NULL

FOREIGN KEY (space_id) REFERENCES spaces (id)
PRIMARY KEY (space_id,id)
FOREIGN KEY (space_id,resource_id) REFERENCES resources (space_id,id)
UNIQUE (space_id,resource_id)

```

### recipes

Resep, takaran dan langkah · RK-29

```sql
space_id uuid NOT NULL
id uuid NOT NULL DEFAULT gen_random_uuid()
created_at timestamptz NOT NULL DEFAULT now()
resource_id uuid NOT NULL
servings integer CHECK (servings>0) NOT NULL
ingredients jsonb NOT NULL
steps jsonb NOT NULL

FOREIGN KEY (space_id) REFERENCES spaces (id)
PRIMARY KEY (space_id,id)
FOREIGN KEY (space_id,resource_id) REFERENCES resources (space_id,id)
UNIQUE (space_id,resource_id)

```

### sensitive_records

Detail kesehatan, dokumen atau kartu darurat · RK-22 RK-27 RK-28

```sql
space_id uuid NOT NULL
id uuid NOT NULL DEFAULT gen_random_uuid()
created_at timestamptz NOT NULL DEFAULT now()
resource_id uuid NOT NULL
subject_id uuid NOT NULL
payload_cipher bytea NOT NULL
expires_on date
reminder_at timestamptz

FOREIGN KEY (space_id) REFERENCES spaces (id)
PRIMARY KEY (space_id,id)
FOREIGN KEY (space_id,resource_id) REFERENCES resources (space_id,id)
FOREIGN KEY (space_id,subject_id) REFERENCES members (space_id,id)
UNIQUE (space_id,resource_id)

CREATE INDEX ix_sensitive_records_45 ON sensitive_records (space_id,subject_id);
```

### recaps

Rekap yang disusun ulang untuk penerima · RK-32

```sql
space_id uuid NOT NULL
space_kind text NOT NULL CHECK (space_kind IN ('core','extended'))
id uuid NOT NULL DEFAULT gen_random_uuid()
created_at timestamptz NOT NULL DEFAULT now()
recipient_id uuid NOT NULL
period_start date NOT NULL
period_end date NOT NULL
generated_at timestamptz

FOREIGN KEY (space_id,space_kind) REFERENCES spaces (id,kind)
PRIMARY KEY (space_id,id)
FOREIGN KEY (space_id,recipient_id) REFERENCES members (space_id,id)
CHECK (period_end>period_start)
UNIQUE (space_id,recipient_id,period_start,period_end)

```

### suggestions

Kartu keluarga bersumber dari agenda, bukan jurnal · RK-33

```sql
space_id uuid NOT NULL
id uuid NOT NULL DEFAULT gen_random_uuid()
created_at timestamptz NOT NULL DEFAULT now()
event_id uuid NOT NULL
recipient_id uuid NOT NULL
template_key text NOT NULL
dismissed_at timestamptz

FOREIGN KEY (space_id) REFERENCES spaces (id)
PRIMARY KEY (space_id,id)
FOREIGN KEY (space_id,event_id) REFERENCES events (space_id,id)
FOREIGN KEY (space_id,recipient_id) REFERENCES members (space_id,id)
FOREIGN KEY (space_id,event_id,recipient_id) REFERENCES attendees (space_id,event_id,member_id)

CREATE INDEX ix_suggestions_46 ON suggestions (space_id,event_id);
CREATE INDEX ix_suggestions_47 ON suggestions (space_id,recipient_id);
```

## 05 · Keuangan dan audit

![ERD 5](erd/05.svg)

### wallets

Kas, jajan, tabungan dan akun lawan eksternal · RK-16 RK-17 RK-18

```sql
space_id uuid NOT NULL
space_kind text NOT NULL DEFAULT 'core' CHECK (space_kind='core')
id uuid NOT NULL DEFAULT gen_random_uuid()
created_at timestamptz NOT NULL DEFAULT now()
child_id uuid
kind text CHECK (kind IN ('cash','allowance','saving','external')) NOT NULL
label text NOT NULL

FOREIGN KEY (space_id,space_kind) REFERENCES spaces (id,kind)
PRIMARY KEY (space_id,id)
FOREIGN KEY (space_id,child_id) REFERENCES members (space_id,id)
CHECK ((kind='allowance')=(child_id IS NOT NULL))

CREATE INDEX ix_wallets_48 ON wallets (space_id,child_id);
CREATE UNIQUE INDEX ix_wallets_49 ON wallets (space_id,child_id) WHERE kind='allowance';
```

### categories

Kategori laporan dan anggaran · RK-16

```sql
space_id uuid NOT NULL
space_kind text NOT NULL DEFAULT 'core' CHECK (space_kind='core')
id uuid NOT NULL DEFAULT gen_random_uuid()
created_at timestamptz NOT NULL DEFAULT now()
label text NOT NULL

FOREIGN KEY (space_id,space_kind) REFERENCES spaces (id,kind)
PRIMARY KEY (space_id,id)
UNIQUE (space_id,label)

```

### budgets

Batas per bulan dan kategori · RK-16

```sql
space_id uuid NOT NULL
space_kind text NOT NULL DEFAULT 'core' CHECK (space_kind='core')
id uuid NOT NULL DEFAULT gen_random_uuid()
created_at timestamptz NOT NULL DEFAULT now()
category_id uuid NOT NULL
month_start date NOT NULL
limit_idr bigint CHECK (limit_idr>=0) NOT NULL

FOREIGN KEY (space_id,space_kind) REFERENCES spaces (id,kind)
PRIMARY KEY (space_id,id)
FOREIGN KEY (space_id,category_id) REFERENCES categories (space_id,id)
UNIQUE (space_id,month_start,category_id)

CREATE INDEX ix_budgets_50 ON budgets (space_id,category_id);
```

### bills

Tagihan berulang · RK-16

```sql
space_id uuid NOT NULL
space_kind text NOT NULL DEFAULT 'core' CHECK (space_kind='core')
id uuid NOT NULL DEFAULT gen_random_uuid()
created_at timestamptz NOT NULL DEFAULT now()
deleted_at timestamptz
creator_id uuid NOT NULL
category_id uuid NOT NULL
title text NOT NULL
amount_idr bigint CHECK (amount_idr>0) NOT NULL
due_at timestamptz NOT NULL
rrule text

FOREIGN KEY (space_id,space_kind) REFERENCES spaces (id,kind)
PRIMARY KEY (space_id,id)
FOREIGN KEY (space_id,creator_id) REFERENCES members (space_id,id)
FOREIGN KEY (space_id,category_id) REFERENCES categories (space_id,id)

CREATE INDEX ix_bills_51 ON bills (space_id,creator_id);
CREATE INDEX ix_bills_52 ON bills (space_id,category_id);
```

### goals

Target tabungan, progres dari mutasi · RK-18

```sql
space_id uuid NOT NULL
space_kind text NOT NULL DEFAULT 'core' CHECK (space_kind='core')
id uuid NOT NULL DEFAULT gen_random_uuid()
created_at timestamptz NOT NULL DEFAULT now()
wallet_id uuid NOT NULL
creator_id uuid NOT NULL
target_idr bigint CHECK (target_idr>0) NOT NULL
deadline date
archived_at timestamptz

FOREIGN KEY (space_id,space_kind) REFERENCES spaces (id,kind)
PRIMARY KEY (space_id,id)
FOREIGN KEY (space_id,wallet_id) REFERENCES wallets (space_id,id)
FOREIGN KEY (space_id,creator_id) REFERENCES members (space_id,id)
UNIQUE (space_id,wallet_id)

CREATE INDEX ix_goals_53 ON goals (space_id,creator_id);
```

### receipts

Hasil scan sementara milik pengunggah · RK-19

```sql
space_id uuid NOT NULL
space_kind text NOT NULL DEFAULT 'core' CHECK (space_kind='core')
id uuid NOT NULL DEFAULT gen_random_uuid()
created_at timestamptz NOT NULL DEFAULT now()
asset_id uuid NOT NULL
creator_id uuid NOT NULL
preview_cipher bytea
status text DEFAULT 'draft' CHECK (status IN ('draft','confirmed','cancelled','failed')) NOT NULL

FOREIGN KEY (space_id,space_kind) REFERENCES spaces (id,kind)
PRIMARY KEY (space_id,id)
FOREIGN KEY (space_id,asset_id) REFERENCES assets (space_id,id)
FOREIGN KEY (space_id,creator_id) REFERENCES members (space_id,id)
UNIQUE (space_id,asset_id)

CREATE INDEX ix_receipts_54 ON receipts (space_id,creator_id);
```

### transfers

Mutasi dua sisi, append-only dalam rupiah · RK-16 RK-17 RK-18 RK-19

```sql
space_id uuid NOT NULL
space_kind text NOT NULL DEFAULT 'core' CHECK (space_kind='core')
id uuid NOT NULL DEFAULT gen_random_uuid()
created_at timestamptz NOT NULL DEFAULT now()
from_id uuid NOT NULL
to_id uuid NOT NULL
actor_id uuid NOT NULL
category_id uuid
receipt_id uuid
bill_id uuid
amount_idr bigint CHECK (amount_idr>0) NOT NULL
posted_at timestamptz DEFAULT now() NOT NULL
request_key uuid NOT NULL
reverses_id uuid
note_cipher bytea

FOREIGN KEY (space_id,space_kind) REFERENCES spaces (id,kind)
PRIMARY KEY (space_id,id)
FOREIGN KEY (space_id,from_id) REFERENCES wallets (space_id,id)
FOREIGN KEY (space_id,to_id) REFERENCES wallets (space_id,id)
FOREIGN KEY (space_id,actor_id) REFERENCES members (space_id,id)
FOREIGN KEY (space_id,category_id) REFERENCES categories (space_id,id)
FOREIGN KEY (space_id,receipt_id) REFERENCES receipts (space_id,id)
FOREIGN KEY (space_id,bill_id) REFERENCES bills (space_id,id)
CHECK (from_id<>to_id)
UNIQUE (space_id,request_key)
UNIQUE (space_id,receipt_id)
UNIQUE (space_id,reverses_id)
FOREIGN KEY (space_id,reverses_id) REFERENCES transfers (space_id,id)

CREATE INDEX ix_transfers_55 ON transfers (space_id,from_id);
CREATE INDEX ix_transfers_56 ON transfers (space_id,to_id);
CREATE INDEX ix_transfers_57 ON transfers (space_id,actor_id);
CREATE INDEX ix_transfers_58 ON transfers (space_id,category_id);
CREATE INDEX ix_transfers_59 ON transfers (space_id,bill_id);
CREATE INDEX ix_transfers_60 ON transfers (space_id,posted_at DESC);
```

### audit_log

Jejak perubahan tanpa teks privat · RK-06 RK-16

```sql
space_id uuid NOT NULL
id uuid NOT NULL DEFAULT gen_random_uuid()
created_at timestamptz NOT NULL DEFAULT now()
actor_id uuid
action text NOT NULL
object_type text NOT NULL
object_id uuid NOT NULL
outcome text NOT NULL

FOREIGN KEY (space_id) REFERENCES spaces (id)
PRIMARY KEY (space_id,id)
FOREIGN KEY (space_id,actor_id) REFERENCES members (space_id,id)

CREATE INDEX ix_audit_log_61 ON audit_log (space_id,actor_id);
CREATE INDEX ix_audit_log_62 ON audit_log (space_id,created_at DESC);
```
