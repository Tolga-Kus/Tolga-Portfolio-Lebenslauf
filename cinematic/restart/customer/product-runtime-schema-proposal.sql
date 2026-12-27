-- V109 proposal only. No hosted migration or password provisioned.
-- Requires reviewed V108 product-registry-schema-proposal.sql.
create role customer_product_login nologin nosuperuser nocreatedb nocreaterole noinherit noreplication nobypassrls;
grant customer_product_runtime to customer_product_login with inherit false, set true;
create table customer_private.product_runtime_identity (
 singleton boolean primary key default true check(singleton),
 project_ref text not null check(project_ref='nflwfylmyhyxsdozkkwy')
);
insert into customer_private.product_runtime_identity(project_ref) values('nflwfylmyhyxsdozkkwy');
alter table customer_private.product_runtime_identity enable row level security;
revoke all on customer_private.product_runtime_identity from public,anon,authenticated,customer_worker_runtime,customer_jarvis_runtime,customer_product_login;
grant select on customer_private.product_runtime_identity to customer_product_runtime;
create policy product_runtime_identity_read on customer_private.product_runtime_identity for select to customer_product_runtime using (true);
-- The runtime cannot change identity, grant rights, edit or delete packages.
