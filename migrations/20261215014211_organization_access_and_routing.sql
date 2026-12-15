-- Preserve existing records in an isolated workspace. No public "claim admin" path.
create table public.organizations (
 id uuid primary key default gen_random_uuid(),
 name text not null check(length(trim(name)) between 1 and 90),
 industry text not null default '' check(length(industry)<=100),
 founder text default auth.uid(),
 procurement numeric default 0 check(procurement>=0),
 finance numeric default 0 check(finance>=0),
 legal numeric check(legal>=0)
);
insert into public.organizations(id,name,founder)
select '00000000-0000-4000-8000-000000000001','My organization',
 case when count(*)=1 then min(user_id) end from public.members where role='Author';

create table public.seats (
 id uuid primary key default gen_random_uuid(),
 org_id uuid not null references public.organizations,
 user_id text,
 invited_to text,
 email text not null check(email=lower(trim(email)) and length(email) between 3 and 320),
 roles text[] not null check(cardinality(roles)>0 and array_ndims(roles)=1 and roles <@
  array['Admin','Author','Department lead','Procurement','Finance','Legal','Viewer']::text[]),
 active boolean not null default true,
 expires timestamptz default now()+interval '7 days',
 unique(org_id,email), unique(org_id,user_id)
);
create index seats_user on public.seats(user_id);
create index seats_email on public.seats(email);
insert into public.seats(org_id,user_id,email,roles,expires)
select o.id,m.user_id,coalesce(lower(u.email),lower(m.user_id)||'@legacy.invalid'),
 case when o.founder=m.user_id then array['Admin',m.role] else array[m.role] end,null
from public.members m cross join public.organizations o left join auth."user" u on u.id=m.user_id;

create table public.org_events (
 id bigint generated always as identity primary key,
 org_id uuid not null references public.organizations,
 happened timestamptz default now() not null,
 actor text not null, description text not null
);
create index events_team on public.org_events(org_id,id);
alter table public.organizations enable row level security;
alter table public.seats enable row level security;
alter table public.org_events enable row level security;
revoke all on public.organizations,public.seats,public.org_events from public,anon,authenticated;
grant select,insert(name,industry),update(name,industry,procurement,finance,legal) on public.organizations to authenticated;
grant select,insert(org_id,email,roles),update(roles,active,expires,user_id) on public.seats to authenticated;
grant select on public.org_events to authenticated;

-- A narrow private lookup avoids recursive policies on the membership table.
create schema sow_private;
revoke all on schema sow_private from public;
grant usage on schema sow_private to authenticated;
create function sow_private.roles(team uuid) returns text[] language sql stable security definer
set search_path='' as $$
 select roles from public.seats where org_id=team and user_id=(select auth.uid()) and active
$$;
revoke all on function sow_private.roles(uuid) from public;
grant execute on function sow_private.roles(uuid) to authenticated;
create policy team_info on public.organizations for select to authenticated
 using (sow_private.roles(id) is not null);
create policy found_team on public.organizations for insert to authenticated
 with check (founder=(select auth.uid()) and (select auth.jwt()->>'email_verified')='true');
create policy manage_team on public.organizations for update to authenticated
 using ('Admin'=any(sow_private.roles(id)));
create policy view_seats on public.seats for select to authenticated using (
 user_id=(select auth.uid()) or 'Admin'=any(sow_private.roles(org_id)) or
 (user_id is null and active and expires>now() and email=lower((select auth.email())) and (select auth.jwt()->>'email_verified')='true'));
create policy invite on public.seats for insert to authenticated
 with check ('Admin'=any(sow_private.roles(org_id)));
create policy manage_or_join on public.seats for update to authenticated
 using ('Admin'=any(sow_private.roles(org_id)) or
  (user_id is null and active and expires>now() and email=lower((select auth.email())) and (select auth.jwt()->>'email_verified')='true'))
 with check ('Admin'=any(sow_private.roles(org_id)) or user_id=(select auth.uid()));
create policy view_events on public.org_events for select to authenticated
 using ('Admin'=any(sow_private.roles(org_id)));

create function sow_private.guard_seat() returns trigger language plpgsql set search_path='' as $$
begin
 if tg_op='INSERT' then
   select name into new.invited_to from public.organizations where id=new.org_id;
   return new;
 end if;
 if old.user_id=auth.uid() then raise exception 'Cannot change your own access'; end if;
 if old.active and 'Admin'=any(old.roles) and old.user_id is not null
   and (not new.active or not ('Admin'=any(new.roles))) then
   -- Serialize removals and check the actor is still an active administrator.
   perform 1 from public.organizations where id=old.org_id for update;
   if not exists(select 1 from public.seats where org_id=old.org_id
     and user_id=auth.uid() and active and 'Admin'=any(roles)) then
     raise exception 'Another active administrator is required';
   end if;
 end if;
 if new.user_id is distinct from old.user_id then
   if old.user_id is not null or new.user_id is distinct from auth.uid()
      or old.email is distinct from lower(auth.email()) or (auth.jwt()->>'email_verified') is distinct from 'true'
      or not old.active or old.expires is null or old.expires<=now()
      or old.roles<>new.roles or not new.active then raise exception 'Invitation invalid'; end if;
   new.expires:=null;
 elsif not coalesce('Admin'=any(sow_private.roles(old.org_id)),false) then
   raise exception 'Admin access required';
 elsif old.user_id is null then
   new.expires:=now()+interval '7 days';
 end if;
 return new;
end $$;
create trigger guard_access before insert or update on public.seats for each row execute function sow_private.guard_seat();

-- Trigger-only writes. Clients cannot supply event identities or grant founder seats.
create function sow_private.log_change() returns trigger language plpgsql security definer set search_path='' as $$
declare team uuid; detail text;
begin
 if tg_table_name='organizations' then
   team:=new.id;
   if tg_op='INSERT' then
     insert into public.seats(org_id,user_id,email,roles,expires)
      values(new.id,new.founder,lower(auth.email()),array['Admin','Author'],null);
   end if;
   detail:=case when tg_op='INSERT' then 'Created ' else 'Updated ' end || new.name ||
    ' · Procurement '||coalesce(new.procurement::text,'off')||' · Finance '||coalesce(new.finance::text,'off')||' · Legal '||coalesce(new.legal::text,'off');
 else
   team:=new.org_id;
   detail:=case when not new.active then 'Deactivated ' when new.user_id is null then 'Invited '
    when tg_op='INSERT' or old.user_id is null then 'Joined ' else 'Updated ' end ||
    new.email||' · '||array_to_string(new.roles,', ');
 end if;
 insert into public.org_events(org_id,actor,description) values(team,auth.email(),detail);
 return new;
end $$;
revoke all on function sow_private.log_change() from public,anon,authenticated;
create trigger organization_events after insert or update on public.organizations for each row execute function sow_private.log_change();
create trigger membership_events after insert or update on public.seats for each row execute function sow_private.log_change();

alter table public.vendors add column org_id uuid not null default '00000000-0000-4000-8000-000000000001' references public.organizations;
alter table public.agreements add column org_id uuid not null default '00000000-0000-4000-8000-000000000001' references public.organizations;
alter table public.agreements add column route text[] not null default array['Department lead','Procurement','Finance'];
alter table public.vendors alter column org_id drop default;
alter table public.agreements alter column org_id drop default;
alter table public.agreements drop constraint agreements_vendor_fkey,drop constraint agreements_step_check;
alter table public.agreements add check(step between 0 and cardinality(route));
alter table public.vendors drop constraint vendors_pkey;
drop index public.vendor_names;
alter table public.vendors add primary key(org_id,name);
create unique index vendor_names on public.vendors(org_id,lower(trim(name)));
alter table public.agreements add foreign key(org_id,vendor) references public.vendors(org_id,name);
create index agreement_workspace on public.agreements(org_id,vendor);
grant insert(org_id) on public.vendors,public.agreements to authenticated;
drop policy vendor_read on public.vendors;
drop policy vendor_edit on public.vendors;
drop policy vendor_add on public.vendors;
drop policy team_read on public.agreements;
drop policy team_update on public.agreements;
drop policy author_create on public.agreements;
create policy read_directory on public.vendors for select to authenticated using(sow_private.roles(org_id) is not null);
create policy add_supplier on public.vendors for insert to authenticated with check(sow_private.roles(org_id) && array['Author','Procurement']);
create policy edit_supplier on public.vendors for update to authenticated using(sow_private.roles(org_id) && array['Author','Procurement']);
create policy read_work on public.agreements for select to authenticated using(sow_private.roles(org_id) is not null);
create policy create_work on public.agreements for insert to authenticated with check(owner=(select auth.uid()) and 'Author'=any(sow_private.roles(org_id)));
create policy update_work on public.agreements for update to authenticated using(sow_private.roles(org_id) is not null) with check(sow_private.roles(org_id) is not null);
create or replace function public.check_agreement() returns trigger language plpgsql
set search_path = '' as $$
declare
  actor text := auth.uid();
  job text;
  action text;
  jobs text[]; value_usd numeric;
begin
  jobs:=sow_private.roles(new.org_id);
  if jobs is null then raise exception 'Membership required'; end if;
  if actor=new.owner and 'Author'=any(jobs) then
    job:='Author';
    if new.stage in ('Draft','In review') then
      value_usd:=coalesce(nullif(new.body->>'amount','')::numeric,0);
      select array_remove(array['Department lead',
        case when value_usd>=procurement then 'Procurement' end,
        case when value_usd>=finance then 'Finance' end,
        case when value_usd>=legal then 'Legal' end],null)
        into strict new.route from public.organizations where id=new.org_id;
    end if;
  elsif tg_op='UPDATE' and old.route[old.step+1]=any(jobs) then
    job:=old.route[old.step+1];
  end if;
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
          and new.step=cardinality(new.route) and old.body=new.body and length(trim(new.note))>0 then
      action := 'Deliverables accepted and invoices settled · ' || new.note;
    end if;
  elsif tg_op='UPDATE' and actor<>old.owner and old.stage='In review'
        and job=old.route[old.step+1] and old.body=new.body then
    if new.stage='Draft' and new.step=0 and length(trim(new.note))>0 then
      new.feedback:=job || ' · ' || new.note;
      action:='Changes requested · ' || new.note;
    elsif new.step=old.step+1 and new.stage=(case when new.step=cardinality(new.route) then 'Active' else 'In review' end) then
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
