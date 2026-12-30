CREATE TABLE rk.private_moods (
  profile_id uuid NOT NULL REFERENCES rk.vaults(profile_id),
  id uuid NOT NULL,
  key_version integer NOT NULL,
  revision integer NOT NULL CHECK (revision>0),
  ciphertext bytea CHECK (octet_length(ciphertext) BETWEEN 29 AND 32768),
  PRIMARY KEY (profile_id,id)
);
REVOKE ALL ON rk.private_moods FROM PUBLIC;

CREATE FUNCTION rk.private_mood(sid uuid, proof jsonb, action text, entry uuid, rev integer, body text)
RETURNS jsonb LANGUAGE plpgsql SECURITY DEFINER SET search_path=pg_catalog,rk,pg_temp AS $$
DECLARE pid uuid; ver integer; item private_moods; result jsonb;
BEGIN
  result := vault_gate(sid,'check',proof);
  IF result?'error' THEN RETURN result; END IF;
  SELECT "profileId" INTO pid FROM auth_state(sid,NULL,NULL);
  SELECT key_version INTO ver FROM vaults WHERE profile_id=pid;
  IF action='list' THEN
    SELECT jsonb_build_object('items',coalesce(jsonb_agg(jsonb_build_object(
      'id',id,'revision',revision,'ciphertext',encode(ciphertext,'hex')) ORDER BY id),'[]'::jsonb))
      INTO result FROM private_moods WHERE profile_id=pid AND key_version=ver;
    RETURN result;
  END IF;
  IF action='create' THEN
    INSERT INTO private_moods VALUES(pid,entry,ver,1,decode(body,'hex'))
      ON CONFLICT DO NOTHING RETURNING * INTO item;
    IF NOT FOUND THEN RETURN '{"error":"conflict"}'; END IF;
  ELSE
    SELECT * INTO item FROM private_moods WHERE profile_id=pid AND id=entry AND key_version=ver;
    IF NOT FOUND THEN RETURN '{"error":"missing"}'; END IF;
    IF action IN ('update','delete') AND rev IS DISTINCT FROM item.revision THEN RETURN '{"error":"conflict"}'; END IF;
    IF action='update' THEN
      UPDATE private_moods SET ciphertext=decode(body,'hex'),revision=rev+1
        WHERE profile_id=pid AND id=entry RETURNING * INTO item;
    ELSIF action='delete' THEN
      -- Retain a tombstone revision to stop stale operations after a mood is recreated.
      UPDATE private_moods SET ciphertext=NULL,revision=rev+1 WHERE profile_id=pid AND id=entry;
      RETURN '{}';
    ELSIF action<>'read' THEN RETURN '{"error":"denied"}'; END IF;
  END IF;
  RETURN jsonb_build_object('id',item.id,'revision',item.revision,'ciphertext',encode(item.ciphertext,'hex'));
END $$;
REVOKE ALL ON FUNCTION rk.private_mood(uuid,jsonb,text,uuid,integer,text) FROM PUBLIC;
