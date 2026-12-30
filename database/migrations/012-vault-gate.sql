-- Disable the unscoped entry points of 011, including those with default PUBLIC grants.
REVOKE ALL ON ALL FUNCTIONS IN SCHEMA rk FROM PUBLIC;
REVOKE ALL ON rk.vaults,rk.vault_sessions FROM PUBLIC;
ALTER FUNCTION rk.vault_cleanup_on_session_revoke() SECURITY DEFINER;
ALTER FUNCTION rk.vault_cleanup_on_membership_end() SECURITY DEFINER;
CREATE FUNCTION rk.session_account(sid uuid) RETURNS uuid LANGUAGE sql STABLE SECURITY DEFINER
SET search_path=pg_catalog,rk,pg_temp AS $$
 SELECT s.account_id FROM sessions s JOIN auth_state(sid,NULL,NULL) st ON st."sessionId"=s.id
$$;

-- All mutations serialize against session revocation and concurrent rewrap.
CREATE FUNCTION rk.vault_gate(sid uuid,op text,payload jsonb) RETURNS jsonb
LANGUAGE plpgsql SECURITY DEFINER SET search_path=pg_catalog,rk,pg_temp AS $$
DECLARE a accounts; v vaults; w bytea; denied CONSTANT jsonb:='{"error":"denied"}';
BEGIN
 SELECT ac.* INTO a FROM accounts ac JOIN sessions s ON s.account_id=ac.id
 WHERE s.id=sid FOR UPDATE OF ac,s;
 IF NOT FOUND OR a.managed OR NOT EXISTS(SELECT FROM auth_state(sid,NULL,NULL)) THEN RETURN denied; END IF;
 SELECT * INTO v FROM vaults WHERE profile_id=a.profile_id;
 IF op='lock' THEN
   DELETE FROM vault_sessions WHERE session_id=sid;
   RETURN '{}';
 ELSIF op='create' THEN
   IF v.profile_id IS NOT NULL THEN RETURN '{"error":"conflict"}'; END IF;
   IF reauth_until(sid) IS NULL THEN RETURN denied; END IF;
   INSERT INTO vaults(profile_id,salt,wrapped_by_passphrase,wrapped_by_recovery)
    VALUES(a.profile_id,decode(payload->>'salt','hex'),decode(payload->>'pass','hex'),decode(payload->>'recovery','hex'));
   RETURN '{}';
 ELSIF op='read' THEN
   IF v.profile_id IS NULL THEN RETURN '{}'; END IF;
   SELECT wrapped_dek INTO w FROM vault_sessions WHERE session_id=sid AND account_id=a.id AND expires_at>clock_timestamp();
   RETURN jsonb_build_object('keyVersion',v.key_version,'wrapVersion',v.wrap_version,'salt',encode(v.salt,'hex'),
     'pass',encode(v.wrapped_by_passphrase,'hex'),'recovery',encode(v.wrapped_by_recovery,'hex'),'wrapped',encode(w,'hex'));
 END IF;
 IF v.profile_id IS NULL OR v.wrap_version IS DISTINCT FROM (payload->>'version')::int THEN RETURN denied; END IF;
 IF op='rewrap' THEN
   UPDATE vaults SET salt=decode(payload->>'salt','hex'),wrapped_by_passphrase=decode(payload->>'pass','hex'),
     wrap_version=wrap_version+1 WHERE profile_id=a.profile_id;
   PERFORM vault_revoke_account(a.id);
 ELSIF op='open' THEN
   INSERT INTO vault_sessions VALUES(sid,a.id,decode(payload->>'wrapped','hex'),clock_timestamp()+interval '15 minutes')
    ON CONFLICT(session_id) DO UPDATE SET wrapped_dek=excluded.wrapped_dek,expires_at=excluded.expires_at;
 ELSIF op='check' THEN
   UPDATE vault_sessions SET expires_at=clock_timestamp()+interval '15 minutes'
   WHERE session_id=sid AND account_id=a.id AND expires_at>clock_timestamp() AND wrapped_dek=decode(payload->>'wrapped','hex');
   IF NOT FOUND THEN RETURN denied; END IF;
 ELSE RETURN denied;
 END IF;
 RETURN '{}';
END $$;
REVOKE ALL ON FUNCTION rk.vault_gate(uuid,text,jsonb),rk.session_account(uuid) FROM PUBLIC;

-- Keep the historical ACL testable, without returning content or mood, even to the author.
CREATE OR REPLACE FUNCTION rk.read_journal(j uuid) RETURNS TABLE(entry_id uuid,content bytea,mood_value smallint)
LANGUAGE sql STABLE SECURITY DEFINER SET search_path=pg_catalog,rk AS $$
 SELECT x.id,NULL::bytea,NULL::smallint FROM journals x
 WHERE x.id=j AND NOT EXISTS (SELECT FROM accounts WHERE profile_id=x.author_id AND managed) AND x.deleted_at IS NULL AND EXISTS
 (SELECT FROM profiles p WHERE p.id=actor() AND p.status='active' AND p.deleted_at IS NULL)
 AND (x.author_id=actor() OR EXISTS (
 SELECT FROM journal_grants g JOIN spaces s ON s.id=g.space_id
 JOIN members a ON (a.space_id,a.id)=(g.space_id,g.sender_id)
 JOIN members b ON (b.space_id,b.id)=(g.space_id,g.reader_id)
 WHERE g.journal_id=x.id AND g.revoked_at IS NULL AND s.archived_at IS NULL
 AND a.left_at IS NULL AND b.left_at IS NULL AND b.profile_id=actor()
 AND g.space_id=nullif(current_setting('rk.space_id',true),'')::uuid))
$$;
CREATE OR REPLACE FUNCTION rk.read_reflection(j uuid) RETURNS bytea LANGUAGE sql STABLE
SECURITY DEFINER SET search_path=pg_catalog,rk,pg_temp AS $$ SELECT NULL::bytea $$;
