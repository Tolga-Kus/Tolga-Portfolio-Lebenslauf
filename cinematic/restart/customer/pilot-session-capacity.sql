-- Customer Cloud only. Apply after customer_portal_initial_schema.
-- Keep the Auth session check private. It accepts no user-supplied identity.
create schema customer_private;
revoke all on schema customer_private from public, anon, authenticated;
create index customer_memberships_by_user on public.customer_memberships(user_id, tenant_id);
create index customer_files_by_parent on public.customer_file_nodes(tenant_id, parent_id, parent_kind);

create function customer_private.current_session_active()
returns boolean language sql stable security definer set search_path = '' as $$
 select exists (
   select 1
   from auth.sessions s join auth.users u on u.id = s.user_id
   where s.user_id = auth.uid()
     and s.id = nullif(auth.jwt()->>'session_id','')::uuid
     and (auth.jwt()->>'exp')::bigint > extract(epoch from statement_timestamp())
     and (s.not_after is null or s.not_after > statement_timestamp())
     and u.email_confirmed_at is not null and u.is_anonymous is false
     and u.deleted_at is null and (u.banned_until is null or u.banned_until <= statement_timestamp())
 )
$$;
revoke all on function customer_private.current_session_active() from public, anon, authenticated;
grant execute on function customer_private.current_session_active() to authenticated;
-- All workspace, file and communication policies require a visible active membership.
create policy customer_membership_live_session on public.customer_memberships
 as restrictive for select to authenticated using ((select customer_private.current_session_active()));

-- Close the whitespace loophole in btrim-only length checks.
alter table public.customer_workspace_items add constraint workspace_title_bound check (char_length(title) <= 150);
alter table public.customer_comms_records add constraint comms_title_bound check (char_length(title) <= 150);

-- The invite-only pilot displays at most 100 records of each type per company.
-- Check after RLS. Lock per tenant and table. PostgREST runs at READ COMMITTED.
-- Existing entries are retained. The trigger does not permit deletes or edits.
create function customer_private.check_pilot_capacity()
returns trigger language plpgsql volatile security invoker set search_path = '' as $$
declare used bigint;
begin
 if tg_table_schema <> 'public' or tg_table_name not in
    ('customer_workspace_items','customer_file_nodes','customer_comms_records') then
   raise exception 'Unexpected pilot table';
 end if;
 if current_setting('transaction_isolation') not in ('read committed','read uncommitted') then
   raise exception 'Pilot inserts require a fresh statement snapshot';
 end if;
 perform pg_advisory_xact_lock(hashtextextended(tg_table_name || new.tenant_id::text,0));
 execute format('select count(*) from (select 1 from public.%I where tenant_id=$1 limit 101) as entries',tg_table_name)
   into used using new.tenant_id;
 if used > 100 then
   raise exception using errcode='23514', message='Customer pilot capacity reached';
 end if;
 return null;
end
$$;
revoke all on function customer_private.check_pilot_capacity() from public,anon,authenticated;
create trigger workspace_pilot_capacity after insert on public.customer_workspace_items
 for each row execute function customer_private.check_pilot_capacity();
create trigger files_pilot_capacity after insert on public.customer_file_nodes
 for each row execute function customer_private.check_pilot_capacity();
create trigger comms_pilot_capacity after insert on public.customer_comms_records
 for each row execute function customer_private.check_pilot_capacity();
