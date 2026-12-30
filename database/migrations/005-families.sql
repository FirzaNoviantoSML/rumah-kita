-- TypeORM owns the transaction. Preserve completed attempts, including on the same invitation.
ALTER TABLE rk.join_requests
  DROP CONSTRAINT join_requests_space_id_invite_id_applicant_id_key,
  DROP CONSTRAINT join_requests_status_check,
  ADD CHECK (status IN ('pending','approved','rejected','cancelled','expired'));
ALTER TABLE rk.spaces ADD COLUMN emblem text NOT NULL DEFAULT 'home'
  CHECK (emblem IN ('home','leaf','sun','heart'));

-- Keep the latest usable invitation on upgrade. Never erase attempts.
WITH ranked AS (
  SELECT space_id,id,row_number() OVER (PARTITION BY space_id ORDER BY created_at DESC,id) AS n
  FROM rk.invites WHERE revoked_at IS NULL AND expires_at>now()
)
UPDATE rk.invites i SET revoked_at=now()
WHERE revoked_at IS NULL AND (expires_at<=now() OR EXISTS (
  SELECT FROM ranked WHERE space_id=i.space_id AND id=i.id AND n>1)
  OR EXISTS (SELECT FROM rk.spaces WHERE id=i.space_id AND archived_at IS NOT NULL));
UPDATE rk.join_requests j SET status=CASE WHEN i.expires_at<=now() THEN 'expired' ELSE 'cancelled' END,decided_at=now()
FROM rk.invites i WHERE j.status='pending' AND i.space_id=j.space_id AND i.id=j.invite_id AND i.revoked_at IS NOT NULL;
CREATE UNIQUE INDEX invites_one_current ON rk.invites(space_id) WHERE revoked_at IS NULL;

CREATE TABLE rk.ownership_transfers (
  space_id uuid NOT NULL REFERENCES rk.spaces(id),
  id uuid NOT NULL DEFAULT gen_random_uuid(),
  owner_id uuid NOT NULL, successor_id uuid NOT NULL,
  created_at timestamptz NOT NULL DEFAULT clock_timestamp(),
  expires_at timestamptz NOT NULL DEFAULT clock_timestamp()+interval '24 hours',
  status text NOT NULL DEFAULT 'pending' CHECK (status IN ('pending','accepted','rejected','cancelled','expired')),
  decided_at timestamptz,
  PRIMARY KEY(space_id,id),
  FOREIGN KEY(space_id,owner_id) REFERENCES rk.members(space_id,id),
  FOREIGN KEY(space_id,successor_id) REFERENCES rk.members(space_id,id),
  CHECK(owner_id<>successor_id AND expires_at>created_at)
);
CREATE UNIQUE INDEX transfer_pending ON rk.ownership_transfers(space_id) WHERE status='pending';

CREATE TABLE rk.drafts (
  space_id uuid NOT NULL, member_id uuid NOT NULL, draft_key text NOT NULL CHECK (draft_key ~ '^[a-z][a-z0-9-]{0,63}$'),
  content text NOT NULL CHECK (length(content)<=10000),
  revision uuid NOT NULL DEFAULT gen_random_uuid(),
  updated_at timestamptz NOT NULL DEFAULT clock_timestamp(),
  PRIMARY KEY(space_id,member_id,draft_key),
  FOREIGN KEY(space_id,member_id) REFERENCES rk.members(space_id,id)
);
REVOKE ALL ON rk.drafts,rk.ownership_transfers FROM PUBLIC;

-- ix_members_6 provides the upper bound. Check the lower bound only at commit,
-- so an atomic swap can demote before promoting, and a new space can precede its Owner.
DO $$ BEGIN
  IF EXISTS(SELECT FROM rk.spaces s WHERE kind<>'personal' AND archived_at IS NULL
      AND NOT EXISTS(SELECT FROM rk.members WHERE space_id=s.id AND role='owner' AND left_at IS NULL))
    THEN RAISE EXCEPTION 'Review existing ownerless families before migration'; END IF;
END $$;
CREATE FUNCTION rk.require_family_owner() RETURNS trigger LANGUAGE plpgsql
SET search_path=pg_catalog,rk,pg_temp AS $$
DECLARE fid uuid;
BEGIN
  IF TG_TABLE_NAME='spaces' THEN fid:=NEW.id;
  ELSE fid:=OLD.space_id; END IF;
  IF EXISTS(SELECT FROM spaces WHERE id=fid AND kind<>'personal' AND archived_at IS NULL)
    AND NOT EXISTS(SELECT FROM members WHERE space_id=fid AND left_at IS NULL AND role='owner')
    THEN RAISE EXCEPTION 'Family owner required' USING ERRCODE='23514'; END IF;
  RETURN NULL;
END $$;
CREATE CONSTRAINT TRIGGER family_created AFTER INSERT OR UPDATE ON rk.spaces
  DEFERRABLE INITIALLY DEFERRED FOR EACH ROW EXECUTE FUNCTION rk.require_family_owner();
CREATE CONSTRAINT TRIGGER family_owner_changed AFTER UPDATE OR DELETE ON rk.members
  DEFERRABLE INITIALLY DEFERRED FOR EACH ROW WHEN (OLD.role='owner' AND OLD.left_at IS NULL)
  EXECUTE FUNCTION rk.require_family_owner();

-- Private helpers run with the caller's privileges and are not granted to the login.
CREATE FUNCTION rk.record_family(fid uuid, actor uuid, event_name text, subject text, target uuid)
RETURNS void LANGUAGE sql SET search_path=pg_catalog,rk,pg_temp AS $$
  INSERT INTO audit_log(space_id,actor_id,action,object_type,object_id,outcome)
    VALUES(fid,actor,event_name,subject,target,'ok')
$$;
CREATE FUNCTION rk.family_member(m rk.members, viewer text, tz text)
RETURNS jsonb LANGUAGE sql STABLE SET search_path=pg_catalog,rk,pg_temp AS $$
  SELECT jsonb_build_object('id',m.id,'displayName',p.display_name)
    || CASE WHEN viewer IN ('owner','admin') THEN jsonb_build_object('role',m.role) ELSE '{}'::jsonb END
    || CASE WHEN viewer='owner' THEN jsonb_build_object('eligible',
      m.role<>'owner' AND p.status='active' AND p.deleted_at IS NULL AND p.born_on IS NOT NULL
      AND p.born_on<=((clock_timestamp() AT TIME ZONE tz)::date-interval '18 years')::date
      AND EXISTS(SELECT FROM accounts a WHERE a.profile_id=p.id AND NOT a.managed AND a.disabled_at IS NULL))
      ELSE '{}'::jsonb END
    FROM profiles p WHERE p.id=m.profile_id
$$;
CREATE FUNCTION rk.end_membership(m rk.members) RETURNS void LANGUAGE plpgsql
SET search_path=pg_catalog,rk,pg_temp AS $$
BEGIN
  UPDATE members SET left_at=clock_timestamp() WHERE space_id=m.space_id AND id=m.id AND left_at IS NULL;
  UPDATE guardians SET ended_at=clock_timestamp() WHERE space_id=m.space_id AND ended_at IS NULL
    AND (guardian_id=m.id OR child_id=m.id);
  UPDATE ownership_transfers SET status='cancelled',decided_at=clock_timestamp()
    WHERE space_id=m.space_id AND successor_id=m.id AND status='pending';
  UPDATE sessions SET last_space_id=NULL WHERE last_space_id=m.space_id
    AND account_id=(SELECT id FROM accounts WHERE profile_id=m.profile_id);
END $$;
CREATE FUNCTION rk.expire_family(fid uuid, cancel_all boolean) RETURNS void LANGUAGE plpgsql
SET search_path=pg_catalog,rk,pg_temp AS $$
BEGIN
  UPDATE invites SET revoked_at=clock_timestamp()
    WHERE space_id=fid AND revoked_at IS NULL AND (cancel_all OR expires_at<=clock_timestamp());
  UPDATE join_requests j SET status=CASE WHEN i.expires_at<=clock_timestamp() THEN 'expired' ELSE 'cancelled' END,
    decided_at=clock_timestamp() FROM invites i WHERE j.space_id=fid AND j.status='pending'
    AND i.space_id=j.space_id AND i.id=j.invite_id AND i.revoked_at IS NOT NULL;
  UPDATE ownership_transfers SET status='expired',decided_at=clock_timestamp()
    WHERE space_id=fid AND status='pending' AND expires_at<=clock_timestamp();
END $$;

CREATE FUNCTION rk.family_action(sid uuid, op text, fid uuid, target uuid, data jsonb)
RETURNS jsonb LANGUAGE plpgsql SECURITY DEFINER SET search_path=pg_catalog,rk,pg_temp AS $$
DECLARE
  pid uuid; f spaces; me members; other members; inv invites; j join_requests; tr ownership_transfers;
  d drafts; manager boolean; own boolean; result jsonb; aid uuid;
  missing CONSTANT jsonb:='{"error":"missing"}'; denied CONSTANT jsonb:='{"error":"denied"}';
  conflict CONSTANT jsonb:='{"error":"conflict"}'; invalid CONSTANT jsonb:='{"error":"input"}';
  verify CONSTANT jsonb:='{"error":"reauth"}';
BEGIN
  SELECT "profileId" INTO pid FROM auth_state(sid,NULL,NULL);
  IF pid IS NULL THEN RETURN '{"error":"session"}'; END IF;
  IF NOT EXISTS(SELECT FROM profiles WHERE id=pid AND onboarding_completed_at IS NOT NULL) THEN RETURN denied; END IF;
  IF op IN ('create','edit') AND (length(btrim(data->>'label')) NOT BETWEEN 1 AND 120
    OR NOT EXISTS(SELECT FROM pg_timezone_names WHERE name=data->>'zone')) THEN RETURN invalid; END IF;

  -- Account lock serializes creation and application against closure. Lock existing spaces in UUID order.
  IF op IN ('create','join','close') THEN
    SELECT id INTO aid FROM accounts WHERE profile_id=pid AND disabled_at IS NULL FOR UPDATE;
    IF NOT FOUND THEN RETURN '{"error":"session"}'; END IF;
  END IF;
  IF op='close' THEN
    PERFORM s.id FROM spaces s WHERE s.kind<>'personal' AND (
      EXISTS(SELECT FROM members m WHERE m.space_id=s.id AND m.profile_id=pid AND m.left_at IS NULL)
      OR EXISTS(SELECT FROM join_requests r WHERE r.space_id=s.id AND r.applicant_id=pid AND r.status='pending'))
      ORDER BY s.id FOR UPDATE;
    IF reauth_until(sid) IS NULL THEN RETURN verify; END IF;
    IF EXISTS(SELECT FROM members m JOIN spaces s ON s.id=m.space_id
      WHERE m.profile_id=pid AND m.left_at IS NULL AND m.role='owner' AND s.kind<>'personal')
      THEN RETURN '{"error":"owner"}'; END IF;
    FOR other IN SELECT m.* FROM members m JOIN spaces s ON s.id=m.space_id
      WHERE m.profile_id=pid AND m.left_at IS NULL AND s.kind<>'personal' LOOP
      PERFORM end_membership(other);
      PERFORM record_family(other.space_id,other.id,'leave','member',other.id);
    END LOOP;
    UPDATE join_requests SET status='cancelled',decided_at=clock_timestamp() WHERE applicant_id=pid AND status='pending';
    UPDATE accounts SET disabled_at=clock_timestamp() WHERE id=aid;
    UPDATE profiles SET status='closed' WHERE id=pid;
    UPDATE sessions SET revoked_at=clock_timestamp() WHERE account_id=aid AND revoked_at IS NULL;
    RETURN '{"message":"Permintaan diterima"}';
  ELSIF op='create' THEN
    IF data->>'kind' NOT IN ('core','extended') THEN RETURN invalid; END IF;
    INSERT INTO spaces(kind,label,zone,emblem) VALUES(data->>'kind',btrim(data->>'label'),data->>'zone',
      coalesce(data->>'emblem','home')) RETURNING * INTO f;
    INSERT INTO members(space_id,profile_id,role) VALUES(f.id,pid,'owner') RETURNING * INTO me;
    PERFORM record_family(f.id,me.id,'create','space',f.id);
    fid:=f.id;
  ELSIF op IN ('join','preview') THEN
    SELECT space_id INTO fid FROM invites WHERE token_hash=data->>'hash' AND revoked_at IS NULL;
    IF NOT FOUND THEN RETURN missing; END IF;
  END IF;

  -- Serialize mutations for this space. Access is checked again after acquiring the lock.
  IF op IN ('detail','member','preview','draftRead') THEN
    SELECT * INTO f FROM spaces WHERE id=fid;
  ELSE
    SELECT * INTO f FROM spaces WHERE id=fid FOR UPDATE;
  END IF;
  IF f.id IS NULL OR (f.archived_at IS NOT NULL)<>(op='restore') THEN RETURN missing; END IF;
  IF NOT EXISTS(SELECT FROM auth_state(sid,NULL,NULL)) THEN RETURN '{"error":"session"}'; END IF;
  SELECT * INTO me FROM members WHERE space_id=fid AND profile_id=pid AND left_at IS NULL;
  IF op IN ('join','preview') THEN
    SELECT * INTO inv FROM invites WHERE space_id=fid AND token_hash=data->>'hash' AND revoked_at IS NULL
      AND expires_at>clock_timestamp();
    IF NOT FOUND THEN
      IF op='join' THEN PERFORM expire_family(fid,false); END IF;
      RETURN missing;
    END IF;
    IF op='preview' THEN RETURN jsonb_build_object('kind',f.kind,'label',f.label); END IF;
    IF me.id IS NOT NULL THEN RETURN conflict; END IF;
    PERFORM expire_family(fid,false);
    SELECT * INTO j FROM join_requests WHERE space_id=fid AND applicant_id=pid AND status='pending';
    IF NOT FOUND THEN
      INSERT INTO join_requests(space_id,space_kind,applicant_id,invite_id) VALUES(fid,f.kind,pid,inv.id) RETURNING * INTO j;
    END IF;
    RETURN jsonb_build_object('id',j.id,'spaceId',fid,'status',j.status);
  END IF;
  IF me.id IS NULL OR (f.kind='personal' AND (f.personal_owner<>pid OR me.role<>'owner'
    OR op NOT IN ('draftRead','draftWrite','detail'))) THEN RETURN missing; END IF;
  own:=me.role='owner'; manager:=own OR me.role='admin';

  IF op IN ('draftRead','draftWrite') THEN
    SELECT * INTO d FROM drafts WHERE space_id=fid AND member_id=me.id AND draft_key=data->>'key'
      AND updated_at+interval '720 hours'>clock_timestamp();
    IF op='draftWrite' THEN
      IF d.revision IS DISTINCT FROM (data->>'revision')::uuid THEN RETURN conflict; END IF;
      INSERT INTO drafts(space_id,member_id,draft_key,content) VALUES(fid,me.id,data->>'key',data->>'content')
        ON CONFLICT(space_id,member_id,draft_key) DO UPDATE SET content=EXCLUDED.content,
          revision=EXCLUDED.revision,updated_at=EXCLUDED.updated_at RETURNING * INTO d;
    END IF;
    IF d.revision IS NULL THEN RETURN '{}'::jsonb; END IF;
    RETURN jsonb_build_object('content',d.content,'revision',d.revision,'expiresAt',d.updated_at+interval '720 hours');
  END IF;
  IF op='edit' THEN
    IF NOT manager THEN RETURN denied; END IF;
    UPDATE spaces SET label=btrim(data->>'label'),zone=data->>'zone',emblem=coalesce(data->>'emblem',emblem)
      WHERE id=fid RETURNING * INTO f;
    PERFORM record_family(fid,me.id,op,'space',fid);
  END IF;
  IF op IN ('create','detail','edit') THEN
    result:=jsonb_build_object('id',fid,'label',f.label,'zone',f.zone,'kind',f.kind,'emblem',f.emblem,
      'membership',jsonb_build_object('id',me.id,'role',me.role,'permissions',
        CASE WHEN f.kind='personal' THEN '["draft"]'::jsonb
             WHEN own THEN '["draft","members","edit","invite","review","remove","audit","roles","transfer","archive"]'::jsonb
             WHEN manager THEN '["draft","members","edit","invite","review","remove","audit","leave"]'::jsonb
             ELSE '["draft","members","leave"]'::jsonb END));
    SELECT * INTO tr FROM ownership_transfers WHERE space_id=fid AND status='pending'
      AND expires_at>clock_timestamp() AND (owner_id=me.id OR successor_id=me.id);
    IF FOUND THEN result:=result||jsonb_build_object('transfer',jsonb_build_object(
      'id',tr.id,'successorId',tr.successor_id,'status',tr.status,'expiresAt',tr.expires_at)); END IF;
    IF manager THEN
      SELECT * INTO inv FROM invites WHERE space_id=fid AND revoked_at IS NULL AND expires_at>clock_timestamp();
      IF FOUND THEN result:=result||jsonb_build_object('invitation',jsonb_build_object('id',inv.id,'expiresAt',inv.expires_at)); END IF;
    END IF;
    RETURN result;
  END IF;

  IF op IN ('restore','archive') THEN
    IF NOT own THEN RETURN denied; END IF;
    IF op='archive' THEN
      IF reauth_until(sid) IS NULL THEN RETURN verify; END IF;
      PERFORM expire_family(fid,true);
      UPDATE ownership_transfers SET status='cancelled',decided_at=clock_timestamp() WHERE space_id=fid AND status='pending';
      UPDATE spaces SET archived_at=clock_timestamp() WHERE id=fid;
      UPDATE sessions SET last_space_id=NULL WHERE last_space_id=fid;
    ELSE
      UPDATE spaces SET archived_at=NULL WHERE id=fid;
    END IF;
    PERFORM record_family(fid,me.id,op,'space',fid);
    RETURN '{}';
  END IF;

  IF op IN ('member','remove','leave','role','transfer') THEN
    SELECT * INTO other FROM members WHERE space_id=fid AND id=CASE WHEN op='leave' THEN me.id ELSE target END AND left_at IS NULL;
    IF NOT FOUND THEN RETURN missing; END IF;
    IF op='member' THEN RETURN family_member(other,me.role,f.zone); END IF;
    IF op='leave' AND own THEN RETURN '{"error":"owner"}'; END IF;
    IF op<>'leave' AND (NOT manager OR other.id=me.id OR other.role='owner'
      OR (NOT own AND (op<>'remove' OR other.role<>'member'))) THEN RETURN denied; END IF;
    IF op='role' THEN
      IF data->>'role' NOT IN ('admin','member') THEN RETURN invalid; END IF;
      UPDATE members SET role=data->>'role' WHERE space_id=fid AND id=target RETURNING * INTO other;
      PERFORM record_family(fid,me.id,op,'member',target);
      RETURN family_member(other,me.role,f.zone);
    ELSIF op<>'transfer' THEN
      PERFORM end_membership(other);
      PERFORM record_family(fid,me.id,op,'member',other.id);
      RETURN '{}';
    END IF;
  END IF;

  PERFORM expire_family(fid,false);
  IF op='transfer' THEN
    IF reauth_until(sid) IS NULL THEN RETURN verify; END IF;
    IF NOT (family_member(other,me.role,f.zone)->>'eligible')::boolean THEN RETURN invalid; END IF;
    IF EXISTS(SELECT FROM ownership_transfers WHERE space_id=fid AND status='pending') THEN RETURN conflict; END IF;
    INSERT INTO ownership_transfers(space_id,owner_id,successor_id) VALUES(fid,me.id,target) RETURNING * INTO tr;
  ELSIF op='answer' THEN
    SELECT * INTO tr FROM ownership_transfers WHERE space_id=fid AND id=target AND status='pending';
    IF NOT FOUND THEN RETURN missing; END IF;
    IF data->>'decision'='cancelled' THEN
      IF NOT own OR tr.owner_id<>me.id THEN RETURN denied; END IF;
    ELSIF me.id<>tr.successor_id OR data->>'decision' NOT IN ('accepted','rejected') THEN RETURN denied;
    END IF;
    IF data->>'decision'='accepted' THEN
      IF NOT (family_member(me,'owner',f.zone)->>'eligible')::boolean THEN RETURN invalid; END IF;
      UPDATE members SET role='member' WHERE space_id=fid AND id=tr.owner_id AND role='owner' AND left_at IS NULL;
      IF NOT FOUND THEN RETURN conflict; END IF;
      UPDATE members SET role='owner' WHERE space_id=fid AND id=me.id;
    END IF;
    UPDATE ownership_transfers SET status=data->>'decision',decided_at=clock_timestamp()
      WHERE space_id=fid AND id=target RETURNING * INTO tr;
  END IF;
  IF op IN ('transfer','answer') THEN
    PERFORM record_family(fid,me.id,'transfer.'||tr.status,'transfer',tr.id);
    RETURN jsonb_build_object('id',tr.id,'successorId',tr.successor_id,'status',tr.status,'expiresAt',tr.expires_at);
  END IF;

  IF NOT manager THEN RETURN denied; END IF;
  IF op IN ('issue','revoke') THEN
    IF op='revoke' AND NOT EXISTS(SELECT FROM invites WHERE space_id=fid AND id=target AND revoked_at IS NULL)
      THEN RETURN missing; END IF;
    PERFORM expire_family(fid,true);
    IF op='issue' THEN
      INSERT INTO invites(space_id,space_kind,id,issuer_id,token_hash,created_at,expires_at)
        VALUES(fid,f.kind,target,me.id,data->>'hash',clock_timestamp(),clock_timestamp()+interval '24 hours') RETURNING * INTO inv;
    END IF;
    PERFORM record_family(fid,me.id,op,'invite',target);
    RETURN jsonb_build_object('id',target,'expiresAt',inv.expires_at);
  ELSIF op='decide' THEN
    SELECT * INTO j FROM join_requests WHERE space_id=fid AND id=target;
    IF NOT FOUND THEN RETURN missing; END IF;
    IF j.applicant_id=pid THEN RETURN denied; END IF;
    IF j.status<>'pending' OR EXISTS(SELECT FROM members WHERE space_id=fid AND profile_id=j.applicant_id AND left_at IS NULL)
      THEN RETURN conflict; END IF;
    IF data->>'decision' NOT IN ('approved','rejected') THEN RETURN invalid; END IF;
    IF data->>'decision'='approved' THEN
      INSERT INTO members(space_id,profile_id) VALUES(fid,j.applicant_id);
    END IF;
    UPDATE join_requests SET status=data->>'decision',reviewer_id=me.id,decided_at=clock_timestamp()
      WHERE space_id=fid AND id=target RETURNING * INTO j;
    PERFORM record_family(fid,me.id,j.status,'request',j.id);
    RETURN jsonb_build_object('id',j.id,'spaceId',fid,'status',j.status);
  END IF;
  RETURN denied;
END $$;

-- A single snapshot includes access checks and items. Empty pages and denied reads are distinct.
CREATE FUNCTION rk.family_list(sid uuid, op text, fid uuid)
RETURNS TABLE (created timestamptz, item jsonb)
LANGUAGE plpgsql STABLE SECURITY DEFINER SET search_path=pg_catalog,rk,pg_temp AS $$
DECLARE pid uuid; me members; tz text;
BEGIN
  SELECT "profileId" INTO pid FROM auth_state(sid,NULL,NULL);
  IF pid IS NULL THEN RETURN QUERY SELECT now(),'{"error":"session"}'::jsonb; RETURN; END IF;
  IF op='archives' THEN
    RETURN QUERY SELECT s.created_at,jsonb_build_object('id',s.id,'label',s.label,'kind',s.kind,'zone',s.zone)
      FROM spaces s JOIN members m ON m.space_id=s.id
      WHERE s.archived_at IS NOT NULL AND s.kind<>'personal' AND m.profile_id=pid AND m.left_at IS NULL AND m.role='owner';
    RETURN;
  ELSIF op='mine' THEN
    RETURN QUERY SELECT j.created_at,jsonb_build_object('id',j.id,'spaceId',j.space_id,'label',s.label,'status',
      CASE WHEN j.status='pending' AND i.expires_at<=clock_timestamp() THEN 'expired' ELSE j.status END)
      FROM join_requests j JOIN invites i ON i.space_id=j.space_id AND i.id=j.invite_id
      JOIN spaces s ON s.id=j.space_id WHERE j.applicant_id=pid;
    RETURN;
  END IF;
  SELECT s.zone INTO tz FROM spaces s WHERE s.id=fid AND s.kind<>'personal' AND s.archived_at IS NULL;
  SELECT * INTO me FROM members WHERE space_id=fid AND profile_id=pid AND left_at IS NULL;
  IF tz IS NULL OR me.id IS NULL THEN RETURN QUERY SELECT now(),'{"error":"missing"}'::jsonb; RETURN; END IF;
  IF op='members' THEN
    RETURN QUERY SELECT m.created_at,family_member(m,me.role,tz) FROM members m WHERE m.space_id=fid AND m.left_at IS NULL;
  ELSIF me.role NOT IN ('admin','owner') THEN RETURN QUERY SELECT now(),'{"error":"denied"}'::jsonb;
  ELSIF op='requests' THEN
    RETURN QUERY SELECT j.created_at,jsonb_build_object('id',j.id,'spaceId',fid,'status',j.status,'displayName',p.display_name)
      FROM join_requests j JOIN profiles p ON p.id=j.applicant_id JOIN invites i ON i.space_id=j.space_id AND i.id=j.invite_id
      WHERE j.space_id=fid AND j.status='pending' AND i.revoked_at IS NULL AND i.expires_at>clock_timestamp();
  ELSIF op='audit' THEN
    RETURN QUERY SELECT a.created_at,jsonb_build_object('id',a.id,'action',a.action,'objectType',a.object_type,
      'objectId',a.object_id,'outcome',a.outcome,'createdAt',a.created_at) FROM audit_log a
      WHERE a.space_id=fid AND a.object_type IN ('space','invite','member','request','transfer')
        AND a.action IN ('create','edit','leave','remove','archive','restore','role','issue','revoke','approved','rejected',
          'transfer.pending','transfer.accepted','transfer.rejected','transfer.cancelled');
  END IF;
END $$;
REVOKE ALL ON FUNCTION rk.family_list(uuid,text,uuid),rk.family_action(uuid,text,uuid,uuid,jsonb),
  rk.require_family_owner(),rk.record_family(uuid,uuid,text,text,uuid),rk.family_member(rk.members,text,text),
  rk.end_membership(rk.members),rk.expire_family(uuid,boolean) FROM PUBLIC;
