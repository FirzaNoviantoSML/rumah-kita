CREATE TABLE rk.diary_recipient_keys (
  profile_id uuid PRIMARY KEY REFERENCES rk.vaults(profile_id),
  version uuid NOT NULL,
  public_key text NOT NULL CHECK (public_key ~ '^04[a-f0-9]{128}$'),
  wrapped_key bytea NOT NULL CHECK (octet_length(wrapped_key)=60)
);
CREATE TABLE rk.diary_audiences (
  journal_id uuid PRIMARY KEY,
  author_profile uuid NOT NULL,
  access_revision integer NOT NULL CHECK (access_revision>0),
  content_revision integer NOT NULL,
  mode text NOT NULL CHECK (mode IN ('private','selected','family')),
  space_id uuid,
  sender_id uuid,
  ciphertext bytea CHECK (octet_length(ciphertext) BETWEEN 29 AND 32768),
  FOREIGN KEY (journal_id,author_profile) REFERENCES rk.journals(id,author_id),
  FOREIGN KEY (space_id,sender_id,author_profile) REFERENCES rk.members(space_id,id,profile_id),
  UNIQUE (space_id,journal_id),
  CHECK ((mode='private' AND space_id IS NULL AND sender_id IS NULL AND ciphertext IS NULL)
    OR (mode<>'private' AND space_id IS NOT NULL AND sender_id IS NOT NULL AND ciphertext IS NOT NULL))
);
CREATE TABLE rk.diary_reader_keys (
  space_id uuid NOT NULL,
  journal_id uuid NOT NULL,
  member_id uuid NOT NULL,
  key_version uuid NOT NULL,
  ephemeral_key text NOT NULL CHECK (ephemeral_key ~ '^04[a-f0-9]{128}$'),
  wrapped_key bytea NOT NULL CHECK (octet_length(wrapped_key)=60),
  PRIMARY KEY (space_id,journal_id,member_id),
  FOREIGN KEY (space_id,journal_id) REFERENCES rk.diary_audiences(space_id,journal_id),
  FOREIGN KEY (space_id,member_id) REFERENCES rk.members(space_id,id)
);
CREATE INDEX diary_reader_room ON rk.diary_reader_keys(space_id,member_id);
REVOKE ALL ON rk.diary_recipient_keys,rk.diary_audiences,rk.diary_reader_keys FROM PUBLIC;

CREATE FUNCTION rk.diary_recipient_candidates(room uuid, author uuid)
RETURNS TABLE(member_id uuid, label text, version uuid, public_key text)
LANGUAGE sql STABLE SET search_path=pg_catalog,rk,pg_temp AS $$
  SELECT m.id,CASE WHEN p.hide_name THEN 'Anggota' ELSE p.display_name END,k.version,k.public_key
  FROM members m JOIN profiles p ON p.id=m.profile_id JOIN accounts a ON a.profile_id=p.id
  LEFT JOIN diary_recipient_keys k ON k.profile_id=p.id
  WHERE m.space_id=room AND m.left_at IS NULL AND p.id<>author
    AND p.deleted_at IS NULL AND p.status='active' AND a.disabled_at IS NULL AND NOT a.managed
$$;
REVOKE ALL ON FUNCTION rk.diary_recipient_candidates(uuid,uuid) FROM PUBLIC;

CREATE FUNCTION rk.diary_sharing(sid uuid, proof jsonb, action text, room uuid, entry uuid, data jsonb)
RETURNS jsonb LANGUAGE plpgsql SECURITY DEFINER SET search_path=pg_catalog,rk,pg_temp AS $$
DECLARE pid uuid; mid uuid; ver uuid; current_rev integer; keys diary_recipient_keys;
  result jsonb; audience diary_audiences; mode text:=data->>'mode'; boxes jsonb:=data->'recipients';
  valid_count integer; family_count integer; next_access integer; card jsonb;
BEGIN
  result:=vault_gate(sid,'check',proof);
  IF result?'error' THEN RETURN result; END IF;
  SELECT "profileId" INTO pid FROM auth_state(sid,NULL,NULL);
  IF action IN ('get-key','put-key') THEN
    SELECT * INTO keys FROM diary_recipient_keys WHERE profile_id=pid;
    IF action='put-key' THEN
      ver:=(data->>'version')::uuid;
      IF keys.version IS DISTINCT FROM (data->>'previous')::uuid OR ver=keys.version THEN
        RETURN '{"error":"conflict"}';
      END IF;
      INSERT INTO diary_recipient_keys VALUES(pid,ver,data->>'publicKey',decode(data->>'wrappedKey','hex'))
      ON CONFLICT (profile_id) DO UPDATE SET version=excluded.version,public_key=excluded.public_key,
        wrapped_key=excluded.wrapped_key RETURNING * INTO keys;
    END IF;
    RETURN jsonb_build_object('key',CASE WHEN keys.version IS NOT NULL THEN jsonb_build_object(
      'version',keys.version,'publicKey',keys.public_key,'wrappedKey',encode(keys.wrapped_key,'hex')) END);
  END IF;
  IF room IS NOT NULL THEN
    SELECT m.id INTO mid FROM members m JOIN spaces s ON s.id=m.space_id
    WHERE m.space_id=room AND m.profile_id=pid AND m.left_at IS NULL AND s.archived_at IS NULL AND s.kind<>'personal';
    IF mid IS NULL THEN RETURN '{"error":"missing"}'; END IF;
  END IF;
  IF action='directory' THEN
    RETURN (SELECT jsonb_build_object('items',coalesce(jsonb_agg(jsonb_build_object(
      'memberId',c.member_id,'label',c.label,'version',c.version,'publicKey',c.public_key) ORDER BY c.member_id),'[]'::jsonb))
      FROM diary_recipient_candidates(room,pid) c);
  END IF;
  IF action IN ('list','read') THEN
    SELECT coalesce(jsonb_agg(jsonb_build_object(
      'id',j.id,'authorId',j.author_id,'revision',j.revision,'accessRevision',a.access_revision,
      'memberId',g.member_id,'keyVersion',g.key_version,'ephemeralKey',g.ephemeral_key,
      'wrappedKey',encode(g.wrapped_key,'hex'),'ciphertext',encode(a.ciphertext,'hex')) ORDER BY j.id),'[]'::jsonb)
    INTO card FROM diary_reader_keys g
      JOIN diary_audiences a ON a.space_id=g.space_id AND a.journal_id=g.journal_id
      JOIN journals j ON j.id=a.journal_id AND j.author_id=a.author_profile
      JOIN members sender ON sender.space_id=a.space_id AND sender.id=a.sender_id
      JOIN members reader ON reader.space_id=g.space_id AND reader.id=g.member_id
      JOIN spaces s ON s.id=g.space_id
      JOIN profiles p ON p.id=sender.profile_id
      JOIN accounts ac ON ac.profile_id=p.id
      JOIN diary_recipient_keys k ON k.profile_id=reader.profile_id AND k.version=g.key_version
    WHERE g.space_id=room AND g.member_id=mid AND (action='list' OR j.id=entry)
      AND s.archived_at IS NULL AND sender.left_at IS NULL AND reader.left_at IS NULL
      AND ac.disabled_at IS NULL AND p.status='active' AND p.deleted_at IS NULL
      AND j.private_vault AND j.deleted_at IS NULL AND j.revision=a.content_revision;
    IF action='list' THEN RETURN jsonb_build_object('items',card); END IF;
    RETURN coalesce(card->0,'{"error":"missing"}');
  END IF;

  SELECT j.revision INTO current_rev FROM journals j WHERE j.id=entry AND j.author_id=pid
    AND j.private_vault AND j.deleted_at IS NULL FOR UPDATE;
  IF NOT FOUND THEN RETURN '{"error":"missing"}'; END IF;
  SELECT * INTO audience FROM diary_audiences WHERE journal_id=entry AND author_profile=pid;
  IF action='get-audience' THEN
    RETURN jsonb_build_object('mode',coalesce(audience.mode,'private'),'spaceId',audience.space_id,
      'accessRevision',coalesce(audience.access_revision,0),'revision',current_rev,
      'publishedRevision',audience.content_revision,'memberIds',(
      SELECT coalesce(jsonb_agg(g.member_id ORDER BY g.member_id),'[]'::jsonb)
      FROM diary_reader_keys g WHERE g.space_id=audience.space_id AND g.journal_id=entry));
  END IF;
  IF action<>'put-audience' OR mode NOT IN ('private','selected','family') THEN RETURN '{"error":"denied"}'; END IF;
  IF current_rev IS DISTINCT FROM (data->>'revision')::integer
     OR coalesce(audience.access_revision,0) IS DISTINCT FROM (data->>'accessRevision')::integer THEN
    RETURN '{"error":"conflict"}';
  END IF;
  IF mode<>'private' THEN
    IF mid IS NULL THEN RETURN '{"error":"missing"}'; END IF;
    SELECT count(*),count(c.version) FILTER (WHERE EXISTS (
      SELECT FROM jsonb_to_recordset(boxes) AS b("memberId" uuid,"keyVersion" uuid,"publicKey" text)
      WHERE b."memberId"=c.member_id AND b."keyVersion"=c.version AND b."publicKey"=c.public_key))
    INTO family_count,valid_count FROM diary_recipient_candidates(room,pid) c;
    IF valid_count=0 OR valid_count<>jsonb_array_length(boxes) OR (mode='family' AND valid_count<>family_count)
      THEN RETURN '{"error":"conflict"}'; END IF;
  END IF;
  next_access:=coalesce(audience.access_revision,0)+1;
  DELETE FROM diary_reader_keys WHERE space_id=audience.space_id AND journal_id=entry;
  INSERT INTO diary_audiences VALUES(entry,pid,next_access,current_rev,mode,room,mid,decode(data->>'ciphertext','hex'))
  ON CONFLICT (journal_id) DO UPDATE SET access_revision=excluded.access_revision,
    content_revision=excluded.content_revision,mode=excluded.mode,space_id=excluded.space_id,
    sender_id=excluded.sender_id,ciphertext=excluded.ciphertext;
  IF mode<>'private' THEN
    INSERT INTO diary_reader_keys SELECT room,entry,b."memberId",b."keyVersion",b."ephemeralKey",decode(b."wrappedKey",'hex')
    FROM jsonb_to_recordset(boxes) AS b("memberId" uuid,"keyVersion" uuid,"ephemeralKey" text,"wrappedKey" text);
  END IF;
  RETURN jsonb_build_object('mode',mode,'spaceId',room,'accessRevision',next_access,
    'revision',current_rev,'publishedRevision',current_rev,'memberIds',
    coalesce((SELECT jsonb_agg(b->>'memberId' ORDER BY b->>'memberId') FROM jsonb_array_elements(boxes) b),'[]'::jsonb));
END $$;
REVOKE ALL ON FUNCTION rk.diary_sharing(uuid,jsonb,text,uuid,uuid,jsonb) FROM PUBLIC;
