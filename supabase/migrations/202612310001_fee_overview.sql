begin;

create function public.tutor_fee_overview(session_hash text, month_start date) returns jsonb
language plpgsql security definer set search_path = '' as $$
declare
  period_start date := (month_start - interval '1 month')::date + 23;
  period_end date := month_start + 21;
  settlement_date date := month_start + 22;
  regular_minutes integer;
  viewer text := public.tutor_session(session_hash);
begin
  if viewer is null or viewer not in ('teacher','parent') then return null; end if;
  if month_start is null or extract(day from month_start) <> 1
     or month_start not between date '2000-01-01' and date '2200-12-01'
  then raise exception 'invalid month' using errcode='22023'; end if;
  if month_start > date '2000-01-01' then
    perform public.tutor_calendar(session_hash,(month_start-interval '1 month')::date);
  end if;
  perform public.tutor_calendar(session_hash,month_start);

  select default_minutes into regular_minutes
  from tutoring_private.schedule_settings
  where effective_date <= period_end
  order by effective_date desc limit 1;

  return (
    select jsonb_build_object(
      'periodStart',period_start,'periodEnd',period_end,'settlementDate',settlement_date,
      'totalMinutes',coalesce(sum(l.actual_minutes) filter (where l.status='completed'),0),
      'lessonCount',count(*) filter (where l.status='completed'),
      'regularMinutes',coalesce(regular_minutes,120),
      'totalWon',coalesce(round((sum(l.actual_minutes::numeric*l.hourly_rate_snapshot) filter (where l.status='completed'))/60),0),
      'pendingCount',count(*) filter (where l.status='planned' and l.lesson_date < (now() at time zone 'Asia/Seoul')::date),
      'lessons',coalesce(jsonb_agg(jsonb_build_object(
        'date',l.lesson_date,'kind',l.kind,'status',l.status,'actualMinutes',l.actual_minutes
      ) order by l.lesson_date),'[]'::jsonb),
      'exception',(select jsonb_build_object('date',x.lesson_date,'kind',x.kind,
        'status',x.status,'actualMinutes',x.actual_minutes)
        from tutoring_private.lessons x where x.lesson_date=settlement_date)
    )
    from tutoring_private.lessons l
    where l.lesson_date between period_start and period_end
  );
end $$;

revoke all on function public.tutor_fee_overview(text,date) from public,anon,authenticated;
grant execute on function public.tutor_fee_overview(text,date) to service_role;
notify pgrst, 'reload schema';
commit;
