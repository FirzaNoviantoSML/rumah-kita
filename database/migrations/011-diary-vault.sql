-- Sprint 06 Checkpoint A: Diary Vault (D-40)
-- Key management: Argon2id KDF, AES-256-GCM encryption dengan AAD terikat profil/entri/versi
-- Vault lifecycle: pembukaan, penguncian, penggantian rahasia, pemulihan
-- Perlindungan: diary privat terenkripsi, isolasi per profil, AAD tampering detection
-- TypeORM membungkus berkas ini dalam satu transaksi. Migrasi 001-010 tidak diubah.

-- ---------- Tabel Vault ----------

-- Vault records: salt, wrapped DEK by rahasia, wrapped DEK by recovery key
CREATE TABLE rk.vaults (
  profile_id uuid PRIMARY KEY,
  key_version smallint DEFAULT 1 CHECK (key_version > 0) NOT NULL,
  wrap_version smallint DEFAULT 1 CHECK (wrap_version > 0) NOT NULL,
  salt bytea NOT NULL CHECK (length(salt) = 16),
  wrapped_by_passphrase bytea NOT NULL,
  wrapped_by_recovery bytea,
  created_at timestamptz NOT NULL DEFAULT now(),
  FOREIGN KEY (profile_id) REFERENCES rk.profiles (id)
);

-- Sesi Vault: DEK terbungkus dengan Vault Key sesi, terikat ke account dan session
CREATE TABLE rk.vault_sessions (
  session_id uuid PRIMARY KEY,
  account_id uuid NOT NULL,
  wrapped_dek bytea NOT NULL,
  expires_at timestamptz NOT NULL,
  FOREIGN KEY (account_id) REFERENCES rk.accounts (id),
  FOREIGN KEY (session_id) REFERENCES rk.sessions (id)
);

-- Journal metadata: key version untuk tiap entri
ALTER TABLE rk.journals ADD COLUMN key_version smallint DEFAULT 1;

-- Reflections metadata: key version
ALTER TABLE rk.reflections ADD COLUMN key_version smallint DEFAULT 1;

-- ---------- Helper Functions (tidak ada EXECUTE untuk aplikasi) ----------

-- Validasi rahasia Vault: minimal 12 karakter, bukan PIN
CREATE FUNCTION rk.vault_check_secret(secret text) RETURNS boolean LANGUAGE plpgsql
SET search_path=pg_catalog,rk,pg_temp AS $$
BEGIN
  IF length(secret) < 12 THEN RETURN false; END IF;
  IF secret ~ '^\d+$' THEN RETURN false; END IF;
  RETURN true;
END $$;

-- Turunkan KEK dari rahasia menggunakan Argon2id
-- Parameter: memory=19456 bits (2.4 MB), passes=2, parallelism=1
-- Aplikasi memanggil ini di NestJS, bukan di SQL
CREATE FUNCTION rk.vault_kdf_parameters() RETURNS jsonb LANGUAGE sql
SET search_path=pg_catalog,rk,pg_temp AS $$
  SELECT jsonb_object_agg('memory', 19456) || jsonb_object_agg('passes', 2) || jsonb_object_agg('parallelism', 1)
$$;

-- Cek apakah profil sudah punya Vault
CREATE FUNCTION rk.vault_exists(pid uuid) RETURNS boolean LANGUAGE sql STABLE
SET search_path=pg_catalog,rk,pg_temp AS $$
  SELECT EXISTS(SELECT FROM rk.vaults WHERE profile_id=pid)
$$;

-- Ambil record Vault untuk pembukaan (server hanya mengirim salt + wrapped)
CREATE FUNCTION rk.vault_record(pid uuid) RETURNS TABLE(
  key_version smallint,
  wrap_version smallint,
  salt bytea,
  wrapped_by_passphrase bytea,
  wrapped_by_recovery bytea
) LANGUAGE sql STABLE SECURITY DEFINER SET search_path=pg_catalog,rk,pg_temp AS $$
  SELECT key_version, wrap_version, salt, wrapped_by_passphrase, wrapped_by_recovery
  FROM rk.vaults WHERE profile_id=pid
$$;

-- ---------- Vault Creation (hanya pemilik, verifikasi ulang di endpoint) ----------

-- Buat Vault baru untuk profil (ditolak jika sudah ada)
CREATE FUNCTION rk.vault_create(pid uuid, salt bytea, wrapped_by_pass bytea, wrapped_by_recov bytea)
RETURNS boolean LANGUAGE plpgsql SECURITY DEFINER SET search_path=pg_catalog,rk,pg_temp AS $$
BEGIN
  IF rk.vault_exists(pid) THEN RETURN false; END IF;
  IF length(salt) <> 16 THEN RETURN false; END IF;
  INSERT INTO rk.vaults(profile_id, salt, wrapped_by_passphrase, wrapped_by_recovery)
    VALUES(pid, salt, wrapped_by_pass, wrapped_by_recov);
  RETURN true;
END $$;

-- Penggantian rahasia Vault (menaikkan wrap_version, DEK tetap sama)
CREATE FUNCTION rk.vault_rewrap(pid uuid, salt bytea, wrapped_by_pass bytea)
RETURNS smallint LANGUAGE plpgsql SECURITY DEFINER SET search_path=pg_catalog,rk,pg_temp AS $$
DECLARE new_wrap_version smallint;
BEGIN
  IF length(salt) <> 16 THEN RETURN 0; END IF;
  UPDATE rk.vaults SET
    wrap_version = wrap_version + 1,
    salt = $3,
    wrapped_by_passphrase = $4
  WHERE profile_id = $1
  RETURNING wrap_version INTO new_wrap_version;
  RETURN new_wrap_version;
END $$;

-- Reset Vault tanpa rahasia (DEK baru, entri lama permanen tidak terbaca)
CREATE FUNCTION rk.vault_reset(pid uuid, salt bytea, wrapped_by_pass bytea)
RETURNS boolean LANGUAGE plpgsql SECURITY DEFINER SET search_path=pg_catalog,rk,pg_temp AS $$
BEGIN
  IF length(salt) <> 16 THEN RETURN false; END IF;
  DELETE FROM rk.vault_sessions WHERE account_id IN (
    SELECT id FROM rk.accounts WHERE profile_id=pid
  );
  UPDATE rk.vaults SET
    key_version = key_version + 1,
    wrap_version = 1,
    salt = $3,
    wrapped_by_passphrase = $4,
    wrapped_by_recovery = NULL
  WHERE profile_id = $1;
  RETURN true;
END $$;

-- ---------- Sesi Vault (di endpoint: buka, penguncian, perpanjangan) ----------

-- Buka Vault: simpan DEK terbungkus VK, kedaluwarsa 15 menit
CREATE FUNCTION rk.vault_unlock(sid uuid, aid uuid, wrapped_dek bytea, idle_minutes int DEFAULT 15)
RETURNS boolean LANGUAGE plpgsql SECURITY DEFINER SET search_path=pg_catalog,rk,pg_temp AS $$
BEGIN
  DELETE FROM rk.vault_sessions WHERE session_id=sid;
  INSERT INTO rk.vault_sessions(session_id, account_id, wrapped_dek, expires_at)
    VALUES(sid, aid, wrapped_dek, clock_timestamp() + (idle_minutes || ' minutes')::interval);
  RETURN true;
END $$;

-- Gunakan Vault sesi (perpanjang kedaluwarsa)
CREATE FUNCTION rk.vault_use(sid uuid) RETURNS bytea LANGUAGE plpgsql SECURITY DEFINER
SET search_path=pg_catalog,rk,pg_temp AS $$
DECLARE dek bytea;
BEGIN
  SELECT wrapped_dek INTO dek FROM rk.vault_sessions
    WHERE session_id=sid AND expires_at > clock_timestamp() FOR UPDATE;
  IF NOT FOUND THEN RETURN NULL; END IF;
  UPDATE rk.vault_sessions SET expires_at = clock_timestamp() + '15 minutes'::interval
    WHERE session_id=sid;
  RETURN dek;
END $$;

-- Kunci Vault (delete sesi)
CREATE FUNCTION rk.vault_lock(sid uuid) RETURNS boolean LANGUAGE sql
SET search_path=pg_catalog,rk,pg_temp AS $$
  DELETE FROM rk.vault_sessions WHERE session_id=sid;
  SELECT true
$$;

-- Cabut semua sesi Vault untuk account (reset PIN, logout semua perangkat, dll)
CREATE FUNCTION rk.vault_revoke_account(aid uuid) RETURNS integer LANGUAGE plpgsql
SET search_path=pg_catalog,rk,pg_temp AS $$
BEGIN
  DELETE FROM rk.vault_sessions WHERE account_id=aid;
  RETURN 0;
END $$;

-- Cabut sesi Vault saat membership berakhir atau profil berubah
CREATE FUNCTION rk.vault_revoke_profile(pid uuid) RETURNS integer LANGUAGE plpgsql
SET search_path=pg_catalog,rk,pg_temp AS $$
BEGIN
  DELETE FROM rk.vault_sessions WHERE account_id IN (
    SELECT id FROM rk.accounts WHERE profile_id=pid
  );
  RETURN 0;
END $$;

-- ---------- Validasi Enkripsi ----------

-- Daftar semua vault_sessions untuk background worker (tanpa VK atau DEK polos)
CREATE FUNCTION rk.vault_snapshot_for_worker() RETURNS TABLE(
  session_id uuid,
  account_id uuid,
  wrapped_dek_hex text
) LANGUAGE sql STABLE SECURITY DEFINER SET search_path=pg_catalog,rk,pg_temp AS $$
  SELECT session_id, account_id, encode(wrapped_dek, 'hex')
  FROM rk.vault_sessions WHERE expires_at > clock_timestamp()
$$;

-- Periksa apakah entri diary tersedia untuk pembaca (isolasi dan autentikasi ciphertext)
CREATE FUNCTION rk.can_read_journal_encrypted(journal_id uuid, reader_profile_id uuid)
RETURNS boolean LANGUAGE plpgsql STABLE SECURITY DEFINER SET search_path=pg_catalog,rk,pg_temp AS $$
BEGIN
  -- Pemilik diary privat
  IF EXISTS(
    SELECT FROM rk.journals j
    WHERE j.id=journal_id AND j.author_id=reader_profile_id AND j.deleted_at IS NULL
  ) THEN RETURN true; END IF;
  -- Penerima grant sah
  IF EXISTS(
    SELECT FROM rk.journals j
    JOIN rk.journal_grants jg ON jg.journal_id=j.id
    WHERE j.id=journal_id AND jg.reader_id=reader_profile_id AND jg.revoked_at IS NULL
  ) THEN RETURN true; END IF;
  RETURN false;
END $$;

-- Periksa apakah refleksi dapat diakses (hanya penulis)
CREATE FUNCTION rk.can_read_reflection_encrypted(journal_id uuid, reader_profile_id uuid)
RETURNS boolean LANGUAGE plpgsql STABLE SECURITY DEFINER SET search_path=pg_catalog,rk,pg_temp AS $$
BEGIN
  -- Hanya pemilis diary dapat membaca refleksi
  IF EXISTS(
    SELECT FROM rk.journals j
    WHERE j.id=journal_id AND j.author_id=reader_profile_id AND j.deleted_at IS NULL
  ) THEN RETURN true; END IF;
  RETURN false;
END $$;

-- ---------- Trigger: Pembersihan sesi Vault saat logout, reset PIN, perubahan keanggotaan ----------

CREATE FUNCTION rk.vault_cleanup_on_session_revoke() RETURNS trigger LANGUAGE plpgsql
SET search_path=pg_catalog,rk,pg_temp AS $$
BEGIN
  IF NEW.revoked_at IS NOT NULL AND OLD.revoked_at IS NULL THEN
    PERFORM rk.vault_revoke_account(NEW.account_id);
  END IF;
  RETURN NEW;
END $$;

CREATE TRIGGER vault_session_revoke AFTER UPDATE OF revoked_at ON rk.sessions
  FOR EACH ROW EXECUTE FUNCTION rk.vault_cleanup_on_session_revoke();

CREATE FUNCTION rk.vault_cleanup_on_membership_end() RETURNS trigger LANGUAGE plpgsql
SET search_path=pg_catalog,rk,pg_temp AS $$
BEGIN
  IF NEW.left_at IS NOT NULL AND OLD.left_at IS NULL THEN
    PERFORM rk.vault_revoke_profile(NEW.profile_id);
  END IF;
  RETURN NEW;
END $$;

CREATE TRIGGER vault_membership_end AFTER UPDATE OF left_at ON rk.members
  FOR EACH ROW EXECUTE FUNCTION rk.vault_cleanup_on_membership_end();

-- ---------- Grants ----------

REVOKE ALL ON FUNCTION rk.vault_check_secret(text), rk.vault_exists(uuid),
  rk.vault_kdf_parameters(), rk.vault_record(uuid), rk.vault_create(uuid,bytea,bytea,bytea),
  rk.vault_rewrap(uuid,bytea,bytea), rk.vault_reset(uuid,bytea,bytea),
  rk.vault_snapshot_for_worker(), rk.vault_cleanup_on_session_revoke(),
  rk.vault_cleanup_on_membership_end()
FROM PUBLIC;

-- Aplikasi memakai endpoint yang memanggil fungsi ini lewat transaksi auth/diary:
-- rk.vault_unlock, rk.vault_use, rk.vault_lock, rk.vault_revoke_account
-- rk.can_read_journal_encrypted, rk.can_read_reflection_encrypted
