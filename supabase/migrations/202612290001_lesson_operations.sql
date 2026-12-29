begin;
create table tutoring_private.schedule_settings (
  effective_date date primary key,
  start_date date not null,
  tuesday_start time not null,
  saturday_start time not null,
  default_minutes integer not null check (default_minutes between 1 and 1440),
  hourly_rate integer not null check (hourly_rate > 0)
);
create table tutoring_private.lessons (
  lesson_date date primary key,
  kind text not null check (kind in ('regular','makeup')),
  status text not null check (status in ('planned','completed','cancelled')),
  start_time time not null,
  planned_minutes integer not null check (planned_minutes between 1 and 1440),
  actual_minutes integer,
  hourly_rate_snapshot integer check (hourly_rate_snapshot > 0),
  generated boolean not null default false,
  updated_at timestamptz not null default now(),
  check (
    (status='planned' and actual_minutes is null and hourly_rate_snapshot is null)
    or (status='cancelled' and actual_minutes is not null and actual_minutes=0 and hourly_rate_snapshot is null)
    or (status='completed' and actual_minutes is not null and actual_minutes between 1 and 1440 and hourly_rate_snapshot is not null)
  )
);
create table tutoring_private.lesson_notes (
  lesson_date date primary key references tutoring_private.lessons,
  grammar text not null check (length(grammar)<=4000),
  reading text not null check (length(reading)<=4000),
  comment text not null check (length(comment)<=4000)
);
create table tutoring_private.homework (
  lesson_date date primary key references tutoring_private.lessons,
  content text not null check (length(content)<=4000)
);
create table tutoring_private.homework_reviews (
  lesson_date date primary key references tutoring_private.lessons,
  assignment_date date not null references tutoring_private.homework,
  percent numeric(5,2) not null check (percent between 0 and 100),
  check (assignment_date < lesson_date)
);
create table tutoring_private.school_exam_scores (
  id bigint generated always as identity primary key,
  exam_date date not null,
  school_year int not null check(school_year between 2000 and 2200),
  grade int not null check(grade between 1 and 3),
  semester int not null check(semester between 1 and 2),
  exam_kind text not null check(exam_kind in ('midterm','final')),
  score numeric(5,2) not null check(score between 0 and 100),
  unique(school_year,grade,semester,exam_kind)
);

alter table tutoring_private.schedule_settings enable row level security;
alter table tutoring_private.lessons enable row level security;
alter table tutoring_private.lesson_notes enable row level security;
alter table tutoring_private.homework enable row level security;
alter table tutoring_private.homework_reviews enable row level security;
alter table tutoring_private.school_exam_scores enable row level security;

create function public.tutor_calendar(session_hash text, month_start date) returns jsonb
language plpgsql security definer set search_path = '' as $$
declare viewer text := public.tutor_session(session_hash);
begin
  if viewer is null then return null; end if;
  if month_start is null or extract(day from month_start) <> 1
     or month_start not between date '2000-01-01' and date '2200-12-01'
  then raise exception 'invalid month' using errcode='22023'; end if;
  perform pg_advisory_xact_lock(20261229,1);

  insert into tutoring_private.lessons(lesson_date,kind,status,start_time,planned_minutes,generated)
  select d.day,'regular','planned',
    case when extract(isodow from d.day)=2 then rule.tuesday_start else rule.saturday_start end,
    rule.default_minutes,true
  from (
    select month_start+i as day from generate_series(0,(month_start+interval '1 month')::date-month_start-1) i
  ) d
  cross join lateral (
    select * from tutoring_private.schedule_settings s
    where s.effective_date<=d.day order by s.effective_date desc limit 1
  ) rule
  where d.day>=rule.start_date and extract(isodow from d.day) in (2,6)
  on conflict (lesson_date) do nothing;

  return coalesce((
    select jsonb_agg(jsonb_build_object(
      'date',l.lesson_date,'kind',l.kind,'status',l.status,
      'startTime',to_char(l.start_time,'HH24:MI'),
      'plannedMinutes',l.planned_minutes,'actualMinutes',l.actual_minutes,
      'notes',case when viewer in ('teacher','parent') and n.lesson_date is not null then
        jsonb_build_object('grammar',n.grammar,'reading',n.reading,'comment',n.comment) end,
      'homework',case when viewer in ('teacher','student') then h.content end,
      'review',case when viewer in ('teacher','parent') and r.lesson_date is not null then
        jsonb_build_object('assignmentDate',r.assignment_date,'percent',r.percent) end
    ) order by l.lesson_date)
    from tutoring_private.lessons l
    left join tutoring_private.lesson_notes n using(lesson_date)
    left join tutoring_private.homework h using(lesson_date)
    left join tutoring_private.homework_reviews r using(lesson_date)
    where l.lesson_date>=month_start and l.lesson_date<month_start+interval '1 month'
  ),'[]'::jsonb);
end $$;

create function public.tutor_teacher_data(session_hash text, selected_date date) returns jsonb
language sql stable security definer set search_path = '' as $$
  select jsonb_build_object(
    'settings',(select jsonb_build_object(
      'startDate',start_date,'tuesdayStart',to_char(tuesday_start,'HH24:MI'),
      'saturdayStart',to_char(saturday_start,'HH24:MI'),'defaultMinutes',default_minutes,
      'hourlyRate',hourly_rate)
      from tutoring_private.schedule_settings order by effective_date desc limit 1),
    'assignment',(select jsonb_build_object('date',h.lesson_date,'content',h.content)
      from tutoring_private.homework h
      where nullif(trim(h.content),'') is not null and h.lesson_date<selected_date
      order by (h.lesson_date=(select assignment_date from tutoring_private.homework_reviews
        where lesson_date=selected_date)) desc nulls last,h.lesson_date desc limit 1),
    'scores',coalesce((select jsonb_agg(to_jsonb(s) order by s.exam_date desc,s.id desc)
      from tutoring_private.school_exam_scores s),'[]'::jsonb)
  ) where public.tutor_session(session_hash)='teacher'
$$;

create function public.tutor_lesson_write(session_hash text, operation text, payload jsonb) returns boolean
language plpgsql security definer set search_path = '' as $$
declare
  today date := (now() at time zone 'Asia/Seoul')::date;
  chosen date;
  rate integer;
  actual integer;
  percent_value numeric;
  effective date;
begin
  perform 1 from tutoring_private.links where role='teacher' for share;
  if public.tutor_session(session_hash) is distinct from 'teacher' then return false; end if;
  perform pg_advisory_xact_lock(20261229,1);

  if operation='settings' then
    chosen := (payload->>'startDate')::date;
    if chosen is null or chosen not between date '2000-01-01' and date '2200-12-31'
    then raise exception 'invalid start' using errcode='22023'; end if;
    effective := case when exists(select 1 from tutoring_private.schedule_settings)
      then today else least(today,chosen) end;
    insert into tutoring_private.schedule_settings values (
      effective,chosen,(payload->>'tuesdayStart')::time,(payload->>'saturdayStart')::time,
      (payload->>'defaultMinutes')::integer,(payload->>'hourlyRate')::integer
    ) on conflict(effective_date) do update set
      start_date=excluded.start_date,tuesday_start=excluded.tuesday_start,
      saturday_start=excluded.saturday_start,default_minutes=excluded.default_minutes,hourly_rate=excluded.hourly_rate;
    delete from tutoring_private.lessons where generated and lesson_date>=today;
    return true;
  end if;

  chosen := (payload->>'date')::date;
  if chosen is null or chosen not between date '2000-01-01' and date '2200-12-31'
  then raise exception 'invalid date' using errcode='22023'; end if;

  if operation='schedule' then
    if payload->>'status'='completed' then
      if chosen>today then raise exception 'future completion' using errcode='22023'; end if;
      actual := (payload->>'actualMinutes')::integer;
      select coalesce(
        (select hourly_rate_snapshot from tutoring_private.lessons where lesson_date=chosen),
        (select hourly_rate from tutoring_private.schedule_settings where effective_date<=today order by effective_date desc limit 1)
      ) into rate;
    elsif payload->>'status'='cancelled' then
      actual := 0;
    end if;

    insert into tutoring_private.lessons
      (lesson_date,kind,status,start_time,planned_minutes,actual_minutes,hourly_rate_snapshot)
    values (chosen,payload->>'kind',payload->>'status',(payload->>'startTime')::time,
      (payload->>'plannedMinutes')::integer,actual,rate)
    on conflict(lesson_date) do update set kind=excluded.kind,status=excluded.status,
      start_time=excluded.start_time,planned_minutes=excluded.planned_minutes,actual_minutes=excluded.actual_minutes,
      hourly_rate_snapshot=excluded.hourly_rate_snapshot,generated=false,updated_at=now();
  elsif operation in ('notes','homework') then
    update tutoring_private.lessons set generated=false,updated_at=now() where lesson_date=chosen;
    if not found then raise exception 'missing lesson' using errcode='22023'; end if;
    if operation='notes' then
      insert into tutoring_private.lesson_notes values (chosen,payload->>'grammar',payload->>'reading',payload->>'comment')
      on conflict(lesson_date) do update set grammar=excluded.grammar,reading=excluded.reading,comment=excluded.comment;
    else
      insert into tutoring_private.homework values (chosen,payload->>'content')
      on conflict(lesson_date) do update set content=excluded.content;
      percent_value := (payload->>'percent')::numeric;
      if percent_value is null then
        delete from tutoring_private.homework_reviews where lesson_date=chosen;
      else
        if percent_value not between 0 and 100 or percent_value<>round(percent_value,2)
        then raise exception 'invalid percent' using errcode='22023'; end if;
        insert into tutoring_private.homework_reviews values (chosen,(payload->>'assignmentDate')::date,percent_value)
        on conflict(lesson_date) do update set assignment_date=excluded.assignment_date,percent=excluded.percent;
      end if;
    end if;
  elsif operation='score' then
    percent_value := (payload->>'score')::numeric;
    if percent_value not between 0 and 100 or percent_value<>round(percent_value,2)
    then raise exception 'invalid score' using errcode='22023'; end if;
    if payload->>'id' is null then
      insert into tutoring_private.school_exam_scores (exam_date,school_year,grade,semester,exam_kind,score)
      values(chosen,(payload->>'year')::integer,(payload->>'grade')::integer,
        (payload->>'semester')::integer,payload->>'examKind',percent_value);
    else
      update tutoring_private.school_exam_scores set exam_date=chosen,school_year=(payload->>'year')::integer,
        grade=(payload->>'grade')::integer,semester=(payload->>'semester')::integer,
        exam_kind=payload->>'examKind',score=percent_value where id=(payload->>'id')::bigint;
      if not found then raise exception 'missing exam' using errcode='22023'; end if;
    end if;
  else
    raise exception 'invalid operation' using errcode='22023';
  end if;
  return true;
end $$;

revoke all on function public.tutor_calendar(text,date),public.tutor_teacher_data(text,date),
  public.tutor_lesson_write(text,text,jsonb) from public,anon,authenticated;
grant execute on function public.tutor_calendar(text,date),public.tutor_teacher_data(text,date),
  public.tutor_lesson_write(text,text,jsonb) to service_role;
notify pgrst, 'reload schema';
commit;
