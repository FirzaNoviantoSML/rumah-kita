-- Sprint 05: profil anak, wali terverifikasi, akun kelolaan (PIN).
-- TypeORM membungkus berkas ini dalam satu transaksi. Migrasi 001-007 tidak diubah.
-- Role aplikasi tetap tanpa hak tabel. Semua operasi lewat fungsi SECURITY DEFINER yang terdaftar.
-- Usia selalu dihitung dari tanggal lahir saat dibaca. Tidak ada usia statis yang disimpan.

-- ---------- Struktur ----------
-- Kunci PIN disimpan per identitas username. PIN hanya berupa hash scrypt yang dibuat API.
ALTER TABLE rk.identities
  ADD COLUMN pin_failures smallint NOT NULL DEFAULT 0 CHECK (pin_failures BETWEEN 0 AND 100),
  ADD COLUMN pin_locked_until timestamptz,
  ADD COLUMN pin_change_required boolean NOT NULL DEFAULT false,
  ADD COLUMN pin_changed_at timestamptz,
  ADD CONSTRAINT identities_username_shape
    CHECK (provider<>'username' OR (subject ~ '^[a-z0-9][a-z0-9._-]{2,29}$' AND verified_at IS NOT NULL));

ALTER TABLE rk.sessions DROP CONSTRAINT sessions_via_check;
ALTER TABLE rk.sessions ADD CONSTRAINT sessions_via_check CHECK (via IN ('email','google','apple','pin'));

-- Profil anak tidak pernah menjadi Admin atau Owner keluarga.
ALTER TABLE rk.members ADD CONSTRAINT members_child_is_member CHECK (NOT child OR role='member');

-- Siapa yang memverifikasi hubungan wali. Hubungan keluarga saja tidak membuat baris di sini.
ALTER TABLE rk.guardians
  ADD COLUMN verified_by uuid,
  ADD CONSTRAINT guardians_verified_by_fk FOREIGN KEY (space_id,verified_by) REFERENCES rk.members (space_id,id),
  ADD CONSTRAINT guardians_verified_pair CHECK ((verified_at IS NULL)=(verified_by IS NULL));

-- ---------- Usia ----------
-- Dewasa berarti tanggal lahir diketahui dan sudah 18 tahun menurut zona waktu profil.
-- Tanggal lahir tidak diketahui dihitung belum dewasa. Rumus sama dengan kelayakan transfer Owner (migrasi 005).
CREATE FUNCTION rk.is_adult(born date, tz text) RETURNS boolean LANGUAGE sql
SET search_path=pg_catalog,rk,pg_temp AS $$
  SELECT born IS NOT NULL AND born<=((clock_timestamp() AT TIME ZONE tz)::date-interval '18 years')::date
$$;
CREATE FUNCTION rk.age_category(born date, tz text) RETURNS text LANGUAGE sql
SET search_path=pg_catalog,rk,pg_temp AS $$
  SELECT CASE WHEN born IS NULL THEN 'unknown' WHEN rk.is_adult(born,tz) THEN 'adult' ELSE 'minor' END
$$;

-- ---------- Wali ----------
-- Wali sah: hubungan terverifikasi dan belum berakhir, wali masih anggota aktif, dewasa dan memakai akun mandiri.
CREATE FUNCTION rk.guardian_active(g rk.members, c rk.members) RETURNS boolean LANGUAGE sql
SET search_path=pg_catalog,rk,pg_temp AS $$
  SELECT g.left_at IS NULL AND g.space_id=c.space_id AND EXISTS(
    SELECT FROM rk.guardians x JOIN rk.profiles p ON p.id=g.profile_id
      JOIN rk.accounts a ON a.profile_id=p.id
    WHERE x.space_id=c.space_id AND x.guardian_id=g.id AND x.child_id=c.id
      AND x.ended_at IS NULL AND x.verified_at IS NOT NULL
      AND p.status='active' AND p.deleted_at IS NULL AND rk.is_adult(p.born_on,p.zone)
      AND NOT a.managed AND a.disabled_at IS NULL)
$$;
CREATE FUNCTION rk.child_guarded(c rk.members) RETURNS boolean LANGUAGE sql
SET search_path=pg_catalog,rk,pg_temp AS $$
  SELECT EXISTS(SELECT FROM rk.members g WHERE g.space_id=c.space_id AND rk.guardian_active(g,c))
$$;
-- Akun kelolaan hanya berjalan selama anak berada di keluarga inti aktif yang punya wali sah.
CREATE FUNCTION rk.supervised(pid uuid) RETURNS boolean LANGUAGE sql
SET search_path=pg_catalog,rk,pg_temp AS $$
  SELECT EXISTS(SELECT FROM rk.members c JOIN rk.spaces s ON s.id=c.space_id
    WHERE c.profile_id=pid AND c.left_at IS NULL AND c.child AND s.kind='core' AND s.archived_at IS NULL
      AND rk.child_guarded(c))
$$;

-- ---------- Sesi: akun kelolaan ----------
CREATE OR REPLACE FUNCTION rk.auth_state(sid uuid, token text, csrf text)
RETURNS TABLE("sessionId" uuid,"profileId" uuid,"expiresAt" timestamptz,"revokedAt" timestamptz,
  "accountDisabledAt" timestamptz,"profileDeletedAt" timestamptz,"profileStatus" text)
LANGUAGE sql STABLE SECURITY DEFINER SET search_path=pg_catalog,rk,pg_temp AS $$
  SELECT s.id,p.id,s.expires_at,s.revoked_at,a.disabled_at,p.deleted_at,p.status
  FROM rk.sessions s JOIN rk.accounts a ON a.id=s.account_id JOIN rk.profiles p ON p.id=a.profile_id
  WHERE ((sid IS NOT NULL AND s.id=sid) OR (sid IS NULL AND s.token_hash=token AND s.csrf_hash=csrf))
    AND s.csrf_hash IS NOT NULL AND s.revoked_at IS NULL AND s.expires_at>now()
    AND a.disabled_at IS NULL AND p.deleted_at IS NULL AND p.status='active'
    AND CASE WHEN a.managed THEN s.via='pin'
        AND EXISTS(SELECT FROM rk.identities i WHERE i.account_id=a.id AND i.provider='username' AND i.verified_at IS NOT NULL)
        AND (rk.is_adult(p.born_on,p.zone) OR rk.supervised(p.id))
      ELSE s.via<>'pin'
        AND EXISTS(SELECT FROM rk.identities i WHERE i.account_id=a.id AND i.verified_at IS NOT NULL
          AND i.provider IN ('email','google','apple')) END
$$;

CREATE OR REPLACE FUNCTION rk.auth_me(sid uuid) RETURNS jsonb
LANGUAGE sql STABLE SECURITY DEFINER SET search_path=pg_catalog,rk,pg_temp AS $$
  WITH preference AS (
    SELECT last_space_id FROM rk.sessions
    WHERE account_id=(SELECT account_id FROM rk.sessions WHERE id=sid)
      AND space_selected_at IS NOT NULL ORDER BY space_selected_at DESC LIMIT 1
  ), available AS (SELECT * FROM rk.auth_spaces(sid))
  SELECT jsonb_strip_nulls(jsonb_build_object(
    'id',p.id,'displayName',p.display_name,'layout',p.layout,'zone',p.zone,'bornOn',p.born_on,
    'hideName',p.hide_name,'onboardingCompleted',p.onboarding_completed_at IS NOT NULL,
    'accountKind',CASE WHEN ac.managed THEN 'managed' ELSE 'independent' END,
    'pinChangeRequired',CASE WHEN ac.managed THEN
      (SELECT i.pin_change_required FROM rk.identities i WHERE i.account_id=ac.id AND i.provider='username') END,
    'activeSpace',(SELECT jsonb_build_object('id',id,'kind',kind,'label',label,'zone',zone)
       FROM available WHERE kind='personal' OR id=(SELECT last_space_id FROM preference)
       ORDER BY (id=(SELECT last_space_id FROM preference)) DESC NULLS LAST LIMIT 1)))
  FROM rk.auth_state(sid,NULL,NULL) a JOIN rk.profiles p ON p.id=a."profileId"
    JOIN rk.accounts ac ON ac.profile_id=p.id
$$;

-- ---------- Masuk dengan PIN ----------
-- Hash dibaca hanya bila akun boleh masuk sekarang. NULL berarti tidak ada, terkunci atau tanpa wali.
-- API tetap menghitung hash palsu supaya waktu respons tidak membedakan.
CREATE FUNCTION rk.pin_secret(uname text) RETURNS text
LANGUAGE sql STABLE SECURITY DEFINER SET search_path=pg_catalog,rk,pg_temp AS $$
  SELECT i.secret_hash FROM rk.identities i JOIN rk.accounts a ON a.id=i.account_id JOIN rk.profiles p ON p.id=a.profile_id
  WHERE i.provider='username' AND i.subject=uname AND i.verified_at IS NOT NULL
    AND (i.pin_locked_until IS NULL OR i.pin_locked_until<=clock_timestamp())
    AND a.managed AND a.disabled_at IS NULL AND p.status='active' AND p.deleted_at IS NULL
    AND (rk.is_adult(p.born_on,p.zone) OR rk.supervised(p.id))
$$;

-- Lima kegagalan berturut-turut mengunci identitas 15 menit. Penghitung ikut terkunci dengan baris.
CREATE FUNCTION rk.pin_failed(uname text) RETURNS void
LANGUAGE sql SECURITY DEFINER SET search_path=pg_catalog,rk,pg_temp AS $$
  UPDATE rk.identities SET
    pin_locked_until=CASE WHEN pin_failures>=4 THEN clock_timestamp()+interval '15 minutes' ELSE pin_locked_until END,
    pin_failures=CASE WHEN pin_failures>=4 THEN 0 ELSE pin_failures+1 END
  WHERE provider='username' AND subject=uname
    AND (pin_locked_until IS NULL OR pin_locked_until<=clock_timestamp())
$$;

CREATE FUNCTION rk.pin_start(uname text, digest text, token text, csrf text)
RETURNS TABLE("sessionId" uuid,"profileId" uuid,"expiresAt" timestamptz)
LANGUAGE plpgsql SECURITY DEFINER SET search_path=pg_catalog,rk,pg_temp AS $$
DECLARE ident rk.identities; prof rk.profiles;
BEGIN
  SELECT * INTO ident FROM rk.identities WHERE provider='username' AND subject=uname AND verified_at IS NOT NULL FOR UPDATE;
  IF NOT FOUND THEN RETURN; END IF;
  SELECT p.* INTO prof FROM rk.accounts a JOIN rk.profiles p ON p.id=a.profile_id
    WHERE a.id=ident.account_id AND a.managed AND a.disabled_at IS NULL AND p.status='active' AND p.deleted_at IS NULL
    FOR SHARE OF a, p;
  IF NOT FOUND THEN RETURN; END IF;
  IF digest IS DISTINCT FROM ident.secret_hash
    OR (ident.pin_locked_until IS NOT NULL AND ident.pin_locked_until>clock_timestamp())
    OR NOT (rk.is_adult(prof.born_on,prof.zone) OR rk.supervised(prof.id)) THEN RETURN; END IF;
  UPDATE rk.identities SET pin_failures=0,pin_locked_until=NULL WHERE id=ident.id;
  RETURN QUERY INSERT INTO rk.sessions(account_id,token_hash,csrf_hash,expires_at,via)
    VALUES(ident.account_id,token,csrf,now()+interval '720 hours','pin')
    RETURNING id,prof.id,expires_at;
END $$;

-- Ganti PIN sendiri. API memverifikasi PIN lama lebih dulu, fungsi ini memeriksa ulang hash yang sama.
CREATE FUNCTION rk.pin_self(sid uuid) RETURNS TABLE(digest text, uname text, locked boolean)
LANGUAGE sql STABLE SECURITY DEFINER SET search_path=pg_catalog,rk,pg_temp AS $$
  SELECT i.secret_hash,i.subject,coalesce(i.pin_locked_until>clock_timestamp(),false)
  FROM rk.auth_state(sid,NULL,NULL) s JOIN rk.accounts a ON a.profile_id=s."profileId" AND a.managed
    JOIN rk.identities i ON i.account_id=a.id AND i.provider='username'
$$;
CREATE FUNCTION rk.pin_change(sid uuid, old_digest text, new_digest text) RETURNS text
LANGUAGE plpgsql SECURITY DEFINER SET search_path=pg_catalog,rk,pg_temp AS $$
DECLARE aid uuid;
BEGIN
  IF new_digest !~ '^scrypt\$131072\$8\$1\$[a-f0-9]{32}\$[a-f0-9]{128}$' THEN RETURN 'input'; END IF;
  UPDATE rk.identities i SET secret_hash=new_digest,pin_change_required=false,pin_failures=0,
    pin_locked_until=NULL,pin_changed_at=clock_timestamp()
  FROM rk.auth_state(sid,NULL,NULL) s, rk.accounts a
  WHERE a.profile_id=s."profileId" AND a.managed AND i.account_id=a.id AND i.provider='username'
    AND i.secret_hash=old_digest AND (i.pin_locked_until IS NULL OR i.pin_locked_until<=clock_timestamp())
  RETURNING i.account_id INTO aid;
  IF aid IS NULL THEN RETURN 'stale'; END IF;
  UPDATE rk.sessions SET revoked_at=clock_timestamp() WHERE account_id=aid AND revoked_at IS NULL AND id<>sid;
  RETURN 'ok';
END $$;

-- ---------- Profil anak dan wali ----------
-- Tampilan menurut pelihat. Owner dan Admin melihat data pengelolaan tanpa tanggal lahir.
-- Hanya wali sah melihat tanggal lahir dan username. Tidak ada data jurnal, kesehatan atau dokumen di sini.
CREATE FUNCTION rk.child_view(c rk.members, viewer rk.members) RETURNS jsonb
LANGUAGE plpgsql SET search_path=pg_catalog,rk,pg_temp AS $$
DECLARE p rk.profiles; acct rk.accounts; ident rk.identities; manager boolean; mine boolean; minor boolean;
  perms jsonb:='["view"]'; result jsonb;
BEGIN
  SELECT * INTO p FROM rk.profiles WHERE id=c.profile_id;
  SELECT * INTO acct FROM rk.accounts WHERE profile_id=p.id;
  manager:=viewer.role IN ('owner','admin');
  mine:=rk.guardian_active(viewer,c);
  minor:=NOT rk.is_adult(p.born_on,p.zone);
  IF minor AND (manager OR mine) THEN perms:=perms||'["editName"]'; END IF;
  IF manager THEN perms:=perms||'["guardians"]'; END IF;
  IF mine AND minor THEN perms:=perms||'["editBirthDate","account"]'; END IF;
  result:=jsonb_build_object('id',c.id,'displayName',p.display_name,'layout',p.layout,
    'ageCategory',rk.age_category(p.born_on,p.zone),'supervised',rk.child_guarded(c),'permissions',perms,
    'accountState',CASE WHEN acct.id IS NULL THEN 'profileOnly' WHEN NOT acct.managed THEN 'independent'
      WHEN acct.disabled_at IS NULL THEN 'managed' ELSE 'profileOnly' END);
  IF manager OR mine THEN
    result:=result||jsonb_build_object('guardians',coalesce((SELECT jsonb_agg(jsonb_build_object('id',g.id,
      'displayName',gp.display_name,'verifiedAt',x.verified_at) ORDER BY x.verified_at)
      FROM rk.guardians x JOIN rk.members g ON g.space_id=x.space_id AND g.id=x.guardian_id
        JOIN rk.profiles gp ON gp.id=g.profile_id
      WHERE x.space_id=c.space_id AND x.child_id=c.id AND x.ended_at IS NULL AND rk.guardian_active(g,c)),'[]'::jsonb));
  END IF;
  IF mine THEN
    IF acct.id IS NOT NULL AND acct.managed AND acct.disabled_at IS NULL THEN
      SELECT * INTO ident FROM rk.identities WHERE account_id=acct.id AND provider='username';
    END IF;
    result:=result||jsonb_strip_nulls(jsonb_build_object('bornOn',p.born_on,'username',ident.subject,
      'pinChangeRequired',ident.pin_change_required));
  END IF;
  RETURN result;
END $$;

CREATE FUNCTION rk.child_list(sid uuid, fid uuid) RETURNS TABLE (created timestamptz, item jsonb)
LANGUAGE plpgsql STABLE SECURITY DEFINER SET search_path=pg_catalog,rk,pg_temp AS $$
DECLARE pid uuid; me rk.members;
BEGIN
  SELECT "profileId" INTO pid FROM rk.auth_state(sid,NULL,NULL);
  IF pid IS NULL THEN RETURN QUERY SELECT now(),'{"error":"session"}'::jsonb; RETURN; END IF;
  SELECT m.* INTO me FROM rk.members m JOIN rk.spaces s ON s.id=m.space_id
    WHERE m.space_id=fid AND m.profile_id=pid AND m.left_at IS NULL AND s.kind<>'personal' AND s.archived_at IS NULL
      AND EXISTS(SELECT FROM rk.accounts a WHERE a.profile_id=pid AND NOT a.managed);
  IF me.id IS NULL THEN RETURN QUERY SELECT now(),'{"error":"missing"}'::jsonb; RETURN; END IF;
  RETURN QUERY SELECT c.created_at,rk.child_view(c,me) FROM rk.members c
    WHERE c.space_id=fid AND c.left_at IS NULL AND c.child
      AND (me.role IN ('owner','admin') OR rk.guardian_active(me,c));
END $$;

CREATE FUNCTION rk.child_action(sid uuid, op text, fid uuid, target uuid, data jsonb)
RETURNS jsonb LANGUAGE plpgsql SECURITY DEFINER SET search_path=pg_catalog,rk,pg_temp AS $$
DECLARE
  pid uuid; f rk.spaces; me rk.members; c rk.members; gm rk.members; cp rk.profiles; acct rk.accounts;
  manager boolean; own boolean; mine boolean; minor boolean; born date; nm text; uname text; digest text; n int;
  missing CONSTANT jsonb:='{"error":"missing"}'; denied CONSTANT jsonb:='{"error":"denied"}';
  conflict CONSTANT jsonb:='{"error":"conflict"}'; invalid CONSTANT jsonb:='{"error":"input"}';
  verify CONSTANT jsonb:='{"error":"reauth"}';
BEGIN
  SELECT "profileId" INTO pid FROM rk.auth_state(sid,NULL,NULL);
  IF pid IS NULL THEN RETURN '{"error":"session"}'; END IF;
  -- Akun kelolaan tidak pernah mengelola profil anak. Hanya akun mandiri yang dewasa dapat menjadi wali.
  IF NOT EXISTS(SELECT FROM rk.accounts a JOIN rk.profiles p ON p.id=a.profile_id
    WHERE a.profile_id=pid AND NOT a.managed AND p.onboarding_completed_at IS NOT NULL) THEN RETURN denied; END IF;
  IF op NOT IN ('create','detail','update','guard','unguard','activate','resetPin','disable') THEN RETURN invalid; END IF;

  IF op='detail' THEN SELECT * INTO f FROM rk.spaces WHERE id=fid;
  ELSE SELECT * INTO f FROM rk.spaces WHERE id=fid FOR UPDATE; END IF;
  IF f.id IS NULL OR f.kind='personal' OR f.archived_at IS NOT NULL THEN RETURN missing; END IF;
  SELECT * INTO me FROM rk.members WHERE space_id=fid AND profile_id=pid AND left_at IS NULL;
  IF me.id IS NULL THEN RETURN missing; END IF;
  manager:=me.role IN ('owner','admin');
  own:=me.role='owner';

  IF op='create' THEN
    IF NOT manager THEN RETURN denied; END IF;
    nm:=btrim(data->>'displayName');
    IF length(nm) NOT BETWEEN 1 AND 100 OR nm ~ '[\x00-\x1F\x7F]' THEN RETURN invalid; END IF;
    IF data->>'layout' IS NOT NULL AND data->>'layout' NOT IN ('child','teen') THEN RETURN invalid; END IF;
    BEGIN born:=(data->>'bornOn')::date; EXCEPTION WHEN others THEN RETURN invalid; END;
    -- Profil anak untuk orang dewasa atau tanggal masa depan ditolak. Tanggal lahir boleh kosong.
    IF born IS NOT NULL AND (born>(clock_timestamp() AT TIME ZONE f.zone)::date OR rk.is_adult(born,f.zone)) THEN
      RETURN invalid; END IF;
    INSERT INTO rk.profiles(display_name,born_on,layout,zone) VALUES(nm,born,coalesce(data->>'layout','child'),f.zone)
      RETURNING id INTO cp.id;
    INSERT INTO rk.members(space_id,profile_id,role,child) VALUES(fid,cp.id,'member',true) RETURNING * INTO c;
    PERFORM rk.record_family(fid,me.id,'child.create','member',c.id);
    RETURN rk.child_view(c,me);
  END IF;

  SELECT * INTO c FROM rk.members WHERE space_id=fid AND id=target AND left_at IS NULL AND child;
  IF NOT FOUND THEN RETURN missing; END IF;
  mine:=rk.guardian_active(me,c);
  -- Anggota biasa tidak boleh mengetahui keberadaan profil anak yang bukan urusannya.
  IF NOT manager AND NOT mine THEN RETURN missing; END IF;
  -- Kunci profil anak. Dua tindakan bersamaan pada anak yang sama berjalan berurutan.
  SELECT * INTO cp FROM rk.profiles WHERE id=c.profile_id AND status='active' AND deleted_at IS NULL FOR UPDATE;
  IF NOT FOUND THEN RETURN missing; END IF;
  minor:=NOT rk.is_adult(cp.born_on,cp.zone);
  IF op='detail' THEN RETURN rk.child_view(c,me); END IF;

  IF op='update' THEN
    IF NOT minor OR NOT (manager OR mine) THEN RETURN denied; END IF;
    IF data ? 'displayName' THEN
      nm:=btrim(data->>'displayName');
      IF length(nm) NOT BETWEEN 1 AND 100 OR nm ~ '[\x00-\x1F\x7F]' THEN RETURN invalid; END IF;
      UPDATE rk.profiles SET display_name=nm WHERE id=cp.id;
    END IF;
    IF data ? 'layout' THEN
      IF data->>'layout' NOT IN ('child','teen') THEN RETURN invalid; END IF;
      UPDATE rk.profiles SET layout=data->>'layout' WHERE id=cp.id;
    END IF;
    IF data ? 'bornOn' THEN
      -- Tanggal lahir menentukan batas usia. Hanya wali sah yang boleh mengubahnya.
      IF NOT mine THEN RETURN denied; END IF;
      BEGIN born:=(data->>'bornOn')::date; EXCEPTION WHEN others THEN RETURN invalid; END;
      IF born IS NULL OR born>(clock_timestamp() AT TIME ZONE cp.zone)::date OR rk.is_adult(born,cp.zone) THEN
        RETURN invalid; END IF;
      UPDATE rk.profiles SET born_on=born WHERE id=cp.id;
    END IF;
    PERFORM rk.record_family(fid,me.id,'child.update','member',c.id);
    RETURN rk.child_view(c,me);
  END IF;

  IF op IN ('guard','unguard') THEN
    IF NOT manager THEN RETURN denied; END IF;
    IF reauth_until(sid) IS NULL THEN RETURN verify; END IF;
    SELECT * INTO gm FROM rk.members WHERE space_id=fid AND left_at IS NULL AND NOT child
      AND id=(data->>'guardianId')::uuid;
    IF NOT FOUND THEN RETURN missing; END IF;
    IF op='guard' THEN
      -- D-32: Admin tidak dapat menunjuk dirinya. Owner boleh karena tidak dibatasi D-32 (lihat D-34).
      IF gm.id=me.id AND NOT own THEN RETURN denied; END IF;
      IF data->>'confirmed' IS DISTINCT FROM 'true' OR coalesce(data->>'setsAge','false')<>'false' THEN RETURN invalid; END IF;
      IF NOT minor THEN RETURN invalid; END IF;
      IF NOT EXISTS(SELECT FROM rk.profiles p JOIN rk.accounts a ON a.profile_id=p.id
        WHERE p.id=gm.profile_id AND p.status='active' AND p.deleted_at IS NULL AND rk.is_adult(p.born_on,p.zone)
          AND NOT a.managed AND a.disabled_at IS NULL) THEN RETURN invalid; END IF;
      INSERT INTO rk.guardians(space_id,space_kind,guardian_id,child_id,verified_at,verified_by)
        VALUES(fid,f.kind,gm.id,c.id,clock_timestamp(),me.id) ON CONFLICT DO NOTHING;
      PERFORM rk.record_family(fid,me.id,'guardian.verify','member',c.id);
    ELSE
      IF gm.role='owner' AND NOT own THEN RETURN denied; END IF;
      UPDATE rk.guardians SET ended_at=clock_timestamp()
        WHERE space_id=fid AND guardian_id=gm.id AND child_id=c.id AND ended_at IS NULL;
      IF NOT FOUND THEN RETURN missing; END IF;
      PERFORM rk.record_family(fid,me.id,'guardian.end','member',c.id);
      -- Anak tanpa wali sah tidak boleh tetap memegang sesi. auth_state juga memeriksanya di tiap permintaan.
      IF NOT rk.child_guarded(c) THEN
        UPDATE rk.sessions SET revoked_at=clock_timestamp() WHERE revoked_at IS NULL
          AND account_id IN (SELECT id FROM rk.accounts WHERE profile_id=cp.id AND managed);
      END IF;
    END IF;
    RETURN '{}';
  END IF;

  -- Pengelolaan akun hanya untuk wali sah anak yang belum dewasa. Owner atau Admin bukan wali tidak cukup.
  IF NOT mine OR NOT minor THEN RETURN denied; END IF;
  IF reauth_until(sid) IS NULL THEN RETURN verify; END IF;
  SELECT * INTO acct FROM rk.accounts WHERE profile_id=cp.id;

  IF op='activate' THEN
    IF f.kind<>'core' THEN RETURN denied; END IF;
    IF cp.born_on IS NULL THEN RETURN invalid; END IF;
    uname:=lower(btrim(data->>'username')); digest:=data->>'digest';
    IF uname !~ '^[a-z0-9][a-z0-9._-]{2,29}$' OR digest !~ '^scrypt\$131072\$8\$1\$[a-f0-9]{32}\$[a-f0-9]{128}$' THEN
      RETURN invalid; END IF;
    BEGIN
      IF acct.id IS NULL THEN
        INSERT INTO rk.accounts(profile_id,managed) VALUES(cp.id,true) RETURNING * INTO acct;
        INSERT INTO rk.identities(account_id,provider,subject,secret_hash,verified_at,pin_change_required,pin_changed_at)
          VALUES(acct.id,'username',uname,digest,clock_timestamp(),true,clock_timestamp());
      ELSIF acct.managed AND acct.disabled_at IS NOT NULL THEN
        -- Aktifkan kembali akun kelolaan yang pernah dinonaktifkan. Profil, ruang pribadi dan riwayat tetap sama.
        UPDATE rk.identities SET subject=uname,secret_hash=digest,pin_change_required=true,pin_failures=0,
          pin_locked_until=NULL,pin_changed_at=clock_timestamp() WHERE account_id=acct.id AND provider='username';
        UPDATE rk.accounts SET disabled_at=NULL WHERE id=acct.id;
      ELSE
        RETURN conflict;
      END IF;
    EXCEPTION WHEN unique_violation THEN RETURN '{"error":"taken"}'; END;
    -- Ruang pribadi dibuat sekali. Aktivasi ulang memakai ruang yang sama.
    INSERT INTO rk.spaces(personal_owner,kind,label,zone) VALUES(cp.id,'personal','Ruang pribadi',cp.zone)
      ON CONFLICT (personal_owner) DO NOTHING;
    INSERT INTO rk.members(space_id,profile_id,role)
      SELECT s.id,cp.id,'owner' FROM rk.spaces s WHERE s.personal_owner=cp.id
      AND NOT EXISTS(SELECT FROM rk.members m WHERE m.space_id=s.id AND m.profile_id=cp.id AND m.left_at IS NULL);
    UPDATE rk.profiles SET onboarding_completed_at=coalesce(onboarding_completed_at,clock_timestamp()) WHERE id=cp.id;
    PERFORM rk.record_family(fid,me.id,'account.activate','member',c.id);
  ELSE
    IF acct.id IS NULL OR NOT acct.managed OR acct.disabled_at IS NOT NULL THEN RETURN missing; END IF;
    IF op='resetPin' THEN
      digest:=data->>'digest';
      IF digest !~ '^scrypt\$131072\$8\$1\$[a-f0-9]{32}\$[a-f0-9]{128}$' THEN RETURN invalid; END IF;
      UPDATE rk.identities SET secret_hash=digest,pin_change_required=true,pin_failures=0,pin_locked_until=NULL,
        pin_changed_at=clock_timestamp() WHERE account_id=acct.id AND provider='username';
      PERFORM rk.record_family(fid,me.id,'account.pin_reset','member',c.id);
    ELSE
      UPDATE rk.accounts SET disabled_at=clock_timestamp() WHERE id=acct.id;
      PERFORM rk.record_family(fid,me.id,'account.disable','member',c.id);
    END IF;
    -- Sesi anak berakhir pada penggantian PIN dan penonaktifan. Wali tidak mendapat sesi.
    UPDATE rk.sessions SET revoked_at=clock_timestamp() WHERE account_id=acct.id AND revoked_at IS NULL;
  END IF;
  RETURN rk.child_view(c,me);
END $$;

-- ---------- Pembatasan akun kelolaan dan profil anak pada fungsi keluarga ----------
-- family_action (005) dipertahankan apa adanya sebagai family_action_base. Pembungkus baru menolak
-- tindakan yang tidak boleh dilakukan akun kelolaan dan menolak peran Admin untuk profil anak.
ALTER FUNCTION rk.family_action(uuid,text,uuid,uuid,jsonb) RENAME TO family_action_base;
DO $$
DECLARE r record;
BEGIN
  -- Cabut semua hak eksplisit pada fungsi dasar. Hanya pembungkus yang boleh dipanggil role aplikasi.
  FOR r IN SELECT DISTINCT a.grantee FROM pg_proc p, aclexplode(coalesce(p.proacl,acldefault('f',p.proowner))) a
    WHERE p.oid='rk.family_action_base(uuid,text,uuid,uuid,jsonb)'::regprocedure AND a.grantee<>p.proowner AND a.grantee<>0 LOOP
    EXECUTE format('REVOKE ALL ON FUNCTION rk.family_action_base(uuid,text,uuid,uuid,jsonb) FROM %I',
      (SELECT rolname FROM pg_roles WHERE oid=r.grantee));
  END LOOP;
END $$;
CREATE FUNCTION rk.family_action(sid uuid, op text, fid uuid, target uuid, data jsonb)
RETURNS jsonb LANGUAGE plpgsql SECURITY DEFINER SET search_path=pg_catalog,rk,pg_temp AS $$
DECLARE pid uuid;
BEGIN
  SELECT "profileId" INTO pid FROM rk.auth_state(sid,NULL,NULL);
  IF pid IS NOT NULL AND EXISTS(SELECT FROM rk.accounts WHERE profile_id=pid AND managed)
    AND op NOT IN ('detail','member','draftRead','draftWrite') THEN RETURN '{"error":"denied"}'; END IF;
  IF pid IS NOT NULL AND op='role' AND EXISTS(SELECT FROM rk.members WHERE space_id=fid AND id=target AND child)
    THEN RETURN '{"error":"input"}'; END IF;
  RETURN rk.family_action_base(sid,op,fid,target,data);
END $$;

REVOKE ALL ON FUNCTION rk.is_adult(date,text), rk.age_category(date,text), rk.guardian_active(rk.members,rk.members),
  rk.child_guarded(rk.members), rk.supervised(uuid), rk.child_view(rk.members,rk.members),
  rk.family_action_base(uuid,text,uuid,uuid,jsonb), rk.family_action(uuid,text,uuid,uuid,jsonb),
  rk.child_action(uuid,text,uuid,uuid,jsonb), rk.child_list(uuid,uuid), rk.pin_secret(text), rk.pin_failed(text),
  rk.pin_start(text,text,text,text), rk.pin_self(uuid), rk.pin_change(uuid,text,text) FROM PUBLIC;
