CREATE TABLE rk.diary_drafts (
  space_id uuid NOT NULL,
  member_id uuid NOT NULL,
  profile_id uuid NOT NULL REFERENCES rk.vaults(profile_id),
  key_version integer NOT NULL,
  version uuid NOT NULL,
  ciphertext bytea NOT NULL CHECK (octet_length(ciphertext) BETWEEN 29 AND 32768),
  expires_at timestamptz NOT NULL,
  PRIMARY KEY (space_id, member_id),
  FOREIGN KEY (space_id, member_id, profile_id) REFERENCES rk.members(space_id, id, profile_id)
);
REVOKE ALL ON rk.diary_drafts FROM PUBLIC;

CREATE FUNCTION rk.diary_draft(sid uuid, proof jsonb, action text, room uuid,
  previous uuid, next_version uuid, body text)
RETURNS jsonb LANGUAGE plpgsql SECURITY DEFINER SET search_path=pg_catalog,rk,pg_temp AS $$
DECLARE pid uuid; mid uuid; ver integer; item diary_drafts; result jsonb;
BEGIN
  result := vault_gate(sid,'check',proof);
  IF result?'error' THEN RETURN result; END IF;
  SELECT "profileId" INTO pid FROM auth_state(sid,NULL,NULL);
  SELECT key_version INTO ver FROM vaults WHERE profile_id=pid;
  SELECT m.id INTO mid FROM members m JOIN spaces s ON s.id=m.space_id
    WHERE m.space_id=room AND m.profile_id=pid AND m.left_at IS NULL
      AND s.kind='personal' AND s.personal_owner=pid AND s.archived_at IS NULL;
  IF mid IS NULL THEN RETURN '{"error":"missing"}'; END IF;

  DELETE FROM diary_drafts WHERE space_id=room AND member_id=mid AND profile_id=pid
    AND expires_at<=clock_timestamp();
  SELECT * INTO item FROM diary_drafts
    WHERE space_id=room AND member_id=mid AND profile_id=pid AND key_version=ver
      AND expires_at>clock_timestamp();
  IF action IN ('put','delete') AND previous IS DISTINCT FROM item.version THEN
    RETURN '{"error":"conflict"}';
  END IF;
  IF action='put' THEN
    INSERT INTO diary_drafts VALUES(room,mid,pid,ver,next_version,decode(body,'hex'),clock_timestamp()+interval '30 days')
    ON CONFLICT (space_id,member_id) DO UPDATE SET key_version=excluded.key_version,
      version=excluded.version, ciphertext=excluded.ciphertext, expires_at=excluded.expires_at
    RETURNING * INTO item;
  ELSIF action='delete' THEN
    DELETE FROM diary_drafts WHERE space_id=room AND member_id=mid AND version=previous;
    RETURN '{}';
  ELSIF action<>'get' THEN RETURN '{"error":"denied"}';
  END IF;
  RETURN jsonb_build_object('draft',CASE WHEN item.version IS NOT NULL THEN jsonb_build_object(
    'version',item.version,'ciphertext',encode(item.ciphertext,'hex'),'expiresAt',item.expires_at) END);
END $$;
REVOKE ALL ON FUNCTION rk.diary_draft(uuid,jsonb,text,uuid,uuid,uuid,text) FROM PUBLIC;
