ALTER TABLE rk.reflections ADD COLUMN consent_id uuid REFERENCES rk.consents(id);
ALTER TABLE rk.reflections ADD COLUMN attempt uuid;
ALTER TABLE rk.reflections ADD COLUMN lease_until timestamptz;

CREATE INDEX reflection_mock_consent ON rk.consents(subject_id)
  WHERE purpose='diary-reflection-mock' AND revoked_at IS NULL;

CREATE FUNCTION rk.diary_reflection(sid uuid, proof jsonb, action text, entry uuid, data jsonb)
RETURNS jsonb LANGUAGE plpgsql SECURITY DEFINER SET search_path=pg_catalog,rk,pg_temp AS $$
DECLARE pid uuid; consent uuid; result jsonb; job reflections; ver integer;
  policy CONSTANT text:='mock-local-v1'; purpose_name CONSTANT text:='diary-reflection-mock';
BEGIN
  result:=vault_gate(sid,'check',proof);
  IF result?'error' THEN RETURN result; END IF;
  SELECT "profileId" INTO pid FROM auth_state(sid,NULL,NULL);
  SELECT c.id INTO consent FROM consents c WHERE c.subject_id=pid AND c.approver_id=pid
    AND c.purpose=purpose_name AND c.revoked_at IS NULL AND c.policy_version=policy;
  IF action IN ('get-consent','grant','revoke') THEN
    IF action='grant' AND consent IS NULL THEN
      IF data->>'policyVersion' IS DISTINCT FROM policy OR NOT EXISTS(
        SELECT FROM profiles p WHERE p.id=pid AND is_adult(p.born_on,p.zone)
      ) THEN RETURN '{"error":"denied"}'; END IF;
      INSERT INTO consents(subject_id,approver_id,purpose,policy_version)
        VALUES(pid,pid,purpose_name,policy) RETURNING id INTO consent;
    ELSIF action='revoke' THEN
      UPDATE consents c SET revoked_at=clock_timestamp() WHERE c.subject_id=pid AND c.purpose=purpose_name
        AND c.revoked_at IS NULL;
      UPDATE reflections r SET status='discarded',result_cipher=NULL,lease_until=NULL
        FROM consents c WHERE c.id=r.consent_id AND c.subject_id=pid AND c.purpose=purpose_name;
      consent:=NULL;
    END IF;
    RETURN jsonb_build_object('policyVersion',policy,'consentId',consent);
  END IF;

  SELECT j.revision INTO ver FROM journals j WHERE j.id=entry AND j.author_id=pid
    AND j.private_vault AND j.deleted_at IS NULL FOR UPDATE;
  IF NOT FOUND THEN RETURN '{"error":"missing"}'; END IF;
  IF consent IS NULL THEN RETURN '{"error":"consent"}'; END IF;
  SELECT * INTO job FROM reflections r WHERE r.journal_id=entry AND r.revision=ver AND r.consent_id=consent;
  IF action='read' THEN
    IF job.id IS NULL THEN RETURN jsonb_build_object('status','empty','revision',ver); END IF;
    RETURN jsonb_build_object('status',CASE WHEN job.status='pending' AND job.lease_until<=clock_timestamp()
      THEN 'failed' ELSE job.status END,'revision',ver,'consentId',consent,
      'attempt',job.attempt,'ciphertext',encode(job.result_cipher,'hex'));
  END IF;
  IF ver IS DISTINCT FROM (data->>'revision')::integer OR consent IS DISTINCT FROM (data->>'consentId')::uuid
    THEN RETURN '{"error":"conflict"}'; END IF;
  IF action='claim' THEN
    IF job.status='ready' OR (job.status='pending' AND job.lease_until>clock_timestamp())
      THEN RETURN '{"error":"conflict"}'; END IF;
    INSERT INTO reflections(journal_id,revision,consent_id,attempt,lease_until,status)
    VALUES(entry,ver,consent,gen_random_uuid(),clock_timestamp()+interval '30 seconds','pending')
    ON CONFLICT (journal_id,revision) DO UPDATE SET consent_id=excluded.consent_id,attempt=excluded.attempt,
      lease_until=excluded.lease_until,status='pending',result_cipher=NULL RETURNING * INTO job;
    RETURN jsonb_build_object('attempt',job.attempt);
  ELSIF action='complete' THEN
    IF job.status IS DISTINCT FROM 'pending' OR job.attempt IS DISTINCT FROM (data->>'attempt')::uuid
       OR job.lease_until<=clock_timestamp() THEN RETURN '{"error":"conflict"}'; END IF;
    UPDATE reflections SET status=CASE WHEN data->>'ciphertext' IS NULL THEN 'failed' ELSE 'ready' END,
      result_cipher=decode(data->>'ciphertext','hex'),lease_until=NULL WHERE id=job.id;
    RETURN '{}';
  END IF;
  RETURN '{"error":"denied"}';
END $$;
REVOKE ALL ON FUNCTION rk.diary_reflection(uuid,jsonb,text,uuid,jsonb) FROM PUBLIC;
