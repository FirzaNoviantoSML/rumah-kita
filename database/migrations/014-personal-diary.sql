-- Mark new encrypted rows explicitly. Historical rows never become readable by a new vault.
ALTER TABLE rk.journals ADD COLUMN private_vault boolean NOT NULL DEFAULT false;
CREATE INDEX diary_private_lookup ON rk.journals(author_id,updated_at DESC,id)
 WHERE private_vault AND deleted_at IS NULL;

CREATE FUNCTION rk.private_diary(sid uuid,proof jsonb,action text,entry uuid,rev integer,body text)
RETURNS jsonb LANGUAGE plpgsql SECURITY DEFINER SET search_path=pg_catalog,rk,pg_temp AS $$
DECLARE pid uuid; result jsonb; item journals; ver integer;
BEGIN
 result:=vault_gate(sid,'check',proof);
 IF result?'error' THEN RETURN result; END IF;
 SELECT "profileId" INTO pid FROM auth_state(sid,NULL,NULL);
 IF pid IS NULL THEN RETURN '{"error":"denied"}'; END IF;
 SELECT key_version INTO ver FROM vaults WHERE profile_id=pid;
 IF action='list' THEN
   SELECT jsonb_build_object('items',coalesce(jsonb_agg(jsonb_build_object(
    'id',id,'revision',revision,'ciphertext',encode(body_cipher,'hex')) ORDER BY updated_at DESC,id),'[]'::jsonb))
   INTO result FROM journals WHERE author_id=pid AND private_vault AND deleted_at IS NULL AND key_version=ver;
   RETURN result;
 END IF;
 IF action='create' THEN
   INSERT INTO journals(id,author_id,kind,local_day,body_cipher,key_version,private_vault)
   VALUES(entry,pid,'diary',DATE '1970-01-01',decode(body,'hex'),ver,true)
   ON CONFLICT DO NOTHING RETURNING * INTO item;
   IF NOT FOUND THEN RETURN '{"error":"conflict"}'; END IF;
 ELSE
   SELECT * INTO item FROM journals WHERE author_id=pid AND id=entry AND private_vault
     AND deleted_at IS NULL AND key_version=ver FOR UPDATE;
   IF NOT FOUND THEN RETURN '{"error":"missing"}'; END IF;
   IF action IN ('update','delete') AND rev IS DISTINCT FROM item.revision THEN RETURN '{"error":"conflict"}'; END IF;
   IF action='update' THEN
     UPDATE journals SET body_cipher=decode(body,'hex') WHERE author_id=pid AND id=entry RETURNING * INTO item;
   ELSIF action='delete' THEN
     UPDATE journals SET deleted_at=clock_timestamp() WHERE author_id=pid AND id=entry;
     RETURN '{}';
   ELSIF action<>'read' THEN RETURN '{"error":"denied"}'; END IF;
 END IF;
 RETURN jsonb_build_object('id',item.id,'revision',item.revision,'ciphertext',encode(item.body_cipher,'hex'));
END $$;
REVOKE ALL ON FUNCTION rk.private_diary(uuid,jsonb,text,uuid,integer,text) FROM PUBLIC;
