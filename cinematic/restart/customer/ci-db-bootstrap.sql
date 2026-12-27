-- CI ONLY: disposable PostgreSQL instance; approximates Supabase Auth claims.
-- Never run this bootstrap on an existing hosted database.
\set ON_ERROR_STOP on
create role anon nologin;
create role authenticated nologin;
create schema auth;
create table auth.users(id uuid primary key);
create function auth.uid() returns uuid language sql stable as $$
 select (nullif(current_setting('request.jwt.claims',true),'')::jsonb->>'sub')::uuid 
$$;

create function auth.jwt() returns jsonb language sql stable as $$
 select coalesce(nullif(current_setting('request.jwt.claims',true),''),'{}')::jsonb
$$;
grant usage on schema auth,public to anon,authenticated;
\ir account-schema-proposal.sql
\ir workspace-schema-proposal.sql
\ir files-schema-proposal.sql
\ir comms-schema-proposal.sql
