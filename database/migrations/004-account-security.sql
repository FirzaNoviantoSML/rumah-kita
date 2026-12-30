-- Sprint 03: pemulihan kata sandi, masuk dengan penyedia, identitas, sesi perangkat dan verifikasi ulang.
-- TypeORM membungkus berkas ini dalam satu transaksi. Migrasi 001-003 tidak diubah.
-- Role aplikasi tetap tanpa hak tabel. Semua operasi lewat fungsi SECURITY DEFINER berikut.

ALTER TABLE rk.sessions
  ADD COLUMN device_label text CHECK (device_label IS NULL OR char_length(device_label) BETWEEN 1 AND 80),
  ADD COLUMN last_seen_at timestamptz NOT NULL DEFAULT now(),
  ADD COLUMN reauth_at timestamptz,
  ADD COLUMN via text NOT NULL DEFAULT 'email' CHECK (via IN ('email','google','apple'));
CREATE INDEX sessions_account_active ON rk.sessions(account_id,last_seen_at DESC) WHERE revoked_at IS NULL;

ALTER TABLE rk.identities
  ADD COLUMN display_hint text CHECK (display_hint IS NULL OR char_length(display_hint) BETWEEN 1 AND 120);

-- Hanya hash token yang disimpan. Token mentah hanya ada di email.
CREATE TABLE rk.password_resets (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  identity_id uuid NOT NULL REFERENCES rk.identities(id),
  token_hash text NOT NULL UNIQUE CHECK (token_hash ~ '^[a-f0-9]{64}$'),
  created_at timestamptz NOT NULL DEFAULT now(),
  expires_at timestamptz NOT NULL,
  consumed_at timestamptz
);
CREATE INDEX password_resets_identity ON rk.password_resets(identity_id,created_at DESC);

-- Transaksi masuk dengan penyedia. State dan pengikatan peramban hanya disimpan sebagai hash.
-- Nonce dan verifier PKCE diturunkan dari id transaksi dengan HMAC di aplikasi, tidak disimpan.
CREATE TABLE rk.oauth_transactions (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  state_hash text NOT NULL UNIQUE CHECK (state_hash ~ '^[a-f0-9]{64}$'),
  binding_hash text NOT NULL CHECK (binding_hash ~ '^[a-f0-9]{64}$'),
  provider text NOT NULL CHECK (provider IN ('google','apple')),
  purpose text NOT NULL CHECK (purpose IN ('login','link','reauth')),
  session_id uuid REFERENCES rk.sessions(id),
  created_at timestamptz NOT NULL DEFAULT now(),
  expires_at timestamptz NOT NULL,
  consumed_at timestamptz,
  CHECK ((purpose='login') = (session_id IS NULL))
);
CREATE INDEX oauth_transactions_expiry ON rk.oauth_transactions(expires_at);
REVOKE ALL ON rk.password_resets, rk.oauth_transactions FROM PUBLIC;

-- Akun yang hanya memakai penyedia juga sah. Sebelumnya wajib ada email terverifikasi.
CREATE OR REPLACE FUNCTION rk.auth_state(sid uuid, token text, csrf text)
RETURNS TABLE("sessionId" uuid,"profileId" uuid,"expiresAt" timestamptz,"revokedAt" timestamptz,
  "accountDisabledAt" timestamptz,"profileDeletedAt" timestamptz,"profileStatus" text)
LANGUAGE sql STABLE SECURITY DEFINER SET search_path=pg_catalog,rk,pg_temp AS $$
  SELECT s.id,p.id,s.expires_at,s.revoked_at,a.disabled_at,p.deleted_at,p.status
  FROM rk.sessions s JOIN rk.accounts a ON a.id=s.account_id JOIN rk.profiles p ON p.id=a.profile_id
  WHERE ((sid IS NOT NULL AND s.id=sid) OR (sid IS NULL AND s.token_hash=token AND s.csrf_hash=csrf))
    AND s.csrf_hash IS NOT NULL AND s.revoked_at IS NULL AND s.expires_at>now()
    AND a.disabled_at IS NULL AND NOT a.managed AND p.deleted_at IS NULL AND p.status='active'
    AND EXISTS(SELECT FROM rk.identities i WHERE i.account_id=a.id AND i.verified_at IS NOT NULL
      AND i.provider IN ('email','google','apple'))
$$;

-- Rotasi token menandai kapan perangkat terakhir terlihat.
CREATE OR REPLACE FUNCTION rk.auth_rotate(sid uuid, previous text, replacement text)
RETURNS boolean LANGUAGE sql SECURITY DEFINER SET search_path=pg_catalog,rk,pg_temp AS $$
  WITH changed AS (
    UPDATE rk.sessions SET token_hash=coalesce(replacement,previous),
      revoked_at=CASE WHEN replacement IS NULL THEN now() END,
      last_seen_at=CASE WHEN replacement IS NULL THEN last_seen_at ELSE now() END
    WHERE id=sid AND token_hash=previous AND revoked_at IS NULL AND expires_at>now()
      AND EXISTS(SELECT FROM rk.auth_state(sid,NULL,NULL))
    RETURNING id
  ) SELECT EXISTS(SELECT FROM changed)
$$;

-- ---------- Pemulihan kata sandi ----------
-- Jawaban API sama untuk alamat yang ada dan tidak. true berarti email perlu dikirim.
CREATE FUNCTION rk.reset_request(p_mail text, p_token text) RETURNS boolean
LANGUAGE plpgsql SECURITY DEFINER SET search_path=pg_catalog,rk,pg_temp AS $$
DECLARE ident rk.identities; recent integer; latest timestamptz;
BEGIN
  PERFORM pg_advisory_xact_lock(hashtextextended('reset:'||p_mail,0));
  SELECT i.* INTO ident FROM rk.identities i JOIN rk.accounts a ON a.id=i.account_id
    JOIN rk.profiles p ON p.id=a.profile_id
    WHERE i.provider='email' AND lower(i.subject)=p_mail AND i.verified_at IS NOT NULL
      AND a.disabled_at IS NULL AND NOT a.managed AND p.deleted_at IS NULL AND p.status='active'
    FOR UPDATE OF i;
  IF NOT FOUND THEN RETURN false; END IF;
  SELECT count(*),max(created_at) INTO recent,latest FROM rk.password_resets
    WHERE identity_id=ident.id AND created_at>clock_timestamp()-interval '1 hour';
  IF recent>=5 OR (latest IS NOT NULL AND latest>clock_timestamp()-interval '60 seconds') THEN RETURN false; END IF;
  UPDATE rk.password_resets SET consumed_at=clock_timestamp() WHERE identity_id=ident.id AND consumed_at IS NULL;
  INSERT INTO rk.password_resets(identity_id,token_hash,expires_at)
    VALUES(ident.id,p_token,clock_timestamp()+interval '30 minutes');
  RETURN true;
END $$;

-- Sekali pakai. Baris dikunci agar dua permintaan serentak tidak keduanya berhasil.
-- Mengganti kata sandi, mencabut seluruh sesi akun, tidak menyentuh profil atau ruang.
CREATE FUNCTION rk.reset_consume(p_token text, p_digest text) RETURNS boolean
LANGUAGE plpgsql SECURITY DEFINER SET search_path=pg_catalog,rk,pg_temp AS $$
DECLARE r rk.password_resets; ident rk.identities;
BEGIN
  SELECT * INTO r FROM rk.password_resets WHERE token_hash=p_token FOR UPDATE;
  IF NOT FOUND OR r.consumed_at IS NOT NULL OR r.expires_at<=clock_timestamp() THEN RETURN false; END IF;
  SELECT i.* INTO ident FROM rk.identities i JOIN rk.accounts a ON a.id=i.account_id
    JOIN rk.profiles p ON p.id=a.profile_id
    WHERE i.id=r.identity_id AND i.provider='email' AND i.verified_at IS NOT NULL
      AND a.disabled_at IS NULL AND NOT a.managed AND p.deleted_at IS NULL AND p.status='active'
    FOR UPDATE OF i;
  IF NOT FOUND THEN RETURN false; END IF;
  UPDATE rk.identities SET secret_hash=p_digest WHERE id=ident.id;
  UPDATE rk.password_resets SET consumed_at=clock_timestamp() WHERE identity_id=ident.id AND consumed_at IS NULL;
  UPDATE rk.sessions SET revoked_at=clock_timestamp() WHERE account_id=ident.account_id AND revoked_at IS NULL;
  RETURN true;
END $$;

-- ---------- Sesi perangkat dan verifikasi ulang ----------
CREATE FUNCTION rk.session_meta(sid uuid, p_label text, p_via text) RETURNS void
LANGUAGE sql SECURITY DEFINER SET search_path=pg_catalog,rk,pg_temp AS $$
  UPDATE rk.sessions SET device_label=p_label,via=p_via WHERE id=sid AND revoked_at IS NULL
$$;

-- Verifikasi ulang berlaku 5 menit dan hanya untuk sesi yang membuktikannya.
CREATE FUNCTION rk.reauth_until(sid uuid) RETURNS timestamptz
LANGUAGE sql STABLE SECURITY DEFINER SET search_path=pg_catalog,rk,pg_temp AS $$
  SELECT s.reauth_at+interval '5 minutes' FROM rk.sessions s
  WHERE s.id=sid AND s.revoked_at IS NULL AND s.reauth_at>clock_timestamp()-interval '5 minutes'
    AND EXISTS(SELECT FROM rk.auth_state(sid,NULL,NULL))
$$;

CREATE FUNCTION rk.reauth_secret(sid uuid) RETURNS text
LANGUAGE sql STABLE SECURITY DEFINER SET search_path=pg_catalog,rk,pg_temp AS $$
  SELECT i.secret_hash FROM rk.auth_state(sid,NULL,NULL) a JOIN rk.accounts ac ON ac.profile_id=a."profileId"
    JOIN rk.identities i ON i.account_id=ac.id
  WHERE i.provider='email' AND i.verified_at IS NOT NULL
$$;

CREATE FUNCTION rk.reauth_mark(sid uuid) RETURNS timestamptz
LANGUAGE sql SECURITY DEFINER SET search_path=pg_catalog,rk,pg_temp AS $$
  UPDATE rk.sessions SET reauth_at=clock_timestamp()
  WHERE id=sid AND revoked_at IS NULL AND EXISTS(SELECT FROM rk.auth_state(sid,NULL,NULL))
  RETURNING reauth_at+interval '5 minutes'
$$;

CREATE FUNCTION rk.sessions_list(sid uuid)
RETURNS TABLE(id uuid,"current" boolean,label text,via text,"createdAt" timestamptz,"lastSeenAt" timestamptz,"expiresAt" timestamptz)
LANGUAGE sql STABLE SECURITY DEFINER SET search_path=pg_catalog,rk,pg_temp AS $$
  SELECT s.id,s.id=sid,coalesce(s.device_label,'Perangkat tidak dikenal'),s.via,s.created_at,s.last_seen_at,s.expires_at
  FROM rk.auth_state(sid,NULL,NULL) a JOIN rk.accounts ac ON ac.profile_id=a."profileId"
    JOIN rk.sessions s ON s.account_id=ac.id
  WHERE s.revoked_at IS NULL AND s.expires_at>now()
  ORDER BY (s.id=sid) DESC,s.last_seen_at DESC
$$;

-- Hasil: ok, invalid (sesi pemanggil tidak sah), reauth, missing.
-- Sesi lain milik akun lain dijawab missing agar keberadaannya tidak bocor.
CREATE FUNCTION rk.sessions_revoke(sid uuid, target uuid) RETURNS text
LANGUAGE plpgsql SECURITY DEFINER SET search_path=pg_catalog,rk,pg_temp AS $$
DECLARE acct uuid;
BEGIN
  SELECT ac.id INTO acct FROM rk.auth_state(sid,NULL,NULL) a JOIN rk.accounts ac ON ac.profile_id=a."profileId";
  IF acct IS NULL THEN RETURN 'invalid'; END IF;
  IF target<>sid AND rk.reauth_until(sid) IS NULL THEN RETURN 'reauth'; END IF;
  UPDATE rk.sessions SET revoked_at=clock_timestamp()
    WHERE id=target AND account_id=acct AND revoked_at IS NULL AND expires_at>now();
  IF NOT FOUND THEN RETURN 'missing'; END IF;
  RETURN 'ok';
END $$;

CREATE FUNCTION rk.sessions_revoke_many(sid uuid, include_current boolean) RETURNS text
LANGUAGE plpgsql SECURITY DEFINER SET search_path=pg_catalog,rk,pg_temp AS $$
DECLARE acct uuid;
BEGIN
  SELECT ac.id INTO acct FROM rk.auth_state(sid,NULL,NULL) a JOIN rk.accounts ac ON ac.profile_id=a."profileId";
  IF acct IS NULL THEN RETURN 'invalid'; END IF;
  IF rk.reauth_until(sid) IS NULL THEN RETURN 'reauth'; END IF;
  UPDATE rk.sessions SET revoked_at=clock_timestamp()
    WHERE account_id=acct AND revoked_at IS NULL AND (include_current OR id<>sid);
  RETURN 'ok';
END $$;

-- ---------- Identitas ----------
CREATE FUNCTION rk.identities_list(sid uuid)
RETURNS TABLE(id uuid,provider text,label text,"createdAt" timestamptz,"canUnlink" boolean)
LANGUAGE sql STABLE SECURITY DEFINER SET search_path=pg_catalog,rk,pg_temp AS $$
  WITH mine AS (
    SELECT i.* FROM rk.auth_state(sid,NULL,NULL) a JOIN rk.accounts ac ON ac.profile_id=a."profileId"
      JOIN rk.identities i ON i.account_id=ac.id
    WHERE i.verified_at IS NOT NULL AND i.provider IN ('email','google','apple')
  )
  SELECT m.id,m.provider,
    CASE WHEN m.provider='email' THEN regexp_replace(lower(m.subject),'^(.).*(@.*)$','\1***\2')
      ELSE coalesce(m.display_hint,initcap(m.provider)) END,
    m.created_at,(SELECT count(*) FROM mine)>1
  FROM mine m ORDER BY m.created_at
$$;

-- Hasil: ok, invalid, reauth, missing, last (metode masuk terakhir tidak boleh diputus).
CREATE FUNCTION rk.identity_unlink(sid uuid, target uuid) RETURNS text
LANGUAGE plpgsql SECURITY DEFINER SET search_path=pg_catalog,rk,pg_temp AS $$
DECLARE acct uuid; remaining integer;
BEGIN
  SELECT ac.id INTO acct FROM rk.auth_state(sid,NULL,NULL) a JOIN rk.accounts ac ON ac.profile_id=a."profileId";
  IF acct IS NULL THEN RETURN 'invalid'; END IF;
  IF rk.reauth_until(sid) IS NULL THEN RETURN 'reauth'; END IF;
  PERFORM 1 FROM rk.identities WHERE account_id=acct FOR UPDATE;
  IF NOT EXISTS(SELECT FROM rk.identities WHERE id=target AND account_id=acct AND verified_at IS NOT NULL
    AND provider IN ('email','google','apple')) THEN RETURN 'missing'; END IF;
  SELECT count(*) INTO remaining FROM rk.identities
    WHERE account_id=acct AND verified_at IS NOT NULL AND provider IN ('email','google','apple') AND id<>target;
  IF remaining<1 THEN RETURN 'last'; END IF;
  DELETE FROM rk.password_resets WHERE identity_id=target;
  DELETE FROM rk.email_verifications WHERE identity_id=target;
  DELETE FROM rk.identities WHERE id=target AND account_id=acct;
  RETURN 'ok';
END $$;

-- ---------- Masuk dengan penyedia ----------
CREATE FUNCTION rk.oauth_begin(p_provider text, p_purpose text, p_state text, p_binding text, sid uuid) RETURNS uuid
LANGUAGE plpgsql SECURITY DEFINER SET search_path=pg_catalog,rk,pg_temp AS $$
DECLARE txn uuid;
BEGIN
  IF p_purpose<>'login' AND NOT EXISTS(SELECT FROM rk.auth_state(sid,NULL,NULL)) THEN RETURN NULL; END IF;
  DELETE FROM rk.oauth_transactions WHERE expires_at<clock_timestamp()-interval '1 day';
  INSERT INTO rk.oauth_transactions(state_hash,binding_hash,provider,purpose,session_id,expires_at)
    VALUES(p_state,p_binding,p_provider,p_purpose,CASE WHEN p_purpose='login' THEN NULL ELSE sid END,
      clock_timestamp()+interval '10 minutes') RETURNING id INTO txn;
  RETURN txn;
END $$;

-- Sekali pakai: hangus sebelum kode ditukar, jadi pengulangan atau kegagalan penyedia memaksa mulai ulang.
CREATE FUNCTION rk.oauth_claim(p_state text, p_binding text, p_provider text, p_purpose text, sid uuid) RETURNS uuid
LANGUAGE sql SECURITY DEFINER SET search_path=pg_catalog,rk,pg_temp AS $$
  UPDATE rk.oauth_transactions SET consumed_at=clock_timestamp()
  WHERE state_hash=p_state AND binding_hash=p_binding AND provider=p_provider AND purpose=p_purpose
    AND consumed_at IS NULL AND expires_at>clock_timestamp() AND session_id IS NOT DISTINCT FROM sid
  RETURNING id
$$;

-- Hasil: ok (akun ada), created (akun baru), link_required (email dipakai akun lain), denied.
-- Tidak pernah menggabungkan akun berdasarkan email.
CREATE FUNCTION rk.oauth_login(p_provider text, p_subject text, p_hint text, p_email text, p_name text,
  p_token text, p_csrf text)
RETURNS TABLE(result text,"sessionId" uuid,"profileId" uuid,"expiresAt" timestamptz)
LANGUAGE plpgsql SECURITY DEFINER SET search_path=pg_catalog,rk,pg_temp AS $$
DECLARE ident rk.identities; aid uuid; pid uuid; spid uuid; nick text; made boolean:=false; new_sid uuid; new_exp timestamptz;
BEGIN
  PERFORM pg_advisory_xact_lock(hashtextextended('oauth:'||p_provider||':'||p_subject,0));
  SELECT * INTO ident FROM rk.identities WHERE provider=p_provider AND subject=p_subject FOR UPDATE;
  IF FOUND THEN
    SELECT p.id INTO pid FROM rk.accounts a JOIN rk.profiles p ON p.id=a.profile_id
      WHERE a.id=ident.account_id AND a.disabled_at IS NULL AND NOT a.managed AND p.deleted_at IS NULL AND p.status='active';
    IF NOT FOUND OR ident.verified_at IS NULL THEN
      RETURN QUERY SELECT 'denied'::text,NULL::uuid,NULL::uuid,NULL::timestamptz; RETURN;
    END IF;
    aid:=ident.account_id;
  ELSE
    IF p_email IS NOT NULL AND EXISTS(SELECT FROM rk.identities WHERE provider='email' AND lower(subject)=p_email) THEN
      RETURN QUERY SELECT 'link_required'::text,NULL::uuid,NULL::uuid,NULL::timestamptz; RETURN;
    END IF;
    nick:=left(btrim(coalesce(nullif(btrim(p_name),''),nullif(split_part(coalesce(p_email,''),'@',1),''),'Pengguna')),100);
    INSERT INTO rk.profiles(display_name) VALUES(nick) RETURNING id INTO pid;
    INSERT INTO rk.accounts(profile_id) VALUES(pid) RETURNING id INTO aid;
    INSERT INTO rk.identities(account_id,provider,subject,verified_at,display_hint)
      VALUES(aid,p_provider,p_subject,now(),p_hint);
    INSERT INTO rk.spaces(personal_owner,kind,label) VALUES(pid,'personal','Ruang pribadi') RETURNING id INTO spid;
    INSERT INTO rk.members(space_id,profile_id,role) VALUES(spid,pid,'owner');
    made:=true;
  END IF;
  INSERT INTO rk.sessions(account_id,token_hash,csrf_hash,expires_at,via)
    VALUES(aid,p_token,p_csrf,now()+interval '720 hours',p_provider) RETURNING id,expires_at INTO new_sid,new_exp;
  RETURN QUERY SELECT CASE WHEN made THEN 'created' ELSE 'ok' END,new_sid,pid,new_exp;
END $$;

-- Hasil: ok, invalid, reauth, exists (penyedia ini sudah terhubung), conflict (akun penyedia milik akun lain).
CREATE FUNCTION rk.oauth_link(sid uuid, p_provider text, p_subject text, p_hint text) RETURNS text
LANGUAGE plpgsql SECURITY DEFINER SET search_path=pg_catalog,rk,pg_temp AS $$
DECLARE acct uuid; other uuid;
BEGIN
  SELECT ac.id INTO acct FROM rk.auth_state(sid,NULL,NULL) a JOIN rk.accounts ac ON ac.profile_id=a."profileId";
  IF acct IS NULL THEN RETURN 'invalid'; END IF;
  IF rk.reauth_until(sid) IS NULL THEN RETURN 'reauth'; END IF;
  PERFORM pg_advisory_xact_lock(hashtextextended('oauth:'||p_provider||':'||p_subject,0));
  SELECT account_id INTO other FROM rk.identities WHERE provider=p_provider AND subject=p_subject;
  IF FOUND THEN RETURN CASE WHEN other=acct THEN 'exists' ELSE 'conflict' END; END IF;
  IF EXISTS(SELECT FROM rk.identities WHERE account_id=acct AND provider=p_provider) THEN RETURN 'exists'; END IF;
  INSERT INTO rk.identities(account_id,provider,subject,verified_at,display_hint)
    VALUES(acct,p_provider,p_subject,now(),p_hint);
  RETURN 'ok';
END $$;

-- Verifikasi ulang lewat penyedia: akun penyedia harus sudah terhubung ke akun sesi ini.
CREATE FUNCTION rk.oauth_reauth(sid uuid, p_provider text, p_subject text) RETURNS timestamptz
LANGUAGE sql SECURITY DEFINER SET search_path=pg_catalog,rk,pg_temp AS $$
  UPDATE rk.sessions s SET reauth_at=clock_timestamp()
  WHERE s.id=sid AND s.revoked_at IS NULL AND EXISTS(SELECT FROM rk.auth_state(sid,NULL,NULL))
    AND EXISTS(SELECT FROM rk.identities i WHERE i.account_id=s.account_id AND i.provider=p_provider
      AND i.subject=p_subject AND i.verified_at IS NOT NULL)
  RETURNING reauth_at+interval '5 minutes'
$$;

REVOKE ALL ON FUNCTION rk.reset_request(text,text), rk.reset_consume(text,text), rk.session_meta(uuid,text,text),
  rk.reauth_until(uuid), rk.reauth_secret(uuid), rk.reauth_mark(uuid), rk.sessions_list(uuid),
  rk.sessions_revoke(uuid,uuid), rk.sessions_revoke_many(uuid,boolean), rk.identities_list(uuid),
  rk.identity_unlink(uuid,uuid), rk.oauth_begin(text,text,text,text,uuid), rk.oauth_claim(text,text,text,text,uuid),
  rk.oauth_login(text,text,text,text,text,text,text), rk.oauth_link(uuid,text,text,text),
  rk.oauth_reauth(uuid,text,text) FROM PUBLIC;
