-- TypeORM wraps the migration in a transaction. Existing accounts keep their data.
ALTER TABLE rk.profiles ADD COLUMN onboarding_completed_at timestamptz,
  ADD COLUMN hide_name boolean NOT NULL DEFAULT false;
ALTER TABLE rk.sessions ADD COLUMN csrf_hash text, ADD COLUMN space_selected_at timestamptz;
CREATE INDEX sessions_last_space ON rk.sessions(account_id, space_selected_at DESC)
  WHERE space_selected_at IS NOT NULL;
CREATE INDEX identities_email_lookup ON rk.identities(lower(subject)) WHERE provider='email';

CREATE TABLE rk.email_verifications (
  identity_id uuid PRIMARY KEY REFERENCES rk.identities(id),
  challenge_hash text NOT NULL,
  code_hash text NOT NULL,
  issued_at timestamptz NOT NULL,
  expires_at timestamptz NOT NULL,
  attempts smallint NOT NULL DEFAULT 0 CHECK (attempts BETWEEN 0 AND 5),
  sends timestamptz[] NOT NULL CHECK (cardinality(sends) BETWEEN 1 AND 5),
  consumed_at timestamptz
);
REVOKE ALL ON rk.email_verifications FROM PUBLIC;

-- One writer per normalized address, including when the identity doesn't exist yet.
-- A resend presents the original challenge and never changes the credentials.
CREATE FUNCTION rk.auth_request(mail text, nickname text, digest text, challenge text, code text)
RETURNS boolean LANGUAGE plpgsql SECURITY DEFINER SET search_path=pg_catalog,rk,pg_temp AS $$
DECLARE
  identity rk.identities;
  pending rk.email_verifications;
  pid uuid;
  aid uuid;
  sid uuid;
  recent timestamptz[];
  issued timestamptz;
BEGIN
  PERFORM pg_advisory_xact_lock(hashtextextended(mail, 0));
  issued := clock_timestamp();
  SELECT * INTO identity FROM rk.identities
    WHERE provider='email' AND lower(subject)=mail FOR UPDATE;
  IF NOT FOUND THEN
    IF digest IS NULL THEN RETURN false; END IF;
    INSERT INTO rk.profiles(display_name) VALUES(nickname) RETURNING id INTO pid;
    INSERT INTO rk.accounts(profile_id) VALUES(pid) RETURNING id INTO aid;
    INSERT INTO rk.identities(account_id,provider,subject,secret_hash)
      VALUES(aid,'email',mail,digest) RETURNING * INTO identity;
    INSERT INTO rk.spaces(personal_owner,kind,label)
      VALUES(pid,'personal','Ruang pribadi') RETURNING id INTO sid;
    INSERT INTO rk.members(space_id,profile_id,role) VALUES(sid,pid,'owner');
  ELSE
    IF identity.verified_at IS NOT NULL THEN RETURN false; END IF;
    SELECT * INTO pending FROM rk.email_verifications WHERE identity_id=identity.id FOR UPDATE;
    IF NOT FOUND OR pending.consumed_at IS NOT NULL OR
      pending.issued_at > issued - interval '60 seconds' THEN RETURN false; END IF;
    recent := ARRAY(SELECT t FROM unnest(pending.sends) t WHERE t > issued - interval '1 hour');
    IF cardinality(recent) >= 5 THEN RETURN false; END IF;
    IF digest IS NULL THEN
      IF challenge IS DISTINCT FROM pending.challenge_hash THEN RETURN false; END IF;
    ELSE
      -- A new registration replaces ONLY a pending registration, including its proof.
      UPDATE rk.identities SET secret_hash=digest WHERE id=identity.id;
      UPDATE rk.profiles SET display_name=nickname
        WHERE id=(SELECT profile_id FROM rk.accounts WHERE id=identity.account_id);
    END IF;
  END IF;
  INSERT INTO rk.email_verifications(identity_id,challenge_hash,code_hash,issued_at,expires_at,sends)
    VALUES(identity.id,challenge,code,issued,issued+interval '10 minutes',array_append(recent,issued))
    ON CONFLICT (identity_id) DO UPDATE SET challenge_hash=excluded.challenge_hash,
      code_hash=excluded.code_hash,issued_at=excluded.issued_at,expires_at=excluded.expires_at,
      attempts=0,sends=excluded.sends;
  RETURN true;
END $$;

CREATE FUNCTION rk.auth_password(mail text) RETURNS text LANGUAGE sql STABLE SECURITY DEFINER
SET search_path=pg_catalog,rk,pg_temp AS $$
  SELECT secret_hash FROM rk.identities
  WHERE provider='email' AND lower(subject)=mail AND verified_at IS NOT NULL
$$;

-- Both login and verification check the current identity under the same lock as issuance.
CREATE FUNCTION rk.auth_start(mail text, digest text, challenge text, code text, token text, csrf text)
RETURNS TABLE("sessionId" uuid,"profileId" uuid,"expiresAt" timestamptz)
LANGUAGE plpgsql SECURITY DEFINER SET search_path=pg_catalog,rk,pg_temp AS $$
DECLARE
  identity rk.identities;
  pending rk.email_verifications;
  pid uuid;
BEGIN
  SELECT * INTO identity FROM rk.identities
    WHERE provider='email' AND lower(subject)=mail FOR UPDATE;
  IF NOT FOUND THEN RETURN; END IF;
  SELECT p.id INTO pid FROM rk.accounts a JOIN rk.profiles p ON p.id=a.profile_id
    WHERE a.id=identity.account_id AND a.disabled_at IS NULL AND NOT a.managed
      AND p.deleted_at IS NULL AND p.status='active' FOR SHARE;
  IF NOT FOUND THEN RETURN; END IF;
  IF digest IS NULL THEN
    IF identity.verified_at IS NOT NULL THEN RETURN; END IF;
    SELECT * INTO pending FROM rk.email_verifications WHERE identity_id=identity.id FOR UPDATE;
    IF NOT FOUND OR pending.challenge_hash IS DISTINCT FROM challenge OR pending.attempts>=5
      OR pending.consumed_at IS NOT NULL OR pending.expires_at<=clock_timestamp() THEN RETURN; END IF;
    IF pending.code_hash IS DISTINCT FROM code THEN
      UPDATE rk.email_verifications SET attempts=attempts+1 WHERE identity_id=identity.id;
      RETURN;
    END IF;
    UPDATE rk.email_verifications SET consumed_at=now() WHERE identity_id=identity.id;
    UPDATE rk.identities SET verified_at=now() WHERE id=identity.id;
  ELSIF identity.verified_at IS NULL OR digest IS DISTINCT FROM identity.secret_hash THEN
    RETURN;
  END IF;
  RETURN QUERY INSERT INTO rk.sessions(account_id,token_hash,csrf_hash,expires_at)
    VALUES(identity.account_id,token,csrf,now()+interval '720 hours')
    RETURNING id,pid,expires_at;
END $$;

-- No table privileges for the application. Recheck current status in each operation.
CREATE FUNCTION rk.auth_state(sid uuid, token text, csrf text)
RETURNS TABLE("sessionId" uuid,"profileId" uuid,"expiresAt" timestamptz,"revokedAt" timestamptz,
  "accountDisabledAt" timestamptz,"profileDeletedAt" timestamptz,"profileStatus" text)
LANGUAGE sql STABLE SECURITY DEFINER SET search_path=pg_catalog,rk,pg_temp AS $$
  SELECT s.id,p.id,s.expires_at,s.revoked_at,a.disabled_at,p.deleted_at,p.status
  FROM rk.sessions s JOIN rk.accounts a ON a.id=s.account_id JOIN rk.profiles p ON p.id=a.profile_id
  WHERE ((sid IS NOT NULL AND s.id=sid) OR (sid IS NULL AND s.token_hash=token AND s.csrf_hash=csrf))
    AND s.csrf_hash IS NOT NULL AND s.revoked_at IS NULL AND s.expires_at>now()
    AND a.disabled_at IS NULL AND NOT a.managed AND p.deleted_at IS NULL AND p.status='active'
    AND EXISTS(SELECT FROM rk.identities i WHERE i.account_id=a.id AND i.provider='email' AND i.verified_at IS NOT NULL)
$$;

CREATE FUNCTION rk.auth_rotate(sid uuid, previous text, replacement text)
RETURNS boolean LANGUAGE sql SECURITY DEFINER SET search_path=pg_catalog,rk,pg_temp AS $$
  WITH changed AS (
    UPDATE rk.sessions SET token_hash=coalesce(replacement,previous),
      revoked_at=CASE WHEN replacement IS NULL THEN now() END
    WHERE id=sid AND token_hash=previous AND revoked_at IS NULL AND expires_at>now()
      AND EXISTS(SELECT FROM rk.auth_state(sid,NULL,NULL))
    RETURNING id
  ) SELECT EXISTS(SELECT FROM changed)
$$;

CREATE FUNCTION rk.auth_spaces(sid uuid)
RETURNS TABLE(id uuid, kind text, label text, zone text, created timestamptz, membership uuid)
LANGUAGE sql STABLE SECURITY DEFINER SET search_path=pg_catalog,rk,pg_temp AS $$
  SELECT s.id,s.kind,s.label,s.zone,s.created_at,m.id
  FROM rk.auth_state(sid,NULL,NULL) a JOIN rk.members m ON m.profile_id=a."profileId"
    JOIN rk.spaces s ON s.id=m.space_id
  WHERE s.archived_at IS NULL AND m.left_at IS NULL
    AND (s.kind<>'personal' OR (s.personal_owner=m.profile_id AND m.role='owner'))
    AND EXISTS(SELECT FROM rk.profiles WHERE id=m.profile_id AND onboarding_completed_at IS NOT NULL)
$$;

CREATE FUNCTION rk.auth_choose(sid uuid, target uuid)
RETURNS TABLE(id uuid, kind text, label text, zone text)
LANGUAGE sql SECURITY DEFINER SET search_path=pg_catalog,rk,pg_temp AS $$
  UPDATE rk.sessions s SET last_space_id=target,space_selected_at=clock_timestamp()
    FROM rk.auth_spaces(sid) v WHERE s.id=sid AND v.id=target
    RETURNING v.id,v.kind,v.label,v.zone
$$;

CREATE FUNCTION rk.auth_me(sid uuid) RETURNS jsonb
LANGUAGE sql STABLE SECURITY DEFINER SET search_path=pg_catalog,rk,pg_temp AS $$
  WITH preference AS (
    SELECT last_space_id FROM rk.sessions
    WHERE account_id=(SELECT account_id FROM rk.sessions WHERE id=sid)
      AND space_selected_at IS NOT NULL ORDER BY space_selected_at DESC LIMIT 1
  ), available AS (SELECT * FROM rk.auth_spaces(sid))
  SELECT jsonb_strip_nulls(jsonb_build_object(
    'id',p.id,'displayName',p.display_name,'layout',p.layout,'zone',p.zone,'bornOn',p.born_on,
    'hideName',p.hide_name,'onboardingCompleted',p.onboarding_completed_at IS NOT NULL,
    'activeSpace',(SELECT jsonb_build_object('id',id,'kind',kind,'label',label,'zone',zone)
       FROM available WHERE kind='personal' OR id=(SELECT last_space_id FROM preference)
       ORDER BY (id=(SELECT last_space_id FROM preference)) DESC NULLS LAST LIMIT 1)))
  FROM rk.auth_state(sid,NULL,NULL) a JOIN rk.profiles p ON p.id=a."profileId"
$$;

CREATE FUNCTION rk.auth_onboard(sid uuid,nickname text,birthday date,mode text,tz text,hide boolean)
RETURNS boolean LANGUAGE plpgsql SECURITY DEFINER SET search_path=pg_catalog,rk,pg_temp AS $$
DECLARE pid uuid;
BEGIN
  SELECT "profileId" INTO pid FROM rk.auth_state(sid,NULL,NULL);
  IF pid IS NULL OR birthday IS NULL OR birthday>(now() AT TIME ZONE tz)::date
    OR mode NOT IN ('child','teen','adult','senior') THEN RETURN false; END IF;
  UPDATE rk.profiles SET display_name=nickname,born_on=birthday,layout=mode,zone=tz,
    hide_name=hide,onboarding_completed_at=now()
    WHERE id=pid AND onboarding_completed_at IS NULL AND status='active' AND deleted_at IS NULL;
  IF NOT FOUND THEN RETURN false; END IF;
  UPDATE rk.spaces s SET zone=tz WHERE s.personal_owner=pid AND s.archived_at IS NULL
    AND EXISTS(SELECT FROM rk.members m WHERE m.space_id=s.id AND m.profile_id=pid
      AND m.left_at IS NULL AND m.role='owner');
  IF NOT FOUND THEN RAISE EXCEPTION 'Missing personal space'; END IF;
  RETURN true;
END $$;

REVOKE ALL ON FUNCTION rk.auth_request(text,text,text,text,text), rk.auth_password(text),
  rk.auth_start(text,text,text,text,text,text), rk.auth_state(uuid,text,text),
  rk.auth_rotate(uuid,text,text), rk.auth_me(uuid), rk.auth_spaces(uuid), rk.auth_choose(uuid,uuid),
  rk.auth_onboard(uuid,text,date,text,text,boolean) FROM PUBLIC;
