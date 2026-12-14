-- V95 candidate: separate NOLOGIN privilege group. No live provisioning.
create role customer_jarvis_runtime nologin nosuperuser nocreatedb nocreaterole noinherit noreplication nobypassrls;
grant usage on schema customer_private,public,auth to customer_jarvis_runtime;
grant select(id,email_confirmed_at,is_anonymous,deleted_at,banned_until) on auth.users to customer_jarvis_runtime;
grant select(id,user_id,not_after) on auth.sessions to customer_jarvis_runtime;
create policy native_jarvis_user_read on auth.users for select to customer_jarvis_runtime using (true);
create policy native_jarvis_session_read on auth.sessions for select to customer_jarvis_runtime using (true);
grant select(tenant_id,user_id,role,active) on public.customer_memberships to customer_jarvis_runtime;
create policy native_jarvis_membership_read on public.customer_memberships for select to customer_jarvis_runtime using (true);
grant select(id,tenant_id,created_by,status,domain,goal) on public.customer_agent_orders to customer_jarvis_runtime;
create policy native_jarvis_order_read on public.customer_agent_orders for select to customer_jarvis_runtime using (true);
grant select,insert on customer_private.jarvis_native_approvals,customer_private.jarvis_native_receipts to customer_jarvis_runtime;
create policy native_jarvis_approval_select on customer_private.jarvis_native_approvals for select to customer_jarvis_runtime using (true);
create policy native_jarvis_approval_insert on customer_private.jarvis_native_approvals for insert to customer_jarvis_runtime with check (true);
create policy native_jarvis_receipt_select on customer_private.jarvis_native_receipts for select to customer_jarvis_runtime using (true);
create policy native_jarvis_receipt_insert on customer_private.jarvis_native_receipts for insert to customer_jarvis_runtime with check (true);
-- Trusted server group sees these limited relations across tenants; API/repository
-- must enforce authorization on every statement. No UPDATE/DELETE, no owner role,
-- no private operator project, no local worker access and no client grants.
