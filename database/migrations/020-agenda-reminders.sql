-- Keep Agenda responses in UTC and address the preference unique key explicitly.
CREATE OR REPLACE FUNCTION rk.agenda_action(sid uuid, op text, room uuid, target uuid, data jsonb)
RETURNS jsonb LANGUAGE plpgsql SECURITY DEFINER SET search_path=pg_catalog,rk,pg_temp SET timezone='UTC' AS $$
DECLARE
  profile uuid; actor uuid; managed boolean; personal boolean; tz text;
  e events; n notifications; category text; audience_mode text;
  chosen uuid[]; requested uuid[]; excluded date[];
  first_day date; last_day date; until_day date;
  wall_first timestamp; wall_last timestamp; first_at timestamptz; last_at timestamptz;
  lo date; hi date; result jsonb;
  missing CONSTANT jsonb:='{"error":"missing"}'; denied CONSTANT jsonb:='{"error":"denied"}';
  invalid CONSTANT jsonb:='{"error":"invalid"}'; conflict CONSTANT jsonb:='{"error":"conflict"}';
BEGIN
  SELECT state."profileId",a.managed,p.zone INTO profile,managed,tz
    FROM auth_state(sid,NULL,NULL) state JOIN accounts a ON a.profile_id=state."profileId"
    JOIN profiles p ON p.id=a.profile_id;
  IF profile IS NULL THEN RETURN '{"error":"session"}'; END IF;

  IF op IN ('preferences','preference') THEN
    IF managed THEN RETURN denied; END IF;
    IF op='preference' THEN
      IF coalesce(data->>'category','') NOT IN ('event','special') THEN RETURN invalid; END IF;
      INSERT INTO preferences(profile_id,category,enabled) VALUES(profile,data->>'category',(data->>'enabled')::boolean)
      ON CONFLICT ON CONSTRAINT preferences_profile_id_category_key DO UPDATE SET enabled=EXCLUDED.enabled,changed_at=clock_timestamp()
        WHERE preferences.enabled IS DISTINCT FROM EXCLUDED.enabled;
      RETURN '{}';
    END IF;
    RETURN (SELECT jsonb_build_object('items',jsonb_agg(jsonb_build_object('category',c.kind,'enabled',coalesce(p.enabled,true))))
      FROM (VALUES ('event'),('special')) c(kind)
      LEFT JOIN preferences p ON p.profile_id=profile AND p.category=c.kind);
  END IF;

  -- Membership mutations already serialize on this space row.
  IF op IN ('create','update','delete','rsvp') THEN
    PERFORM 1 FROM spaces s WHERE s.id=room AND s.archived_at IS NULL FOR NO KEY UPDATE;
  END IF;
  SELECT m.id,s.kind='personal' INTO actor,personal
    FROM spaces s JOIN members m ON m.space_id=s.id
    WHERE s.id=room AND s.archived_at IS NULL AND m.profile_id=profile AND m.left_at IS NULL
      AND (s.kind<>'personal' OR s.personal_owner=profile);
  IF actor IS NULL THEN RETURN missing; END IF;
  IF managed AND (personal OR op NOT IN ('context','list','read')) THEN RETURN denied; END IF;
  IF op IN ('draftRead','draftWrite') THEN
    RETURN family_action(sid,op,room,NULL,data||'{"key":"agenda"}'::jsonb);
  END IF;
  tz:=coalesce(tz,'Asia/Jakarta');

  IF op='context' THEN
    RETURN jsonb_build_object('canCreate',NOT managed,'zone',tz,'participants',
      CASE WHEN personal OR managed THEN '[]'::jsonb ELSE
        (SELECT coalesce(jsonb_agg(jsonb_build_object('id',m.id,'displayName',p.display_name)
          ORDER BY p.display_name,m.id),'[]'::jsonb)
         FROM members m JOIN profiles p ON p.id=m.profile_id JOIN accounts a ON a.profile_id=p.id
         WHERE m.space_id=room AND m.left_at IS NULL AND m.id<>actor
           AND p.status='active' AND p.deleted_at IS NULL AND NOT a.managed AND a.disabled_at IS NULL)
      END);
  END IF;
  IF op='list' THEN
    lo:=coalesce((data->>'from')::date,(now() AT TIME ZONE tz)::date);
    hi:=coalesce((data->>'to')::date,lo+30);
    IF hi<lo OR hi-lo>62 THEN RETURN invalid; END IF;
    SELECT jsonb_build_object('items',coalesce(jsonb_agg(
      agenda_entry(v,actor)||jsonb_strip_nulls(jsonb_build_object('occurrenceDay',o.day,
        'occurrenceStartsAt',o.starts_at,'occurrenceEndsAt',o.ends_at)) ORDER BY o.starts_at,v.id),'[]'::jsonb))
    INTO result
    FROM agenda_visible(room,actor,managed) v
    CROSS JOIN LATERAL agenda_occurrences(v,lo-32,hi+1) o
    WHERE v.kind=data->>'kind'
      AND CASE WHEN v.starts_on IS NOT NULL THEN o.day<=hi AND o.day+(v.ends_on-v.starts_on)>lo
        ELSE o.starts_at<((hi+1)::timestamp AT TIME ZONE tz)
          AND coalesce(o.ends_at,o.starts_at+interval '1 microsecond')>(lo::timestamp AT TIME ZONE tz)
      END;
    RETURN result;
  END IF;
  IF op='notifications' THEN
    PERFORM agenda_reminders(room,actor,profile);
    RETURN (SELECT jsonb_build_object('items',coalesce(jsonb_agg(jsonb_build_object(
      'id',i.id,'category',i.kind,'dueAt',i.due_at,'read',i.read_at IS NOT NULL) ORDER BY i.due_at DESC,i.id),'[]'::jsonb))
      FROM (SELECT * FROM agenda_inbox(room,actor,profile)
        WHERE coalesce((data->>'unread')::boolean,false)=false OR read_at IS NULL ORDER BY due_at DESC,id LIMIT 100) i);
  END IF;
  IF op IN ('notification-source','notification-read','notification-delete') THEN
    SELECT * INTO n FROM agenda_inbox(room,actor,profile) i WHERE i.id=target;
    IF NOT FOUND THEN RETURN missing; END IF;
    IF op='notification-source' THEN
      SELECT * INTO e FROM agenda_visible(room,actor,false) v WHERE v.id=n.source_id AND v.revision=n.source_revision;
      IF NOT FOUND THEN RETURN missing; END IF;
      RETURN jsonb_build_object('id',e.id,'kind',e.kind,'on',n.occurrence_day);
    END IF;
    IF op='notification-read' THEN
      UPDATE notifications SET read_at=coalesce(read_at,clock_timestamp()) WHERE space_id=room AND id=target AND recipient_id=actor;
    ELSE
      UPDATE notifications SET deleted_at=clock_timestamp() WHERE space_id=room AND id=target AND recipient_id=actor;
    END IF;
    RETURN '{}';
  END IF;

  category:=data->>'kind';
  IF op<>'create' THEN
    SELECT * INTO e FROM agenda_visible(room,actor,managed) v WHERE v.id=target AND v.kind=category;
    IF NOT FOUND THEN RETURN missing; END IF;
    IF op='read' THEN RETURN agenda_entry(e,actor); END IF;
    IF op='rsvp' THEN
      UPDATE attendees SET status=data->>'status' WHERE (space_id,event_id,member_id)=(room,target,actor);
      IF NOT FOUND THEN RETURN denied; END IF;
      RETURN '{}';
    END IF;
    IF e.creator_id<>actor THEN RETURN denied; END IF;
    IF e.revision IS DISTINCT FROM (data->>'revision')::integer THEN RETURN conflict; END IF;
    IF op='delete' THEN
      UPDATE events SET deleted_at=clock_timestamp(),revision=revision+1 WHERE space_id=room AND id=target;
      UPDATE notifications SET deleted_at=clock_timestamp() WHERE space_id=room AND source_id=target
        AND source_revision IS NOT NULL AND deleted_at IS NULL;
      RETURN '{}';
    END IF;
  END IF;
  IF op NOT IN ('create','update') OR coalesce(category,'') NOT IN ('event','special') THEN RETURN invalid; END IF;

  audience_mode:=data->>'audience';
  SELECT ARRAY(SELECT jsonb_array_elements_text(data->'participantIds')::uuid) INTO requested;
  IF personal THEN
    IF audience_mode IS DISTINCT FROM 'private' OR cardinality(requested)>0 THEN RETURN invalid; END IF;
    chosen:='{}';
  ELSE
    IF coalesce(audience_mode,'') NOT IN ('selected','family') OR
      (audience_mode='family' AND cardinality(requested)>0) THEN RETURN invalid; END IF;
    SELECT coalesce(array_agg(m.id),'{}') INTO chosen
      FROM members m JOIN profiles p ON p.id=m.profile_id AND p.status='active' AND p.deleted_at IS NULL
      JOIN accounts a ON a.profile_id=p.id AND a.disabled_at IS NULL
      WHERE m.space_id=room AND m.id<>actor AND m.left_at IS NULL
        AND (audience_mode='family' OR (NOT a.managed AND m.id=ANY(requested)));
    IF audience_mode='selected' AND (cardinality(chosen)=0 OR cardinality(chosen)<>cardinality(requested)) THEN RETURN invalid; END IF;
  END IF;

  tz:=data->>'zone';
  IF NOT EXISTS(SELECT FROM pg_timezone_names WHERE name=tz) THEN RETURN invalid; END IF;
  IF data->>'startsOn' IS NOT NULL THEN
    first_day:=(data->>'startsOn')::date;
    last_day:=(data->>'endsOn')::date;
    IF last_day IS NULL OR last_day-first_day NOT BETWEEN 1 AND 31 OR data->>'startsLocal' IS NOT NULL
      OR data->>'endsLocal' IS NOT NULL OR (category='special' AND last_day<>first_day+1) THEN RETURN invalid; END IF;
    first_at:=first_day::timestamp AT TIME ZONE tz;
    last_at:=last_day::timestamp AT TIME ZONE tz;
  ELSE
    IF category='special' OR data->>'endsOn' IS NOT NULL OR data->>'startsLocal' IS NULL THEN RETURN invalid; END IF;
    wall_first:=(data->>'startsLocal')::timestamp;
    wall_last:=(data->>'endsLocal')::timestamp;
    first_at:=wall_first AT TIME ZONE tz;
    last_at:=wall_last AT TIME ZONE tz;
    IF (first_at AT TIME ZONE tz)<>wall_first OR (last_at AT TIME ZONE tz)<>wall_last
      OR (wall_last IS NOT NULL AND (wall_last<=wall_first OR wall_last>wall_first+interval '31 days' OR last_at<=first_at))
      THEN RETURN invalid; END IF;
  END IF;
  until_day:=(data->>'repeatUntil')::date;
  SELECT ARRAY(SELECT day::date FROM jsonb_array_elements_text(data->'exceptionDates') day ORDER BY day) INTO excluded;
  IF coalesce(data->>'recurrence','') NOT IN ('none','daily','weekly','monthly','yearly') OR
     (category='special' AND (data->>'recurrence' NOT IN ('none','yearly') OR
      coalesce(data->>'specialType','') NOT IN ('birthday','anniversary','other'))) OR
     (category='event' AND data->>'specialType' IS NOT NULL) OR
     (data->>'recurrence'='none' AND (until_day IS NOT NULL OR cardinality(excluded)>0)) OR
     (until_day<coalesce(first_day,wall_first::date)) OR
     EXISTS(SELECT FROM unnest(excluded) day WHERE day<coalesce(first_day,wall_first::date) OR day>until_day)
     THEN RETURN invalid; END IF;
  IF op='create' THEN
    INSERT INTO events(space_id,creator_id,kind,title,starts_at,ends_at,zone,rrule,remind_minutes,
      audience,starts_on,ends_on,repeat_until,exception_dates,special_type)
    VALUES(room,actor,category,data->>'title',first_at,last_at,tz,nullif(data->>'recurrence','none'),
      (data->>'remindMinutes')::integer,audience_mode,first_day,last_day,until_day,excluded,data->>'specialType')
    RETURNING * INTO e;
  ELSE
    UPDATE events SET title=data->>'title',starts_at=first_at,ends_at=last_at,zone=tz,rrule=nullif(data->>'recurrence','none'),
      remind_minutes=(data->>'remindMinutes')::integer,audience=audience_mode,starts_on=first_day,ends_on=last_day,
      repeat_until=until_day,exception_dates=excluded,special_type=data->>'specialType',revision=revision+1,updated_at=clock_timestamp()
    WHERE space_id=room AND id=target RETURNING * INTO e;
    UPDATE notifications SET deleted_at=clock_timestamp() WHERE space_id=room AND source_id=target
      AND source_revision IS NOT NULL AND deleted_at IS NULL;
  END IF;
  DELETE FROM attendees WHERE space_id=room AND event_id=e.id AND NOT (member_id=ANY(chosen));
  INSERT INTO attendees(space_id,event_id,member_id) SELECT room,e.id,id FROM unnest(chosen) id
    ON CONFLICT (space_id,event_id,member_id) DO NOTHING;
  RETURN agenda_entry(e,actor);
END $$;

-- Scan bounded batches of eligible members. The inbox also reconciles on demand.
CREATE FUNCTION rk.agenda_tick(after_space uuid, after_member uuid)
RETURNS jsonb LANGUAGE plpgsql SECURITY DEFINER SET search_path=pg_catalog,rk,pg_temp AS $$
DECLARE candidate record; next_cursor jsonb;
BEGIN
  FOR candidate IN
    SELECT m.space_id,m.id,m.profile_id FROM members m
    JOIN spaces s ON s.id=m.space_id AND s.archived_at IS NULL
    JOIN profiles p ON p.id=m.profile_id AND p.status='active' AND p.deleted_at IS NULL
    JOIN accounts a ON a.profile_id=p.id AND NOT a.managed AND a.disabled_at IS NULL
    WHERE m.left_at IS NULL AND (s.kind<>'personal' OR s.personal_owner=m.profile_id)
      AND (after_space IS NULL OR (m.space_id,m.id)>(after_space,after_member))
      AND EXISTS (
        SELECT FROM events e WHERE e.space_id=m.space_id AND e.deleted_at IS NULL AND e.audience IS NOT NULL
          AND e.remind_minutes IS NOT NULL AND (e.creator_id=m.id OR EXISTS(
            SELECT FROM attendees x WHERE (x.space_id,x.event_id,x.member_id)=(m.space_id,e.id,m.id))))
    ORDER BY m.space_id,m.id LIMIT 50
  LOOP
    PERFORM agenda_reminders(candidate.space_id,candidate.id,candidate.profile_id);
    next_cursor:=jsonb_build_object('spaceId',candidate.space_id,'memberId',candidate.id);
  END LOOP;
  RETURN next_cursor;
END $$;
REVOKE ALL ON FUNCTION rk.agenda_tick(uuid,uuid) FROM PUBLIC;
