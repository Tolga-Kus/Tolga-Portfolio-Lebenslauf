-- CI ONLY. Only run on the empty disposable PostgreSQL service after the base RLS test.
\set ON_ERROR_STOP on
begin;
alter table auth.users add column email_confirmed_at timestamptz default now(),
 add column is_anonymous boolean default false, add column deleted_at timestamptz,
 add column banned_until timestamptz;
create table auth.sessions(id uuid primary key default gen_random_uuid(),user_id uuid references auth.users,
 created_at timestamptz default now(),not_after timestamptz);
\ir pilot-session-capacity.sql
insert into auth.users(id) values ('aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa'),('bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb');
insert into auth.sessions(user_id) select id from auth.users;
insert into public.customer_tenants(id,name) values
 ('71000000-0000-4000-8000-000000000001','QA A'),('71000000-0000-4000-8000-000000000002','QA B');
insert into public.customer_memberships(user_id,tenant_id,role) values
 ('aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa','71000000-0000-4000-8000-000000000001','member'),
 ('bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb','71000000-0000-4000-8000-000000000002','member');
insert into public.customer_workspace_items(tenant_id,kind,title) select id,'task','Inventory' from public.customer_tenants;
insert into public.customer_comms_records(tenant_id,kind,title) select id,'request','Sample' from public.customer_tenants;
insert into public.customer_file_nodes(tenant_id,kind,name) select id,'folder','Files' from public.customer_tenants;
-- Test the same live-session SQL boundary as the pilot, using only fixture identities.
set local statement_timeout='15s';
create temporary table qa_meta(slot int, tenant uuid, usr uuid, sid uuid) on commit drop;
insert into qa_meta
select row_number() over(order by m.tenant_id), m.tenant_id,m.user_id,
 (select s.id from auth.sessions s where s.user_id=m.user_id order by s.created_at desc limit 1)
 from public.customer_memberships m where m.tenant_id in ('71000000-0000-4000-8000-000000000001','71000000-0000-4000-8000-000000000002') and active;
grant select on qa_meta to authenticated;
set local role authenticated;
do $$
declare a record; b record; t text; n int; checks int:=0; claim jsonb;
begin
 if (select count(*) from pg_temp.qa_meta)<>2 then raise exception 'expected just two pilots'; end if;
 for a in select * from pg_temp.qa_meta loop
  select * into b from pg_temp.qa_meta where slot<>a.slot;
  if a.usr=b.usr or a.sid is null or a.tenant=b.tenant then raise exception 'identities'; end if;
  claim:=jsonb_build_object('exp',extract(epoch from now())::bigint + 3600,'sub',a.usr,'is_anonymous',false,'session_id',a.sid);
  perform set_config('request.jwt.claims',claim::text,true);
  foreach t in array array['customer_memberships','customer_workspace_items','customer_file_nodes','customer_comms_records'] loop
   execute format('select count(*) from public.%I',t) into n;
   if n<>1 then raise exception 'row count %, %',t,n; end if;
   execute format('select count(*) from public.%I where tenant_id<>$1',t) into n using a.tenant;
   if n<>0 then raise exception 'foreign rows %',t;end if;
   checks:=checks+2;
  end loop;
  begin
   update public.customer_memberships set role='owner' where tenant_id=a.tenant;
   raise exception 'writable membership';
  exception when insufficient_privilege then checks:=checks+1;end;
  update public.customer_workspace_items set status='doing' where tenant_id=a.tenant;
  get diagnostics n = row_count; if n<>1 then raise exception 'no update'; end if;
  update public.customer_workspace_items set status='doing' where tenant_id=b.tenant;
  get diagnostics n = row_count; if n<>0 then raise exception 'foreign update';end if;
  checks:=checks+2;
  begin insert into public.customer_workspace_items(tenant_id,kind,title) values(b.tenant,'task','wrong tenant');raise exception 'foreign workspace';exception when insufficient_privilege then checks:=checks+1;end;
  begin insert into public.customer_file_nodes(tenant_id,kind,name) values(b.tenant,'folder','wrong tenant');raise exception 'foreign file';exception when insufficient_privilege then checks:=checks+1;end;
  begin insert into public.customer_comms_records(tenant_id,kind,title) values(b.tenant,'request','wrong tenant');raise exception 'foreign comms';exception when insufficient_privilege then checks:=checks+1;end;
  begin insert into public.customer_comms_records(tenant_id,kind,title) values(a.tenant,'request',repeat(' ',151)||'x');raise exception 'padded title';exception when check_violation then checks:=checks+1;end;
  begin insert into public.customer_file_nodes(tenant_id,kind,name,body) values(a.tenant,'document','size.txt',repeat('a',32769));raise exception 'oversize';exception when check_violation then checks:=checks+1;end;
  insert into public.customer_workspace_items(tenant_id,kind,title) select a.tenant,'task','qa-'||s from generate_series(1,99)s;
  insert into public.customer_file_nodes(tenant_id,kind,name) select a.tenant,'folder','qa-'||s from generate_series(1,99)s;
  insert into public.customer_comms_records(tenant_id,kind,title) select a.tenant,'request','qa-'||s from generate_series(1,99)s;
  if (select count(*) from public.customer_workspace_items)<>100 or (select count(*) from public.customer_file_nodes)<>100 or (select count(*) from public.customer_comms_records)<>100 then raise exception 'capacity'; end if;
  checks:=checks+3;
  begin insert into public.customer_workspace_items(tenant_id,kind,title) values(a.tenant,'task','too many');raise exception 'too many workspace';exception when check_violation then checks:=checks+1;end;
  begin insert into public.customer_file_nodes(tenant_id,kind,name) values(a.tenant,'folder','too many');raise exception 'too many files';exception when check_violation then checks:=checks+1;end;
  begin insert into public.customer_comms_records(tenant_id,kind,title) values(a.tenant,'request','too many');raise exception 'too many comms';exception when check_violation then checks:=checks+1;end;
  for i in 1..5 loop
   perform set_config('request.jwt.claims',(case i when 1 then claim-'session_id' when 2 then claim||jsonb_build_object('session_id',b.sid) when 4 then claim||jsonb_build_object('exp',1) when 3 then claim||'{"is_anonymous":true}' else claim||jsonb_build_object('session_id',gen_random_uuid()) end)::text,true);
   if exists(select from public.customer_memberships) or exists(select from public.customer_workspace_items) or exists(select from public.customer_file_nodes) or exists(select from public.customer_comms_records) then raise exception 'session leaked %',i;end if;
   checks:=checks+1;
  end loop;
 end loop;
 perform set_config('customer.checks',checks::text,true);
end$$;
reset role;
update public.customer_memberships set active=false where user_id=(select usr from pg_temp.qa_meta where slot=1);
set local role authenticated;
do $$begin
 perform set_config('request.jwt.claims',(select jsonb_build_object('exp',extract(epoch from now())::bigint + 3600,'sub',usr,'session_id',sid,'is_anonymous',false)::text from pg_temp.qa_meta where slot=1),true);
 if exists(select from public.customer_memberships) or exists(select from public.customer_workspace_items) or exists(select from public.customer_file_nodes) or exists(select from public.customer_comms_records) then raise exception 'revocation failure';end if;
end$$;
reset role;
select current_setting('customer.checks')::int as checks,true as revocation_ok;

rollback;
\echo 'Session and capacity checks passed'
