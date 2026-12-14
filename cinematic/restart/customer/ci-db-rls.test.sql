-- CI ONLY: run after ci-db-bootstrap.sql in disposable PostgreSQL.
\set ON_ERROR_STOP on
begin;
insert into auth.users(id) values ('aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa'),('bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb'),('cccccccc-cccc-4ccc-8ccc-cccccccccccc');
insert into public.customer_tenants(id,name) values ('11111111-1111-4111-8111-111111111111','Test A'),('22222222-2222-4222-8222-222222222222','Test B');
insert into public.customer_memberships(tenant_id,user_id,role) values
 ('11111111-1111-4111-8111-111111111111','aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa','owner'),
 ('22222222-2222-4222-8222-222222222222','bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb','member');
insert into public.customer_workspace_items(tenant_id,kind,title) values
 ('11111111-1111-4111-8111-111111111111','task','A task'),('22222222-2222-4222-8222-222222222222','task','B task');
insert into public.customer_file_nodes(id,tenant_id,kind,name) values
 ('33333333-3333-4333-8333-333333333333','11111111-1111-4111-8111-111111111111','folder','A folder'),
 ('44444444-4444-4444-8444-444444444444','22222222-2222-4222-8222-222222222222','folder','B folder');
insert into public.customer_comms_records(tenant_id,kind,title) values
 ('11111111-1111-4111-8111-111111111111','request','A request'),('22222222-2222-4222-8222-222222222222','request','B request');
set local role authenticated;
set local request.jwt.claims = '{"sub":"aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa","is_anonymous":false}';
do $$
declare a constant uuid:='11111111-1111-4111-8111-111111111111'; b constant uuid:='22222222-2222-4222-8222-222222222222'; n integer;
begin
 if (select count(*) from public.customer_memberships)<>1 or exists(select 1 from public.customer_memberships where tenant_id<>a) then raise exception 'membership leak A'; end if;
 if (select count(*) from public.customer_workspace_items)<>1 or exists(select 1 from public.customer_workspace_items where tenant_id<>a) then raise exception 'workspace leak A'; end if;
 if (select count(*) from public.customer_file_nodes)<>1 or exists(select 1 from public.customer_file_nodes where tenant_id<>a) then raise exception 'files leak A'; end if;
 if (select count(*) from public.customer_comms_records)<>1 or exists(select 1 from public.customer_comms_records where tenant_id<>a) then raise exception 'comms leak A'; end if;
 insert into public.customer_workspace_items(tenant_id,kind,title) values(a,'task','Own task');
 update public.customer_workspace_items set status='done' where tenant_id=a; get diagnostics n=row_count;
 if n<>2 then raise exception 'own update failed'; end if;
 update public.customer_workspace_items set status='done' where tenant_id=b; get diagnostics n=row_count;
 if n<>0 then raise exception 'foreign update'; end if;
 insert into public.customer_file_nodes(tenant_id,parent_id,kind,name,body) values(a,'33333333-3333-4333-8333-333333333333','document','ok.txt','test');
 insert into public.customer_comms_records(tenant_id,kind,title,recipient,details) values(a,'draft','Own draft','test@example.invalid','test');
 begin insert into public.customer_workspace_items(tenant_id,kind,title) values(b,'task','blocked'); raise exception 'foreign workspace insert allowed'; exception when insufficient_privilege then null; end;
 begin insert into public.customer_file_nodes(tenant_id,kind,name) values(b,'folder','blocked'); raise exception 'foreign file insert allowed'; exception when insufficient_privilege then null; end;
 begin insert into public.customer_comms_records(tenant_id,kind,title) values(b,'request','blocked'); raise exception 'foreign comms insert allowed'; exception when insufficient_privilege then null; end;
 begin insert into public.customer_file_nodes(tenant_id,parent_id,kind,name) values(a,'44444444-4444-4444-8444-444444444444','folder','blocked'); raise exception 'foreign parent allowed'; exception when foreign_key_violation then null; end;
 begin update public.customer_workspace_items set tenant_id=b where tenant_id=a; raise exception 'tenant reassignment allowed'; exception when insufficient_privilege then null; end;
 begin update public.customer_memberships set role='owner' where tenant_id=b; raise exception 'membership mutation allowed'; exception when insufficient_privilege then null; end;
 begin delete from public.customer_file_nodes where tenant_id=a; raise exception 'file deletion allowed'; exception when insufficient_privilege then null; end;
 begin insert into public.customer_file_nodes(tenant_id,kind,name,body) values(a,'document','huge.txt',repeat('x',32769)); raise exception 'oversize allowed'; exception when check_violation then null; end;
 begin insert into public.customer_file_nodes(tenant_id,kind,name) values(a,'folder','A folder'); raise exception 'duplicate allowed'; exception when unique_violation then null; end;
end $$;
set local request.jwt.claims = '{"sub":"bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb","is_anonymous":false}';
do $$begin
 if (select count(*) from public.customer_workspace_items)<>1 or exists(select 1 from public.customer_workspace_items where title='Own task') then raise exception 'workspace leak B'; end if;
 if (select count(*) from public.customer_file_nodes)<>1 or (select count(*) from public.customer_comms_records)<>1 or (select count(*) from public.customer_memberships)<>1 then raise exception 'tenant leak B'; end if;
end$$;
set local request.jwt.claims = '{"sub":"cccccccc-cccc-4ccc-8ccc-cccccccccccc","is_anonymous":false}';
do $$begin
 if exists(select 1 from public.customer_memberships) or exists(select 1 from public.customer_workspace_items) or exists(select 1 from public.customer_file_nodes) or exists(select 1 from public.customer_comms_records) then raise exception 'unassigned user leak'; end if;
end$$;
set local request.jwt.claims = '{"sub":"aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa","is_anonymous":true}';
do $$begin
 if exists(select 1 from public.customer_memberships) or exists(select 1 from public.customer_workspace_items) or exists(select 1 from public.customer_file_nodes) or exists(select 1 from public.customer_comms_records) then raise exception 'anonymous identity leak'; end if;
end$$;
reset role;
update public.customer_memberships set active=false where user_id='aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa';
set local role authenticated;
set local request.jwt.claims = '{"sub":"aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa","is_anonymous":false}';
do $$begin
 if exists(select 1 from public.customer_memberships) or exists(select 1 from public.customer_workspace_items) or exists(select 1 from public.customer_file_nodes) or exists(select 1 from public.customer_comms_records) then raise exception 'revoked membership leak'; end if;
end$$;
reset role;
set local role anon;
do $$begin
 begin perform 1 from public.customer_memberships; raise exception 'anon membership read allowed'; exception when insufficient_privilege then null; end;
 begin perform 1 from public.customer_workspace_items; raise exception 'anon workspace read allowed'; exception when insufficient_privilege then null; end;
 begin perform 1 from public.customer_file_nodes; raise exception 'anon files read allowed'; exception when insufficient_privilege then null; end;
 begin perform 1 from public.customer_comms_records; raise exception 'anon comms read allowed'; exception when insufficient_privilege then null; end;
end$$;
reset role;
rollback;
\echo 'RLS fixture PASS: two tenants, unassigned, anonymous, revoked, negative writes and constraints'
