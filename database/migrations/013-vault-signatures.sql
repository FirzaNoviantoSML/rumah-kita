-- Legacy vaults have no verification key. Keep their records sealed and refuse automatic upgrade.
ALTER TABLE rk.vaults ADD COLUMN verification_key text;
CREATE TABLE rk.vault_access (
 session_id uuid PRIMARY KEY REFERENCES rk.sessions(id),
 account_id uuid NOT NULL REFERENCES rk.accounts(id),
 expires_at timestamptz NOT NULL
);
CREATE TABLE rk.vault_challenges (
 nonce uuid PRIMARY KEY,
 session_id uuid NOT NULL REFERENCES rk.sessions(id),
 purpose text NOT NULL,
 version integer NOT NULL,
 expires_at timestamptz NOT NULL
);
CREATE INDEX vault_challenge_session ON rk.vault_challenges(session_id);
REVOKE ALL ON rk.vault_access,rk.vault_challenges FROM PUBLIC;

CREATE OR REPLACE FUNCTION rk.vault_revoke_account(aid uuid) RETURNS integer LANGUAGE plpgsql
SET search_path=pg_catalog,rk,pg_temp AS $$
BEGIN
 DELETE FROM vault_sessions WHERE account_id=aid;
 DELETE FROM vault_access WHERE account_id=aid;
 DELETE FROM vault_challenges WHERE session_id IN (SELECT id FROM sessions WHERE account_id=aid);
 RETURN 0;
END $$;
CREATE OR REPLACE FUNCTION rk.vault_revoke_profile(pid uuid) RETURNS integer LANGUAGE plpgsql
SET search_path=pg_catalog,rk,pg_temp AS $$
BEGIN
 PERFORM vault_revoke_account(id) FROM accounts WHERE profile_id=pid;
 RETURN 0;
END $$;

CREATE OR REPLACE FUNCTION rk.vault_gate(sid uuid,op text,payload jsonb) RETURNS jsonb
LANGUAGE plpgsql SECURITY DEFINER SET search_path=pg_catalog,rk,pg_temp AS $$
DECLARE a accounts; v vaults; denied CONSTANT jsonb:='{"error":"denied"}';
        purpose text:=payload->>'purpose'; nonce_id uuid; current_version integer; deadline timestamptz;
BEGIN
 SELECT ac.* INTO a FROM accounts ac JOIN sessions s ON s.account_id=ac.id
 WHERE s.id=sid FOR UPDATE OF ac,s;
 IF NOT FOUND OR a.managed OR NOT EXISTS(SELECT FROM auth_state(sid,NULL,NULL)) THEN RETURN denied; END IF;
 SELECT * INTO v FROM vaults WHERE profile_id=a.profile_id;
 IF v.profile_id IS NOT NULL AND v.verification_key IS NULL THEN RETURN denied; END IF;
 current_version:=coalesce(v.wrap_version,0);
 IF op='lock' THEN
   DELETE FROM vault_access WHERE session_id=sid;
   DELETE FROM vault_challenges WHERE session_id=sid;
   RETURN '{}';
 ELSIF op='read' THEN
   SELECT expires_at INTO deadline FROM vault_challenges WHERE session_id=sid
     AND nonce=(payload->>'challenge')::uuid AND vault_challenges.purpose=payload->>'purpose'
     AND vault_challenges.version=current_version AND expires_at>clock_timestamp();
   IF NOT FOUND THEN RETURN denied; END IF;
   RETURN jsonb_build_object('publicKey',v.verification_key,'wrapVersion',current_version,
     'keyVersion',coalesce(v.key_version,1),'expiresAt',deadline);
 ELSIF op='challenge' THEN
   IF purpose NOT IN ('create','open','rotate','check','fixture-write','fixture-read') THEN RETURN denied; END IF;
   DELETE FROM vault_challenges WHERE session_id=sid AND expires_at<=clock_timestamp();
   nonce_id:=gen_random_uuid();
   deadline:=clock_timestamp()+interval '60 seconds';
   INSERT INTO vault_challenges VALUES(nonce_id,sid,purpose,current_version,deadline);
   RETURN jsonb_strip_nulls(jsonb_build_object('challenge',nonce_id,'sessionId',sid,'profileId',a.profile_id,'purpose',purpose,
     'expiresAt',deadline,'exists',v.profile_id IS NOT NULL,'keyVersion',coalesce(v.key_version,1),'wrapVersion',current_version,
     'publicKey',v.verification_key,'salt',encode(v.salt,'hex'),'pass',encode(v.wrapped_by_passphrase,'hex'),
     'recovery',encode(v.wrapped_by_recovery,'hex')));
 END IF;
 IF op NOT IN ('create','open','rotate','check','fixture-write','fixture-read') THEN RETURN denied; END IF;
 IF op='create' AND v.profile_id IS NOT NULL THEN RETURN '{"error":"conflict"}'; END IF;
 DELETE FROM vault_challenges WHERE session_id=sid AND nonce=(payload->>'challenge')::uuid
   AND vault_challenges.purpose=op AND vault_challenges.version=current_version AND expires_at>clock_timestamp();
 IF NOT FOUND OR current_version IS DISTINCT FROM (payload->>'wrapVersion')::int THEN RETURN denied; END IF;
 IF op='create' THEN
   IF reauth_until(sid) IS NULL THEN RETURN denied; END IF;
   INSERT INTO vaults(profile_id,salt,wrapped_by_passphrase,wrapped_by_recovery,verification_key)
   VALUES(a.profile_id,decode(payload->>'salt','hex'),decode(payload->>'pass','hex'),
     decode(payload->>'recovery','hex'),payload->>'publicKey');
 ELSIF v.profile_id IS NULL THEN RETURN denied;
 ELSIF op='rotate' THEN
   UPDATE vaults SET salt=decode(payload->>'salt','hex'),wrapped_by_passphrase=decode(payload->>'pass','hex'),
     wrapped_by_recovery=decode(payload->>'recovery','hex'),wrap_version=wrap_version+1
   WHERE profile_id=a.profile_id;
   PERFORM vault_revoke_account(a.id);
 ELSIF op='open' THEN
   INSERT INTO vault_access VALUES(sid,a.id,clock_timestamp()+interval '15 minutes')
    ON CONFLICT(session_id) DO UPDATE SET expires_at=excluded.expires_at;
 ELSE
   UPDATE vault_access SET expires_at=clock_timestamp()+interval '15 minutes'
    WHERE session_id=sid AND account_id=a.id AND expires_at>clock_timestamp();
   IF NOT FOUND THEN RETURN denied; END IF;
 END IF;
 RETURN '{}';
END $$;
REVOKE ALL ON FUNCTION rk.vault_gate(uuid,text,jsonb) FROM PUBLIC;
