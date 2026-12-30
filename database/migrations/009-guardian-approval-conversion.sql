-- Finalisasi Sprint 05: persetujuan wali dua pihak (D-34), kategori usia (D-37) dan konversi akun kelolaan
-- ke akun mandiri (D-36). TypeORM membungkus berkas ini dalam satu transaksi. Migrasi 001-008 tidak diubah.
-- Tidak ada tabel baru. Konversi memakai identities, email_verifications, accounts dan sessions yang sudah ada.

-- ---------- Wali: pengajuan dan persetujuan oleh pihak berbeda ----------
ALTER TABLE rk.guardians ADD COLUMN requested_by uuid, ADD COLUMN requested_at timestamptz NOT NULL DEFAULT clock_timestamp();
-- Semua baris lama dianggap diajukan oleh calonnya sendiri. Persetujuan oleh diri sendiri tidak sah dan dikembalikan
-- ke status menunggu, sehingga tidak ada hak yang tersisa dari tafsiran lama.
UPDATE rk.guardians SET requested_by=guardian_id;
UPDATE rk.guardians SET verified_at=NULL,verified_by=NULL WHERE verified_by=guardian_id;
ALTER TABLE rk.guardians ALTER COLUMN requested_by SET NOT NULL,
  ADD CONSTRAINT guardians_requested_by_fk FOREIGN KEY (space_id,requested_by) REFERENCES rk.members (space_id,id),
  ADD CONSTRAINT guardians_two_party CHECK (verified_by IS NULL OR (verified_by<>requested_by AND verified_by<>guardian_id));

-- ---------- Usia ----------
-- D-37: child 0-12, teen 13-17, adult 18-59, elderly 60+. Rumus sama dengan is_adult.
CREATE OR REPLACE FUNCTION rk.age_category(born date, tz text) RETURNS text LANGUAGE sql
SET search_path=pg_catalog,rk,pg_temp AS $$
  SELECT CASE WHEN born IS NULL THEN 'unknown'
    WHEN born<=(d-interval '60 years')::date THEN 'elderly'
    WHEN born<=(d-interval '18 years')::date THEN 'adult'
    WHEN born<=(d-interval '13 years')::date THEN 'teen' ELSE 'child' END
  FROM (SELECT (clock_timestamp() AT TIME ZONE tz)::date AS d) today
$$;

-- Calon wali: anggota aktif, bukan anak, dewasa menurut tanggal lahir dan memakai akun mandiri aktif.
CREATE FUNCTION rk.can_guard(m rk.members) RETURNS boolean LANGUAGE sql
SET search_path=pg_catalog,rk,pg_temp AS $$
  SELECT m.left_at IS NULL AND NOT m.child AND EXISTS(
    SELECT FROM rk.profiles p JOIN rk.accounts a ON a.profile_id=p.id
    WHERE p.id=m.profile_id AND p.status='active' AND p.deleted_at IS NULL AND rk.is_adult(p.born_on,p.zone)
      AND NOT a.managed AND a.disabled_at IS NULL)
$$;

-- ---------- Konversi akun kelolaan ke mandiri ----------
-- Email yang menunggu disimpan dengan subjek 'pending:<email>' agar pendaftaran biasa (auth_request) tidak pernah
-- menyentuh identitas ini. Subjek diganti menjadi email asli hanya saat konversi selesai.
CREATE FUNCTION rk.finish_conversion(aid uuid) RETURNS boolean LANGUAGE plpgsql
SET search_path=pg_catalog,rk,pg_temp AS $$
DECLARE ident rk.identities; m rk.members;
BEGIN
  SELECT * INTO ident FROM rk.identities WHERE account_id=aid AND provider='email' AND verified_at IS NOT NULL
    AND subject LIKE 'pending:%' FOR UPDATE;
  IF NOT FOUND THEN RETURN false; END IF;
  BEGIN
    UPDATE rk.identities SET subject=substr(subject,9) WHERE id=ident.id;
  EXCEPTION WHEN unique_violation THEN RETURN false; END;
  UPDATE rk.accounts SET managed=false WHERE id=aid AND managed;
  -- PIN lama dicabut dan semua sesi berakhir. Wali tidak punya jalur untuk mengatur ulang kredensial mandiri.
  DELETE FROM rk.identities WHERE account_id=aid AND provider='username';
  UPDATE rk.sessions SET revoked_at=clock_timestamp() WHERE account_id=aid AND revoked_at IS NULL;
  FOR m IN SELECT x.* FROM rk.members x JOIN rk.accounts a ON a.profile_id=x.profile_id JOIN rk.spaces s ON s.id=x.space_id
    WHERE a.id=aid AND x.left_at IS NULL AND s.kind<>'personal' LOOP
    PERFORM rk.record_family(m.space_id,m.id,'account.convert','member',m.id);
  END LOOP;
  RETURN true;
END $$;

-- Hasil: send, taken (alamat sudah dipakai, API menjawab sama), age, denied, pin.
CREATE FUNCTION rk.conversion_request(sid uuid, mail text, digest text, challenge text, code text, pin_hash text)
RETURNS text LANGUAGE plpgsql SECURITY DEFINER SET search_path=pg_catalog,rk,pg_temp AS $$
DECLARE pid uuid; acct rk.accounts; prof rk.profiles; ident rk.identities; issued timestamptz:=clock_timestamp(); grp text;
BEGIN
  SELECT "profileId" INTO pid FROM rk.auth_state(sid,NULL,NULL);
  IF pid IS NULL THEN RETURN 'denied'; END IF;
  SELECT * INTO acct FROM rk.accounts WHERE profile_id=pid AND managed AND disabled_at IS NULL FOR UPDATE;
  IF NOT FOUND THEN RETURN 'denied'; END IF;
  PERFORM pg_advisory_xact_lock(hashtextextended(mail,0));
  SELECT * INTO prof FROM rk.profiles WHERE id=pid;
  grp:=rk.age_category(prof.born_on,prof.zone);
  -- Tanggal lahir tidak diketahui dan usia 0-12 tidak dapat dikonversi.
  IF grp NOT IN ('teen','adult','elderly') THEN RETURN 'age'; END IF;
  IF NOT EXISTS(SELECT FROM rk.identities WHERE account_id=acct.id AND provider='username' AND secret_hash=pin_hash) THEN
    RETURN 'pin'; END IF;
  IF mail !~ '^[^\s@:]+@[^\s@:]+\.[^\s@:]+$' OR digest !~ '^scrypt\$131072\$8\$1\$[a-f0-9]{32}\$[a-f0-9]{128}$' THEN
    RETURN 'denied'; END IF;
  -- Alamat yang sudah terdaftar tidak pernah digabung. Jawabannya sama dengan yang berhasil.
  IF EXISTS(SELECT FROM rk.identities WHERE provider='email' AND lower(subject)=mail) THEN RETURN 'taken'; END IF;
  -- Satu permintaan menunggu per akun. Permintaan baru menggantikan yang lama.
  DELETE FROM rk.email_verifications WHERE identity_id IN
    (SELECT id FROM rk.identities WHERE account_id=acct.id AND provider='email' AND subject LIKE 'pending:%');
  DELETE FROM rk.identities WHERE account_id=acct.id AND provider='email' AND subject LIKE 'pending:%';
  BEGIN
    INSERT INTO rk.identities(account_id,provider,subject,secret_hash) VALUES(acct.id,'email','pending:'||mail,digest)
      RETURNING * INTO ident;
  EXCEPTION WHEN unique_violation THEN RETURN 'taken'; END;
  INSERT INTO rk.email_verifications(identity_id,challenge_hash,code_hash,issued_at,expires_at,sends)
    VALUES(ident.id,challenge,code,issued,issued+interval '10 minutes',ARRAY[issued]);
  RETURN 'send';
END $$;

-- Hasil: completed, awaiting (menunggu persetujuan wali), invalid, taken.
CREATE FUNCTION rk.conversion_verify(sid uuid, mail text, challenge text, code text) RETURNS text
LANGUAGE plpgsql SECURITY DEFINER SET search_path=pg_catalog,rk,pg_temp AS $$
DECLARE pid uuid; acct rk.accounts; prof rk.profiles; ident rk.identities; pending rk.email_verifications; grp text;
BEGIN
  SELECT "profileId" INTO pid FROM rk.auth_state(sid,NULL,NULL);
  IF pid IS NULL THEN RETURN 'invalid'; END IF;
  SELECT * INTO acct FROM rk.accounts WHERE profile_id=pid AND managed AND disabled_at IS NULL FOR UPDATE;
  IF NOT FOUND THEN RETURN 'invalid'; END IF;
  SELECT * INTO prof FROM rk.profiles WHERE id=pid;
  grp:=rk.age_category(prof.born_on,prof.zone);
  IF grp NOT IN ('teen','adult','elderly') THEN RETURN 'invalid'; END IF;
  SELECT * INTO ident FROM rk.identities WHERE account_id=acct.id AND provider='email' AND subject='pending:'||mail
    AND verified_at IS NULL FOR UPDATE;
  IF NOT FOUND THEN RETURN 'invalid'; END IF;
  SELECT * INTO pending FROM rk.email_verifications WHERE identity_id=ident.id FOR UPDATE;
  IF NOT FOUND OR pending.challenge_hash IS DISTINCT FROM challenge OR pending.attempts>=5
    OR pending.consumed_at IS NOT NULL OR pending.expires_at<=clock_timestamp() THEN RETURN 'invalid'; END IF;
  IF pending.code_hash IS DISTINCT FROM code THEN
    UPDATE rk.email_verifications SET attempts=attempts+1 WHERE identity_id=ident.id;
    RETURN 'invalid';
  END IF;
  UPDATE rk.email_verifications SET consumed_at=clock_timestamp() WHERE identity_id=ident.id;
  UPDATE rk.identities SET verified_at=clock_timestamp() WHERE id=ident.id;
  -- 18 tahun ke atas: tanpa persetujuan wali. 13-17: menunggu wali sah.
  IF grp='teen' THEN RETURN 'awaiting'; END IF;
  IF NOT rk.finish_conversion(acct.id) THEN RETURN 'taken'; END IF;
  RETURN 'completed';
END $$;

-- ---------- Tampilan dan tindakan anak ----------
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
    'ageCategory',rk.age_category(p.born_on,p.zone),
    'accountKind',CASE WHEN ac.managed THEN 'managed' ELSE 'independent' END,
    'pinChangeRequired',CASE WHEN ac.managed THEN
      (SELECT i.pin_change_required FROM rk.identities i WHERE i.account_id=ac.id AND i.provider='username') END,
    'conversionStatus',CASE WHEN ac.managed THEN
      (SELECT CASE WHEN i.verified_at IS NULL THEN 'awaitingEmail' ELSE 'awaitingGuardian' END
       FROM rk.identities i WHERE i.account_id=ac.id AND i.provider='email' AND i.subject LIKE 'pending:%') END,
    'activeSpace',(SELECT jsonb_build_object('id',id,'kind',kind,'label',label,'zone',zone)
       FROM available WHERE kind='personal' OR id=(SELECT last_space_id FROM preference)
       ORDER BY (id=(SELECT last_space_id FROM preference)) DESC NULLS LAST LIMIT 1)))
  FROM rk.auth_state(sid,NULL,NULL) a JOIN rk.profiles p ON p.id=a."profileId"
    JOIN rk.accounts ac ON ac.profile_id=p.id
$$;

CREATE OR REPLACE FUNCTION rk.child_view(c rk.members, viewer rk.members) RETURNS jsonb
LANGUAGE plpgsql SET search_path=pg_catalog,rk,pg_temp AS $$
DECLARE p rk.profiles; acct rk.accounts; ident rk.identities; pend rk.identities; manager boolean; mine boolean;
  minor boolean; independent boolean; grp text; conv text:='none'; perms jsonb:='["view"]'; result jsonb;
BEGIN
  SELECT * INTO p FROM rk.profiles WHERE id=c.profile_id;
  SELECT * INTO acct FROM rk.accounts WHERE profile_id=p.id;
  manager:=viewer.role IN ('owner','admin');
  mine:=rk.guardian_active(viewer,c);
  minor:=NOT rk.is_adult(p.born_on,p.zone);
  grp:=rk.age_category(p.born_on,p.zone);
  independent:=acct.id IS NOT NULL AND NOT acct.managed;
  IF acct.id IS NOT NULL AND acct.managed AND acct.disabled_at IS NULL THEN
    SELECT * INTO pend FROM rk.identities WHERE account_id=acct.id AND provider='email' AND subject LIKE 'pending:%';
    IF FOUND THEN conv:=CASE WHEN pend.verified_at IS NULL THEN 'awaitingEmail' ELSE 'awaitingGuardian' END; END IF;
  END IF;
  -- Setelah menjadi akun mandiri, profil dikelola pemiliknya. Wali dan pengelola hanya melihat.
  IF minor AND NOT independent AND (manager OR mine) THEN perms:=perms||'["editName"]'; END IF;
  IF manager THEN perms:=perms||'["guardians"]'; END IF;
  IF mine AND minor AND NOT independent THEN perms:=perms||'["editBirthDate","account"]'; END IF;
  IF mine AND grp='teen' AND conv='awaitingGuardian' THEN perms:=perms||'["conversion"]'; END IF;
  result:=jsonb_build_object('id',c.id,'displayName',p.display_name,'layout',p.layout,
    'ageCategory',grp,'supervised',rk.child_guarded(c),'permissions',perms,
    'accountState',CASE WHEN acct.id IS NULL THEN 'profileOnly' WHEN NOT acct.managed THEN 'independent'
      WHEN acct.disabled_at IS NULL THEN 'managed' ELSE 'profileOnly' END);
  IF manager OR mine THEN
    result:=result||jsonb_build_object('conversion',conv,'guardians',coalesce((SELECT jsonb_agg(
      jsonb_build_object('id',g.id,'displayName',gp.display_name,
        'status',CASE WHEN x.verified_at IS NULL THEN 'pending' ELSE 'verified' END,
        'requestedBy',rp.display_name,
        'canApprove',x.verified_at IS NULL AND manager AND minor AND viewer.id<>x.requested_by AND viewer.id<>x.guardian_id)
        || jsonb_strip_nulls(jsonb_build_object('verifiedAt',x.verified_at)) ORDER BY x.requested_at)
      FROM rk.guardians x JOIN rk.members g ON g.space_id=x.space_id AND g.id=x.guardian_id
        JOIN rk.profiles gp ON gp.id=g.profile_id
        JOIN rk.members r ON r.space_id=x.space_id AND r.id=x.requested_by JOIN rk.profiles rp ON rp.id=r.profile_id
      WHERE x.space_id=c.space_id AND x.child_id=c.id AND x.ended_at IS NULL AND g.left_at IS NULL
        AND (manager OR (x.verified_at IS NOT NULL AND rk.guardian_active(g,c)))),'[]'::jsonb));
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

CREATE OR REPLACE FUNCTION rk.child_action(sid uuid, op text, fid uuid, target uuid, data jsonb)
RETURNS jsonb LANGUAGE plpgsql SECURITY DEFINER SET search_path=pg_catalog,rk,pg_temp AS $$
DECLARE
  pid uuid; f rk.spaces; me rk.members; c rk.members; gm rk.members; cp rk.profiles; acct rk.accounts; gr rk.guardians;
  pend rk.identities; manager boolean; own boolean; mine boolean; minor boolean; born date; nm text; uname text;
  digest text; layout text; grp text;
  missing CONSTANT jsonb:='{"error":"missing"}'; denied CONSTANT jsonb:='{"error":"denied"}';
  conflict CONSTANT jsonb:='{"error":"conflict"}'; invalid CONSTANT jsonb:='{"error":"input"}';
  verify CONSTANT jsonb:='{"error":"reauth"}';
BEGIN
  SELECT "profileId" INTO pid FROM rk.auth_state(sid,NULL,NULL);
  IF pid IS NULL THEN RETURN '{"error":"session"}'; END IF;
  IF NOT EXISTS(SELECT FROM rk.accounts a JOIN rk.profiles p ON p.id=a.profile_id
    WHERE a.profile_id=pid AND NOT a.managed AND p.onboarding_completed_at IS NOT NULL) THEN RETURN denied; END IF;
  IF op NOT IN ('create','detail','update','guard','approveGuard','unguard','activate','resetPin','disable','decideConversion')
    THEN RETURN invalid; END IF;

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
    IF data->>'layout' IS NOT NULL AND data->>'layout' NOT IN ('child','teen','adult','senior') THEN RETURN invalid; END IF;
    BEGIN born:=(data->>'bornOn')::date; EXCEPTION WHEN others THEN RETURN invalid; END;
    IF born IS NOT NULL AND (born>(clock_timestamp() AT TIME ZONE f.zone)::date OR rk.is_adult(born,f.zone)) THEN
      RETURN invalid; END IF;
    grp:=rk.age_category(born,f.zone);
    -- Tanggal lahir tidak diketahui memakai tampilan umum. Tampilan tidak mengubah izin (D-37).
    layout:=coalesce(data->>'layout',CASE grp WHEN 'child' THEN 'child' WHEN 'teen' THEN 'teen' ELSE 'adult' END);
    INSERT INTO rk.profiles(display_name,born_on,layout,zone) VALUES(nm,born,layout,f.zone) RETURNING id INTO cp.id;
    INSERT INTO rk.members(space_id,profile_id,role,child) VALUES(fid,cp.id,'member',true) RETURNING * INTO c;
    PERFORM rk.record_family(fid,me.id,'child.create','member',c.id);
    RETURN rk.child_view(c,me);
  END IF;

  SELECT * INTO c FROM rk.members WHERE space_id=fid AND id=target AND left_at IS NULL AND child;
  IF NOT FOUND THEN RETURN missing; END IF;
  mine:=rk.guardian_active(me,c);
  IF NOT manager AND NOT mine THEN RETURN missing; END IF;
  SELECT * INTO cp FROM rk.profiles WHERE id=c.profile_id AND status='active' AND deleted_at IS NULL FOR UPDATE;
  IF NOT FOUND THEN RETURN missing; END IF;
  minor:=NOT rk.is_adult(cp.born_on,cp.zone);
  grp:=rk.age_category(cp.born_on,cp.zone);
  IF op='detail' THEN RETURN rk.child_view(c,me); END IF;
  SELECT * INTO acct FROM rk.accounts WHERE profile_id=cp.id;

  IF op='update' THEN
    IF NOT minor OR NOT (manager OR mine) OR (acct.id IS NOT NULL AND NOT acct.managed) THEN RETURN denied; END IF;
    IF data ? 'displayName' THEN
      nm:=btrim(data->>'displayName');
      IF length(nm) NOT BETWEEN 1 AND 100 OR nm ~ '[\x00-\x1F\x7F]' THEN RETURN invalid; END IF;
      UPDATE rk.profiles SET display_name=nm WHERE id=cp.id;
    END IF;
    IF data ? 'layout' THEN
      IF data->>'layout' NOT IN ('child','teen','adult','senior') THEN RETURN invalid; END IF;
      UPDATE rk.profiles SET layout=data->>'layout' WHERE id=cp.id;
    END IF;
    IF data ? 'bornOn' THEN
      IF NOT mine THEN RETURN denied; END IF;
      BEGIN born:=(data->>'bornOn')::date; EXCEPTION WHEN others THEN RETURN invalid; END;
      IF born IS NULL OR born>(clock_timestamp() AT TIME ZONE cp.zone)::date OR rk.is_adult(born,cp.zone) THEN
        RETURN invalid; END IF;
      UPDATE rk.profiles SET born_on=born WHERE id=cp.id;
    END IF;
    PERFORM rk.record_family(fid,me.id,'child.update','member',c.id);
    RETURN rk.child_view(c,me);
  END IF;

  IF op IN ('guard','approveGuard','unguard') THEN
    IF NOT manager THEN RETURN denied; END IF;
    IF reauth_until(sid) IS NULL THEN RETURN verify; END IF;
    SELECT * INTO gm FROM rk.members WHERE space_id=fid AND left_at IS NULL AND NOT child AND id=(data->>'guardianId')::uuid;
    IF NOT FOUND THEN RETURN missing; END IF;
    SELECT * INTO gr FROM rk.guardians WHERE space_id=fid AND guardian_id=gm.id AND child_id=c.id AND ended_at IS NULL;
    IF op='guard' THEN
      -- Pengajuan boleh oleh Owner atau Admin, juga untuk dirinya. Persetujuan harus oleh pihak lain (approveGuard).
      IF data->>'confirmed' IS DISTINCT FROM 'true' OR coalesce(data->>'setsAge','false')<>'false' THEN RETURN invalid; END IF;
      IF NOT minor OR NOT rk.can_guard(gm) THEN RETURN invalid; END IF;
      IF gr.id IS NULL THEN
        INSERT INTO rk.guardians(space_id,space_kind,guardian_id,child_id,requested_by) VALUES(fid,f.kind,gm.id,c.id,me.id);
        PERFORM rk.record_family(fid,me.id,'guardian.request','member',c.id);
      END IF;
    ELSIF op='approveGuard' THEN
      IF data->>'confirmed' IS DISTINCT FROM 'true' THEN RETURN invalid; END IF;
      IF gr.id IS NULL THEN RETURN missing; END IF;
      IF gr.verified_at IS NOT NULL THEN RETURN '{}'; END IF;
      -- Dua pihak: penyetuju bukan pengaju dan bukan calon wali. Constraint database menjaga hal yang sama.
      IF me.id=gr.requested_by OR me.id=gm.id THEN RETURN denied; END IF;
      IF NOT minor OR NOT rk.can_guard(gm) THEN RETURN invalid; END IF;
      UPDATE rk.guardians SET verified_at=clock_timestamp(),verified_by=me.id WHERE space_id=fid AND id=gr.id;
      PERFORM rk.record_family(fid,me.id,'guardian.verify','member',c.id);
    ELSE
      IF gr.id IS NULL THEN RETURN missing; END IF;
      IF gm.role='owner' AND NOT own THEN RETURN denied; END IF;
      UPDATE rk.guardians SET ended_at=clock_timestamp() WHERE space_id=fid AND id=gr.id;
      PERFORM rk.record_family(fid,me.id,CASE WHEN gr.verified_at IS NULL THEN 'guardian.cancel' ELSE 'guardian.end' END,'member',c.id);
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
        UPDATE rk.identities SET subject=uname,secret_hash=digest,pin_change_required=true,pin_failures=0,
          pin_locked_until=NULL,pin_changed_at=clock_timestamp() WHERE account_id=acct.id AND provider='username';
        UPDATE rk.accounts SET disabled_at=NULL WHERE id=acct.id;
      ELSE
        RETURN conflict;
      END IF;
    EXCEPTION WHEN unique_violation THEN RETURN '{"error":"taken"}'; END;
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
    ELSIF op='decideConversion' THEN
      -- Persetujuan wali hanya untuk 13-17 tahun dan hanya setelah email anak terverifikasi.
      SELECT * INTO pend FROM rk.identities WHERE account_id=acct.id AND provider='email' AND subject LIKE 'pending:%'
        AND verified_at IS NOT NULL FOR UPDATE;
      IF NOT FOUND THEN RETURN missing; END IF;
      IF grp<>'teen' THEN RETURN invalid; END IF;
      IF data->>'decision'='approve' THEN
        IF NOT rk.finish_conversion(acct.id) THEN RETURN '{"error":"taken"}'; END IF;
        PERFORM rk.record_family(fid,me.id,'conversion.approve','member',c.id);
      ELSIF data->>'decision'='reject' THEN
        DELETE FROM rk.email_verifications WHERE identity_id=pend.id;
        DELETE FROM rk.identities WHERE id=pend.id;
        PERFORM rk.record_family(fid,me.id,'conversion.reject','member',c.id);
      ELSE RETURN invalid; END IF;
      RETURN rk.child_view(c,me);
    ELSE
      UPDATE rk.accounts SET disabled_at=clock_timestamp() WHERE id=acct.id;
      PERFORM rk.record_family(fid,me.id,'account.disable','member',c.id);
    END IF;
    UPDATE rk.sessions SET revoked_at=clock_timestamp() WHERE account_id=acct.id AND revoked_at IS NULL;
  END IF;
  RETURN rk.child_view(c,me);
END $$;

REVOKE ALL ON FUNCTION rk.can_guard(rk.members), rk.finish_conversion(uuid),
  rk.conversion_request(uuid,text,text,text,text,text), rk.conversion_verify(uuid,text,text,text) FROM PUBLIC;
