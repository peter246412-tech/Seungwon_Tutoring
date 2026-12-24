begin;
create schema tutoring_private;
revoke all on schema tutoring_private from public, anon, authenticated;
create table tutoring_private.links (
  role text primary key check(role in ('teacher','student','parent')),
  digest text unique check(digest ~ '^[0-9a-f]{64}$'),
  generation bigint not null default 0,
  changed_at timestamptz not null default now()
);
insert into tutoring_private.links(role) values ('teacher'),('student'),('parent');
create table tutoring_private.sessions (
  digest text primary key check(digest ~ '^[0-9a-f]{64}$'),
  role text not null references tutoring_private.links(role),
  generation bigint not null,
  expires_at timestamptz not null
);
alter table tutoring_private.links enable row level security;
alter table tutoring_private.sessions enable row level security;

create function public.tutor_session(session_hash text) returns text
language sql stable security definer set search_path = '' as $$
  select s.role from tutoring_private.sessions s join tutoring_private.links l
    on l.role=s.role and l.generation=s.generation
  where s.digest=session_hash and s.expires_at>now() and l.digest is not null
$$;
create function public.tutor_enter(link_hash text, session_hash text) returns text
language plpgsql security definer set search_path = '' as $$
declare entry tutoring_private.links;
begin
  select * into entry from tutoring_private.links where digest=link_hash for share;
  if not found then return null; end if;
  delete from tutoring_private.sessions where expires_at<=now();
  insert into tutoring_private.sessions values(session_hash,entry.role,entry.generation,now()+interval '7 days');
  return entry.role;
end $$;
create function public.tutor_change(target text, new_hash text, teacher_session text) returns boolean
language plpgsql security definer set search_path = '' as $$
begin
  perform 1 from tutoring_private.links where role='teacher' for update;
  if public.tutor_session(teacher_session) is distinct from 'teacher' then return false; end if;
  update tutoring_private.links set digest=new_hash,generation=generation+1,changed_at=now() where role=target;
  if not found then return false; end if;
  delete from tutoring_private.sessions where role=target;
  return true;
end $$;
create function public.tutor_recover(new_hash text) returns void
language sql security definer set search_path = '' as $$
  update tutoring_private.links set digest=new_hash,generation=generation+1,changed_at=now() where role='teacher';
  delete from tutoring_private.sessions where role='teacher'
$$;
revoke all on function public.tutor_session(text),public.tutor_enter(text,text),public.tutor_change(text,text,text),public.tutor_recover(text) from public,anon,authenticated;
grant execute on function public.tutor_session(text),public.tutor_enter(text,text),public.tutor_change(text,text,text),public.tutor_recover(text) to service_role;
commit;
