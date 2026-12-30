ALTER TABLE rk.events
  ADD COLUMN audience text CHECK (audience IN ('private','selected','family')),
  ADD COLUMN starts_on date,
  ADD COLUMN ends_on date,
  ADD COLUMN repeat_until date,
  ADD COLUMN exception_dates date[] NOT NULL DEFAULT '{}',
  ADD COLUMN special_type text CHECK (special_type IN ('birthday','anniversary','other')),
  ADD COLUMN revision integer NOT NULL DEFAULT 1 CHECK (revision>0),
  ADD COLUMN updated_at timestamptz NOT NULL DEFAULT clock_timestamp(),
  ADD CONSTRAINT agenda_date_pair CHECK (
    (starts_on IS NULL AND ends_on IS NULL) OR (starts_on IS NOT NULL AND ends_on>starts_on AND ends_on IS NOT NULL)),
  ADD CONSTRAINT agenda_entry_kind CHECK (audience IS NULL OR
    (kind='event' AND special_type IS NULL) OR (kind='special' AND special_type IS NOT NULL AND starts_on IS NOT NULL));

ALTER TABLE rk.notifications ADD COLUMN source_revision integer, ADD COLUMN occurrence_day date;
ALTER TABLE rk.preferences ADD COLUMN changed_at timestamptz NOT NULL DEFAULT clock_timestamp();

-- Test an occurrence against the unshifted local date before applying its zone.
CREATE FUNCTION rk.agenda_occurrences(entry rk.events, lower_day date, upper_day date)
RETURNS TABLE(day date, starts_at timestamptz, ends_at timestamptz)
LANGUAGE sql STABLE SET search_path=pg_catalog,rk,pg_temp AS $$
  WITH base AS (
    SELECT coalesce(entry.starts_on,(entry.starts_at AT TIME ZONE entry.zone)::date) anchor,
      entry.starts_at AT TIME ZONE entry.zone first_wall,
      entry.ends_at AT TIME ZONE entry.zone last_wall
  ), candidates AS (
    SELECT lower_day+n AS day, anchor, first_wall, last_wall
    FROM base CROSS JOIN generate_series(greatest(anchor-lower_day,0),upper_day-lower_day) n
    WHERE lower_day+n<=coalesce(entry.repeat_until,upper_day) AND NOT (lower_day+n=ANY(entry.exception_dates))
  )
  SELECT c.day, clock.begins,
    CASE WHEN clock.finishes<=clock.begins THEN clock.begins+(entry.ends_at-entry.starts_at)
         ELSE clock.finishes END
  FROM candidates c CROSS JOIN LATERAL (SELECT
    CASE WHEN entry.starts_on IS NOT NULL THEN c.day::timestamp AT TIME ZONE entry.zone
         ELSE (c.day+c.first_wall::time) AT TIME ZONE entry.zone END AS begins,
    CASE WHEN entry.ends_on IS NOT NULL THEN (c.day+(entry.ends_on-entry.starts_on))::timestamp AT TIME ZONE entry.zone
         ELSE ((c.day+c.first_wall::time)+(c.last_wall-c.first_wall)) AT TIME ZONE entry.zone END AS finishes
  ) clock
  WHERE c.day=c.anchor OR CASE entry.rrule
    WHEN 'daily' THEN true
    WHEN 'weekly' THEN (c.day-c.anchor)%7=0
    WHEN 'monthly' THEN extract(day FROM c.day)=extract(day FROM c.anchor)
    WHEN 'yearly' THEN extract(day FROM c.day)=extract(day FROM c.anchor)
      AND extract(month FROM c.day)=extract(month FROM c.anchor)
    ELSE false END
$$;

CREATE FUNCTION rk.agenda_visible(room uuid, member uuid, managed boolean)
RETURNS SETOF rk.events LANGUAGE sql STABLE SET search_path=pg_catalog,rk,pg_temp AS $$
  SELECT e.* FROM events e
    JOIN members author ON (author.space_id,author.id)=(e.space_id,e.creator_id)
    JOIN accounts ac ON ac.profile_id=author.profile_id AND ac.disabled_at IS NULL
    JOIN profiles p ON p.id=author.profile_id AND p.status='active' AND p.deleted_at IS NULL
  WHERE e.space_id=room AND e.deleted_at IS NULL AND e.audience IS NOT NULL AND author.left_at IS NULL
    AND (NOT managed OR e.audience='family')
    AND (e.creator_id=member OR EXISTS(SELECT FROM attendees a
      WHERE (a.space_id,a.event_id,a.member_id)=(e.space_id,e.id,member)))
$$;

CREATE FUNCTION rk.agenda_entry(entry rk.events, member uuid)
RETURNS jsonb LANGUAGE sql STABLE SET search_path=pg_catalog,rk,pg_temp AS $$
  SELECT jsonb_strip_nulls(jsonb_build_object(
    'id',entry.id,'createdAt',entry.created_at,'title',entry.title,'revision',entry.revision,
    'kind',entry.kind,'specialType',entry.special_type,'audience',entry.audience,'zone',entry.zone,
    'startsAt',entry.starts_at,'endsAt',entry.ends_at,'startsOn',entry.starts_on,'endsOn',entry.ends_on,
    'startsLocal',CASE WHEN entry.starts_on IS NULL THEN to_char(entry.starts_at AT TIME ZONE entry.zone,'YYYY-MM-DD"T"HH24:MI') END,
    'endsLocal',CASE WHEN entry.starts_on IS NULL THEN to_char(entry.ends_at AT TIME ZONE entry.zone,'YYYY-MM-DD"T"HH24:MI') END,
    'recurrence',coalesce(entry.rrule,'none'),'repeatUntil',entry.repeat_until,
    'exceptionDates',entry.exception_dates,'remindMinutes',entry.remind_minutes,'canEdit',entry.creator_id=member,
    'participantIds',(SELECT coalesce(jsonb_agg(a.member_id ORDER BY a.member_id),'[]'::jsonb)
      FROM attendees a JOIN members m ON (m.space_id,m.id)=(a.space_id,a.member_id)
      WHERE (a.space_id,a.event_id)=(entry.space_id,entry.id) AND m.left_at IS NULL),
    'myResponse',(SELECT a.status FROM attendees a WHERE (a.space_id,a.event_id,a.member_id)=(entry.space_id,entry.id,member))))
$$;

CREATE FUNCTION rk.agenda_reminders(room uuid, member uuid, profile uuid)
RETURNS void LANGUAGE sql VOLATILE SET search_path=pg_catalog,rk,pg_temp AS $$
  INSERT INTO notifications(space_id,recipient_id,kind,source_id,source_revision,occurrence_day,due_at,dedup_key)
  SELECT room,member,e.kind,e.id,e.revision,o.day,due.at,
    'agenda:'||e.id||':'||e.revision||':'||o.day
  FROM agenda_visible(room,member,false) e
  LEFT JOIN preferences pref ON pref.profile_id=profile AND pref.category=e.kind
  CROSS JOIN LATERAL agenda_occurrences(e,(now() AT TIME ZONE e.zone)::date-31,(now() AT TIME ZONE e.zone)::date+31) o
  CROSS JOIN LATERAL (SELECT o.starts_at-make_interval(mins=>e.remind_minutes) AS at) due
  WHERE e.remind_minutes IS NOT NULL AND coalesce(pref.enabled,true)
    AND due.at BETWEEN greatest(e.updated_at,coalesce(pref.changed_at,'-infinity'),now()-interval '30 days') AND now()
    AND NOT EXISTS(SELECT FROM attendees a WHERE (a.space_id,a.event_id,a.member_id)=(room,e.id,member) AND a.status='no')
  ON CONFLICT (space_id,recipient_id,dedup_key) DO NOTHING
$$;

CREATE FUNCTION rk.agenda_inbox(room uuid, member uuid, profile uuid)
RETURNS SETOF rk.notifications LANGUAGE sql STABLE SET search_path=pg_catalog,rk,pg_temp AS $$
  SELECT n.* FROM notifications n
  JOIN agenda_visible(room,member,false) e ON (e.space_id,e.id,e.revision)=(n.space_id,n.source_id,n.source_revision)
  LEFT JOIN preferences p ON p.profile_id=profile AND p.category=n.kind
  WHERE n.space_id=room AND n.recipient_id=member AND n.deleted_at IS NULL
    AND n.due_at BETWEEN greatest(coalesce(p.changed_at,'-infinity'),now()-interval '30 days') AND now()
    AND coalesce(p.enabled,true)
    AND NOT EXISTS(SELECT FROM attendees a WHERE (a.space_id,a.event_id,a.member_id)=(room,e.id,member) AND a.status='no')
$$;

CREATE FUNCTION rk.agenda_action(sid uuid, op text, room uuid, target uuid, data jsonb)
RETURNS jsonb LANGUAGE plpgsql SECURITY DEFINER SET search_path=pg_catalog,rk,pg_temp AS $$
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
      ON CONFLICT (profile_id,category) DO UPDATE SET enabled=EXCLUDED.enabled,changed_at=clock_timestamp()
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

REVOKE ALL ON FUNCTION rk.agenda_occurrences(rk.events,date,date), rk.agenda_visible(uuid,uuid,boolean),
  rk.agenda_entry(rk.events,uuid), rk.agenda_reminders(uuid,uuid,uuid), rk.agenda_inbox(uuid,uuid,uuid),
  rk.agenda_action(uuid,text,uuid,uuid,jsonb) FROM PUBLIC;
