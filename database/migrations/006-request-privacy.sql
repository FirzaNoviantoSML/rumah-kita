-- Never expose current metadata through a closed application or a previous membership.
CREATE OR REPLACE FUNCTION rk.family_list(sid uuid, op text, fid uuid)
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
    RETURN QUERY SELECT j.created_at,jsonb_build_object('id',j.id,'spaceId',j.space_id,'status',
      CASE WHEN j.status='pending' AND i.expires_at<=clock_timestamp() THEN 'expired' ELSE j.status END)
      || CASE WHEN s.archived_at IS NULL AND ((j.status='pending' AND i.revoked_at IS NULL AND i.expires_at>clock_timestamp())
          OR (j.status='approved' AND EXISTS(SELECT FROM members m WHERE m.space_id=j.space_id AND m.profile_id=pid
            AND m.left_at IS NULL AND m.created_at<=j.decided_at)))
        THEN jsonb_build_object('label',s.label) ELSE '{}'::jsonb END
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
