-- #671 proposal: narrow Auth identity lookup for trusted server runtime groups.
-- Supabase gives postgres USAGE on schema auth WITHOUT grant option, so a direct
-- "grant usage on schema auth" to a runtime role is silently ineffective
-- ("no privileges were granted"). Runtime roles therefore get no auth schema,
-- table, column or policy access at all. They may only read the identity state of
-- ONE exact (user, session) pair through this definer function. No email, token,
-- password or metadata column is returned. Apply after pilot-session-capacity.sql.
create function customer_private.runtime_session_identity(p_user uuid, p_session uuid)
returns table(id uuid, user_id uuid, not_after timestamptz, email_confirmed_at timestamptz,
  is_anonymous boolean, deleted_at timestamptz, banned_until timestamptz)
language sql stable security definer set search_path = '' rows 1 as $$
 select s.id, s.user_id, s.not_after, u.email_confirmed_at, u.is_anonymous, u.deleted_at, u.banned_until
 from auth.sessions s join auth.users u on u.id = s.user_id
 where s.id = p_session and s.user_id = p_user
$$;
revoke all on function customer_private.runtime_session_identity(uuid,uuid) from public, anon, authenticated;
-- EXECUTE is granted only by each runtime role proposal to its own NOLOGIN group.
