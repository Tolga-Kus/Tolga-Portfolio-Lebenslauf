-- V91 proposal: dedicated backend privilege group, not a login.
-- No password, service key, LOGIN, BYPASSRLS, administrative privileges or grant to clients.
-- Review provider-managed auth relations and defaults before hosted migration.
create role customer_worker_runtime nologin nosuperuser nocreatedb nocreaterole noinherit noreplication nobypassrls;
grant usage on schema customer_private,public,auth to customer_worker_runtime;
-- Only the identity/session fields needed by existing predicates, never email, passwords or tokens.
grant select(id,email_confirmed_at,is_anonymous,deleted_at,banned_until) on auth.users to customer_worker_runtime;
grant select(id,user_id,not_after) on auth.sessions to customer_worker_runtime;
create policy worker_runtime_user_read on auth.users for select to customer_worker_runtime using (true);
create policy worker_runtime_session_read on auth.sessions for select to customer_worker_runtime using (true);
grant select(tenant_id,user_id,role,active) on public.customer_memberships to customer_worker_runtime;
create policy worker_runtime_membership_read on public.customer_memberships for select to customer_worker_runtime using (true);
grant select(id,tenant_id,created_by,status,domain,goal) on public.customer_agent_orders to customer_worker_runtime;
create policy worker_runtime_order_read on public.customer_agent_orders for select to customer_worker_runtime using (true);
grant select(id,tenant_id,order_id,version,status,snapshot,updated_at) on customer_private.agent_executions to customer_worker_runtime;
grant insert(id,tenant_id,order_id,version,status,snapshot) on customer_private.agent_executions to customer_worker_runtime;
grant update(version,status,snapshot,updated_at) on customer_private.agent_executions to customer_worker_runtime;
create policy worker_runtime_execution_read on customer_private.agent_executions for select to customer_worker_runtime using (true);
create policy worker_runtime_execution_insert on customer_private.agent_executions for insert to customer_worker_runtime
 with check (status='queued' and version=0);
create policy worker_runtime_execution_update on customer_private.agent_executions for update to customer_worker_runtime
 using (status in ('queued','claimed','running'))
 with check (status in ('claimed','running','review_pending','failed','cancelled','uncertain'));
-- Trusted backend group can process multiple tenants; API/repository enforce tenant and
-- session per request. This is not a customer role or a boundary against a compromised backend.
-- No DELETE, no client role grants, no business record mutation.
