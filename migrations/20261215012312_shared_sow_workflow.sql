-- One private team per Amplify environment. Only operators provision membership.
create table public.members (
  user_id text primary key,
  role text not null check(role in ('Author','Department lead','Procurement','Finance'))
);
revoke all on public.members from public, anon, authenticated;
alter table public.members enable row level security;
grant select on public.members to authenticated;
create policy own_membership on public.members for select to authenticated
  using (user_id = (select auth.uid()));

create table public.vendors (
  name text primary key check(length(trim(name)) between 1 and 150),
  email text not null default '' check(length(email)<=320)
);
create unique index vendor_names on public.vendors(lower(trim(name)));
revoke all on public.vendors from public, anon, authenticated;
alter table public.vendors enable row level security;
grant select, insert, update(email) on public.vendors to authenticated;
create policy vendor_read on public.vendors for select to authenticated
  using (exists(select 1 from public.members));
create policy vendor_add on public.vendors for insert to authenticated
  with check (exists(select 1 from public.members where role='Author'));
create policy vendor_edit on public.vendors for update to authenticated
  using (exists(select 1 from public.members where role='Author'));

create table public.agreements (
  id integer generated always as identity (start with 1001) primary key,
  owner text not null default auth.uid(),
  revision integer not null default 1,
  body jsonb not null,
  vendor text references public.vendors(name),
  stage text not null check(stage in ('Draft','In review','Active','Closed')),
  step integer not null check(step between 0 and 3),
  note text not null default '',
  feedback text not null default '',
  history jsonb not null default '[]',
  versions jsonb not null default '[]',
  updated timestamptz not null default now()
);
create index agreements_owner on public.agreements(owner);
create index agreements_vendor on public.agreements(vendor);
revoke all on public.agreements from public, anon, authenticated;
alter table public.agreements enable row level security;
grant select, insert(body,stage,step,note), update(body,stage,step,note) on public.agreements to authenticated;
create policy team_read on public.agreements for select to authenticated
  using (exists(select 1 from public.members));
create policy author_create on public.agreements for insert to authenticated
  with check (owner=(select auth.uid()) and exists(select 1 from public.members where role='Author'));
create policy team_update on public.agreements for update to authenticated
  using (exists(select 1 from public.members))
  with check (exists(select 1 from public.members));

-- Derive history from the authenticated actor and the row being replaced.
create function public.check_agreement() returns trigger language plpgsql
set search_path = '' as $$
declare
  actor text := auth.uid();
  job text;
  action text;
  route text[] := array['Department lead','Procurement','Finance'];
begin
  select role into strict job from public.members where user_id=actor;
  if tg_op='UPDATE' then
    if old.stage='Closed' then raise exception 'Already closed'; end if;
    new.revision := old.revision+1;
    if old.body<>new.body then
      new.versions := jsonb_build_array(old.body || jsonb_build_object('revision',old.revision,'stage',old.stage)) || old.versions;
    end if;
  end if;
  if actor=new.owner and job='Author' then
    if new.stage in ('Draft','In review') and new.step=0 then
      action := case when new.stage='Draft' then 'Draft saved' else 'Submitted for review' end;
      if new.stage='In review' then new.feedback:=''; end if;
    elsif tg_op='UPDATE' and old.stage='Active' and new.stage='Closed'
          and new.step=3 and old.body=new.body and length(trim(new.note))>0 then
      action := 'Deliverables accepted and invoices settled · ' || new.note;
    end if;
  elsif tg_op='UPDATE' and actor<>old.owner and old.stage='In review'
        and job=route[old.step+1] and old.body=new.body then
    if new.stage='Draft' and new.step=0 and length(trim(new.note))>0 then
      new.feedback:=job || ' · ' || new.note;
      action:='Changes requested · ' || new.note;
    elsif new.step=old.step+1 and new.stage=(case when new.step=3 then 'Active' else 'In review' end) then
      action:='Approved';
    end if;
  end if;
  if action is null then raise exception 'Transition denied'; end if;
  new.vendor:=nullif(new.body->>'vendor','');
  if coalesce(length(trim(new.body->>'title')),0)=0 then raise exception 'Title required'; end if;
  if new.stage<>'Draft' and (
    new.vendor is null or coalesce(length(trim(new.body->>'scope')),0)=0
    or nullif(new.body->>'start','') is null or nullif(new.body->>'end','') is null
    or (new.body->>'start')::date > (new.body->>'end')::date
    or jsonb_typeof(new.body->'amount') is distinct from 'number'
    or (new.body->>'amount')::numeric<0
  ) then raise exception 'Incomplete statement'; end if;
  new.updated:=clock_timestamp();
  new.history:=jsonb_build_array(to_char(new.updated at time zone 'UTC','YYYY-MM-DD HH24:MI') || ' UTC · ' || job || ' (' || actor || ') · ' || action) || new.history;
  return new;
end;
$$;
create trigger validate_agreement before insert or update on public.agreements
for each row execute function public.check_agreement();
