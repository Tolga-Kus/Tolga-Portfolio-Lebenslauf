-- DISPOSABLE CI ONLY. Exact current Core authority boolean semantics, never a production migration.
-- Gateway V2 has no hosted role/EXEC grant. Existing legacy runtime is used by
-- some V2 integration fixtures ONLY after their V1 scenarios have completed.
do $$ begin
 if current_database() <> 'customer_ci' or session_user <> 'postgres' then
  raise exception 'Disposable customer_ci required';
 end if;
end $$;
create function customer_private.jarvis_v2_identity_current(p_user uuid, p_session uuid)
returns boolean language sql stable security definer set search_path = '' as $$
 select exists(
  select 1 from auth.users u join auth.sessions s on s.user_id = u.id
  where u.id = p_user and s.id = p_session
    and u.email_confirmed_at is not null and not u.is_anonymous and u.deleted_at is null
    and (u.banned_until is null or u.banned_until <= statement_timestamp())
    and (s.not_after is null or s.not_after > statement_timestamp()))
$$;
revoke all on function customer_private.jarvis_v2_identity_current(uuid,uuid) from public, anon, authenticated;
grant execute on function customer_private.jarvis_v2_identity_current(uuid,uuid) to customer_jarvis_runtime;
