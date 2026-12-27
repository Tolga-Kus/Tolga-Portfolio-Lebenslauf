-- CI ONLY. Only run on the empty disposable PostgreSQL service after the base RLS test.
\set ON_ERROR_STOP on
begin;
alter table auth.users add column email_confirmed_at timestamptz default now(),
 add column is_anonymous boolean default false, add column deleted_at timestamptz,
 add column banned_until timestamptz;
create table auth.sessions(id uuid primary key default gen_random_uuid(),user_id uuid references auth.users,
 created_at timestamptz default now(),not_after timestamptz);
\ir pilot-session-capacity.sql
\ir agent-queue-schema-proposal.sql
\ir model-quota-schema-proposal.sql
\ir worker-storage-schema-proposal.sql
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
-- Separate owner fixture in tenant A; original two membership/session fixtures are unchanged.
insert into auth.users(id) values ('cccccccc-cccc-4ccc-8ccc-cccccccccccc');
insert into auth.sessions(user_id) values ('cccccccc-cccc-4ccc-8ccc-cccccccccccc');
insert into public.customer_memberships(user_id,tenant_id,role)
values ('cccccccc-cccc-4ccc-8ccc-cccccccccccc','71000000-0000-4000-8000-000000000001','owner');
create temporary table qa_owner on commit drop as
select m.user_id as usr,m.tenant_id as tenant,s.id as sid from public.customer_memberships m
join auth.sessions s on s.user_id=m.user_id where m.user_id='cccccccc-cccc-4ccc-8ccc-cccccccccccc';
grant select on qa_owner to authenticated;
insert into public.customer_agent_orders(tenant_id,slot,created_by,domain,goal)
select tenant,100,usr,'quality','Owner fixture' from qa_owner;
set local role authenticated;
do $$
declare a record; b record; t text; n int; checks int:=0; claim jsonb; qid uuid;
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
  -- V85: durable draft, cross-tenant read/write, immutable fields, bounded slot, cancellation.
  insert into public.customer_agent_orders(tenant_id,slot,domain,goal) values(a.tenant,1,'logistics','QA draft') returning id into qid;
  if not exists(select from public.customer_agent_orders where id=qid and created_by=a.usr and status='draft') then raise exception 'draft not persisted';end if;
  if exists(select from public.customer_agent_orders where tenant_id<>a.tenant) then raise exception 'foreign queue';end if;
  checks:=checks+2;
  begin insert into public.customer_agent_orders(tenant_id,slot,domain,goal) values(b.tenant,2,'quality','foreign draft');raise exception 'foreign create';exception when insufficient_privilege then checks:=checks+1;end;
  begin insert into public.customer_agent_orders(tenant_id,slot,domain,goal,created_by) values(a.tenant,2,'quality','spoof',b.usr);raise exception 'creator spoof';exception when insufficient_privilege then checks:=checks+1;end;
  begin insert into public.customer_agent_orders(tenant_id,slot,domain,goal,status) values(a.tenant,2,'quality','spoof','cancelled');raise exception 'status spoof';exception when insufficient_privilege then checks:=checks+1;end;
  begin insert into public.customer_agent_orders(tenant_id,slot,domain,goal) values(a.tenant,101,'quality','overflow');raise exception 'capacity bypass';exception when check_violation then checks:=checks+1;end;
  begin insert into public.customer_agent_orders(tenant_id,slot,domain,goal) values(a.tenant,1,'quality','duplicate');raise exception 'slot reused';exception when unique_violation then checks:=checks+1;end;
  begin insert into public.customer_agent_orders(tenant_id,slot,domain,goal) values(a.tenant,2,'execute','bad domain');raise exception 'domain bypass';exception when check_violation then checks:=checks+1;end;
  begin update public.customer_agent_orders set goal='mutated' where id=qid;raise exception 'mutable goal';exception when insufficient_privilege then checks:=checks+1;end;
  begin update public.customer_agent_orders set status='running' where id=qid;raise exception 'dispatch bypass';exception when insufficient_privilege or check_violation then checks:=checks+1;end;
  update public.customer_agent_orders set status='cancelled' where tenant_id=b.tenant;
  get diagnostics n=row_count;if n<>0 then raise exception 'foreign cancel';end if;
  delete from public.customer_agent_orders where id=qid;
  get diagnostics n=row_count;if n<>0 then raise exception 'delete live draft';end if;
  if a.slot=1 then
   update public.customer_agent_orders set status='cancelled' where slot=100;
   get diagnostics n=row_count;if n<>0 then raise exception 'member cancelled owner draft';end if;
   checks:=checks+1;
  end if;
  update public.customer_agent_orders set status='cancelled' where id=qid;
  get diagnostics n=row_count;if n<>1 then raise exception 'cancel failed';end if;
  update public.customer_agent_orders set status='draft' where id=qid;
  get diagnostics n=row_count;if n<>0 then raise exception 'cancelled reopened';end if;
  delete from public.customer_agent_orders where id=qid;
  get diagnostics n=row_count;if n<>1 then raise exception 'cancelled cleanup failed';end if;
  insert into public.customer_agent_orders(tenant_id,slot,domain,goal) values(a.tenant,1,'quality','Reusable slot');
  checks:=checks+6;
  -- V86: daily budget slots, immutable reservations and per-tenant isolation.
  insert into public.customer_model_quota(tenant_id,slot) select a.tenant,i from generate_series(1,12)i;
  if (select count(slot) from public.customer_model_quota where tenant_id=a.tenant)<>12 then raise exception 'quota capacity';end if;
  if exists(select slot from public.customer_model_quota where tenant_id<>a.tenant) then raise exception 'foreign quota visible';end if;
  begin insert into public.customer_model_quota(tenant_id,slot) values(b.tenant,1);raise exception 'foreign reserve';exception when insufficient_privilege then checks:=checks+1;end;
  begin insert into public.customer_model_quota(tenant_id,slot) values(a.tenant,13);raise exception 'quota cap bypass';exception when check_violation then checks:=checks+1;end;
  begin insert into public.customer_model_quota(tenant_id,slot) values(a.tenant,1);raise exception 'duplicate quota slot';exception when unique_violation then checks:=checks+1;end;
  begin insert into public.customer_model_quota(tenant_id,slot,quota_day) values(a.tenant,1,current_date+1);raise exception 'quota date spoof';exception when insufficient_privilege then checks:=checks+1;end;
  begin insert into public.customer_model_quota(tenant_id,slot,reserved_by) values(a.tenant,1,b.usr);raise exception 'quota identity spoof';exception when insufficient_privilege then checks:=checks+1;end;
  begin delete from public.customer_model_quota where tenant_id=a.tenant;raise exception 'quota reset';exception when insufficient_privilege then checks:=checks+1;end;
  begin update public.customer_model_quota set slot=2 where tenant_id=a.tenant;raise exception 'quota editable';exception when insufficient_privilege then checks:=checks+1;end;
  checks:=checks+2;
  for i in 1..5 loop
   perform set_config('request.jwt.claims',(case i when 1 then claim-'session_id' when 2 then claim||jsonb_build_object('session_id',b.sid) when 4 then claim||jsonb_build_object('exp',1) when 3 then claim||'{"is_anonymous":true}' else claim||jsonb_build_object('session_id',gen_random_uuid()) end)::text,true);
   if exists(select from public.customer_memberships) or exists(select from public.customer_workspace_items) or exists(select from public.customer_file_nodes) or exists(select from public.customer_comms_records) or exists(select from public.customer_agent_orders) or exists(select slot from public.customer_model_quota) then raise exception 'session leaked %',i;end if;
   checks:=checks+1;
  end loop;
 end loop;
 -- Owner of tenant A can cancel another member's saved draft, not a foreign tenant.
 select * into a from pg_temp.qa_owner;
 perform set_config('request.jwt.claims',jsonb_build_object('exp',extract(epoch from now())::bigint+3600,'sub',a.usr,'is_anonymous',false,'session_id',a.sid)::text,true);
 update public.customer_agent_orders set status='cancelled' where tenant_id=a.tenant and slot=1;
 get diagnostics n=row_count;if n<>1 then raise exception 'owner cancel denied';end if;
 if exists(select from public.customer_agent_orders where tenant_id<>a.tenant) then raise exception 'owner foreign read';end if;
 checks:=checks+2;
 perform set_config('customer.checks',checks::text,true);
end$$;
reset role;
update public.customer_memberships set active=false where user_id=(select usr from pg_temp.qa_meta where slot=1);
set local role authenticated;
do $$begin
 perform set_config('request.jwt.claims',(select jsonb_build_object('exp',extract(epoch from now())::bigint + 3600,'sub',usr,'session_id',sid,'is_anonymous',false)::text from pg_temp.qa_meta where slot=1),true);
 if exists(select from public.customer_memberships) or exists(select from public.customer_workspace_items) or exists(select from public.customer_file_nodes) or exists(select from public.customer_comms_records) or exists(select from public.customer_agent_orders) or exists(select slot from public.customer_model_quota) then raise exception 'revocation failure';end if;
end$$;
reset role;
select current_setting('customer.checks')::int as checks,true as revocation_ok;

-- V88: private storage schema, tenant/order FK, replay and journal constraints.
do $$
declare o record; sid uuid; eid uuid:=gen_random_uuid(); duplicate_id uuid:=gen_random_uuid(); foreign_id uuid:=gen_random_uuid(); snap jsonb; n int;
begin
 select * into o from public.customer_agent_orders where tenant_id='71000000-0000-4000-8000-000000000002' and slot=1;
 select id into sid from auth.sessions where user_id=o.created_by limit 1;
 snap:=jsonb_build_object('id',eid,'tenantId',o.tenant_id,'orderId',o.id,'requester',o.created_by,'sessionId',sid,'domain',o.domain,'goal',o.goal,'mode','local_plan','approvalExpires',floor(extract(epoch from statement_timestamp())*1000)::bigint+600000,'status','queued','version',0,'lease',null,'result',null,'events',jsonb_build_array(jsonb_build_object('event','queued','at',1)));
 insert into customer_private.agent_executions(id,tenant_id,order_id,version,status,snapshot) values(eid,o.tenant_id,o.id,0,'queued',snap);
 begin
  insert into customer_private.agent_executions(id,tenant_id,order_id,version,status,snapshot)
  values(duplicate_id,o.tenant_id,o.id,0,'queued',snap||jsonb_build_object('id',duplicate_id));
  raise exception 'duplicate execution accepted';
 exception when unique_violation then null;end;
 begin
  insert into customer_private.agent_executions(id,tenant_id,order_id,version,status,snapshot)
  values(foreign_id,'71000000-0000-4000-8000-000000000001',o.id,0,'queued',snap||jsonb_build_object('id',foreign_id,'tenantId','71000000-0000-4000-8000-000000000001'));
  raise exception 'foreign order accepted';
 exception when foreign_key_violation then null;end;
 begin
  update customer_private.agent_executions set version=1 where id=eid;
  raise exception 'version mismatch accepted';
 exception when check_violation then null;end;
 begin
  update customer_private.agent_executions set snapshot=snapshot||'{"events":[]}'::jsonb where id=eid;
  raise exception 'journal mismatch accepted';
 exception when check_violation then null;end;
 update customer_private.agent_executions set version=1,status='claimed',snapshot=snap||jsonb_build_object('version',1,'status','claimed','events',(snap->'events')||jsonb_build_array(jsonb_build_object('event','claimed','at',2))) where id=eid and version=0;
 get diagnostics n=row_count;if n<>1 then raise exception 'CAS did not persist';end if;
 update customer_private.agent_executions set updated_at=now() where id=eid and version=0;
 get diagnostics n=row_count;if n<>0 then raise exception 'stale CAS succeeded';end if;
end$$;
set local role authenticated;
do $$begin
 begin perform 1 from customer_private.agent_executions;raise exception 'client reads private execution';exception when insufficient_privilege then null;end;
 begin update customer_private.agent_executions set status='queued';raise exception 'client mutates private execution';exception when insufficient_privilege then null;end;
end$$;
reset role;
\echo 'V88 private execution schema checks passed'

rollback;
\echo 'Session and capacity checks passed'
