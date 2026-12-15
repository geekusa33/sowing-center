-- Operators control which teams may incur inference charges. No client update grant.
alter table public.organizations add column ai_enabled boolean not null default false;
-- Operator migrations have no authenticated email. Record the actor explicitly.
create or replace function sow_private.log_change() returns trigger language plpgsql security definer set search_path='' as $$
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
   if tg_op='UPDATE' and old.ai_enabled is distinct from new.ai_enabled then
     detail:=detail || case when new.ai_enabled then ' · AI enabled' else ' · AI disabled' end;
   end if;
 else
   team:=new.org_id;
   detail:=case when not new.active then 'Deactivated ' when new.user_id is null then 'Invited '
    when tg_op='INSERT' or old.user_id is null then 'Joined ' else 'Updated ' end ||
    new.email||' · '||array_to_string(new.roles,', ');
 end if;
 insert into public.org_events(org_id,actor,description) values(team,coalesce(nullif(auth.email(),''),'Workspace operator'),detail);
 return new;
end $$;
update public.organizations set ai_enabled=true where id='00000000-0000-4000-8000-000000000001';
create table public.assistant_usage (
 user_id text not null default auth.uid(),
 usage_day date not null default (now() at time zone 'UTC')::date,
 slot integer not null check(slot between 1 and 30),
 primary key(user_id,usage_day,slot)
);
alter table public.assistant_usage enable row level security;
revoke all on public.assistant_usage from public,anon,authenticated;
grant select,insert(slot) on public.assistant_usage to authenticated;
create policy own_usage on public.assistant_usage for select to authenticated
 using(user_id=(select auth.uid()));
create policy reserve_own on public.assistant_usage for insert to authenticated
 with check(user_id=(select auth.uid()));

create function public.reserve_assistance(team uuid,writing boolean)
returns text language plpgsql security invoker set search_path='' as $$
declare jobs text[]; next_slot integer;
begin
 jobs:=sow_private.roles(team);
 if jobs is null or (writing and not ('Author'=any(jobs))) or
   not exists(select 1 from public.organizations where id=team and ai_enabled)
 then return 'forbidden'; end if;
 select coalesce(max(slot),0)+1 into next_slot from public.assistant_usage
 where user_id=auth.uid() and usage_day=(now() at time zone 'UTC')::date;
 if next_slot>30 then return 'limited'; end if;
 insert into public.assistant_usage(slot) values(next_slot) on conflict do nothing;
 if not found then return 'limited'; end if;
 return 'ok';
end $$;
revoke all on function public.reserve_assistance(uuid,boolean) from public,anon;
grant execute on function public.reserve_assistance(uuid,boolean) to authenticated;
