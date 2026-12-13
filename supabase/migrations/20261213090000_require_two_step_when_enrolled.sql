-- Anyone who has set up two-step sign-in must have completed it (aal2) in
-- this session before reading or changing data. People without two-step
-- sign-in (travellers, drivers, team members who haven't enrolled) are
-- unaffected. Applied to production on 2026-12-13.

create or replace function private.mfa_satisfied()
returns boolean
language sql
stable
security definer
set search_path to ''
as $$
  select coalesce((select auth.jwt()) ->> 'aal', 'aal1') = 'aal2'
      or not exists (
        select 1 from auth.mfa_factors f
        where f.user_id = (select auth.uid()) and f.status = 'verified'
      )
$$;

create or replace function private.require_mfa()
returns void
language plpgsql
stable
security definer
set search_path to ''
as $$
begin
  if not private.mfa_satisfied() then
    raise exception 'Complete two-step sign-in first.' using errcode = '42501';
  end if;
end
$$;

revoke all on function private.mfa_satisfied() from public;
revoke all on function private.require_mfa() from public;
grant execute on function private.mfa_satisfied() to authenticated, service_role;
grant execute on function private.require_mfa() to authenticated, service_role;

-- 1. Restrictive policy on every public table. admin_team_members keeps
--    reads open so the website can tell a half-signed-in member to finish
--    two-step sign-in; its writes are covered.
do $$
declare t record;
begin
  for t in
    select c.relname from pg_class c join pg_namespace n on n.oid = c.relnamespace
    where n.nspname = 'public' and c.relkind = 'r' and c.relrowsecurity
  loop
    if t.relname = 'admin_team_members' then
      execute format('create policy "Two-step sign-in required (insert)" on public.%I as restrictive for insert to authenticated with check (private.mfa_satisfied())', t.relname);
      execute format('create policy "Two-step sign-in required (update)" on public.%I as restrictive for update to authenticated using (private.mfa_satisfied()) with check (private.mfa_satisfied())', t.relname);
      execute format('create policy "Two-step sign-in required (delete)" on public.%I as restrictive for delete to authenticated using (private.mfa_satisfied())', t.relname);
    else
      execute format('create policy "Two-step sign-in required" on public.%I as restrictive for all to authenticated using (private.mfa_satisfied()) with check (private.mfa_satisfied())', t.relname);
    end if;
  end loop;
end
$$;

-- 2. Team helpers used inside functions.
create or replace function private.current_member_id()
returns uuid language sql stable security definer set search_path to '' as $$
  select m.id from public.admin_team_members m
  where m.user_id = (select auth.uid()) and m.status = 'active' and private.mfa_satisfied()
  limit 1
$$;

create or replace function private.member_has_area(p_area text)
returns boolean language sql stable security definer set search_path to '' as $$
  select private.mfa_satisfied() and exists (
    select 1 from public.admin_team_members m
    left join public.admin_roles r on r.key = m.custom_role_key and r.base_role = m.role
    where m.user_id = (select auth.uid()) and m.status = 'active'
      and (m.role = 'owner'
        or (m.role = 'admin' and p_area in ('team_tasks', 'approvals', 'team_activity')
            and (r.key is null or p_area = any (r.permissions))))
  )
$$;

-- 3. Admin functions that check membership themselves: move each into the
--    private schema unchanged and put a same-named public wrapper in front
--    that requires two-step sign-in first.
do $$
declare
  f record;
  v_names text;
  v_body text;
begin
  for f in
    select p.oid, p.proname, pg_get_function_arguments(p.oid) args,
           pg_get_function_identity_arguments(p.oid) idargs,
           pg_get_function_result(p.oid) result, p.proretset
    from pg_proc p join pg_namespace n on n.oid = p.pronamespace
    where n.nspname = 'public' and p.proname in (
      'adjust_package_payment','admin_clear_test_data','admin_list_drivers','admin_list_rides',
      'get_admin_operations_summary','list_request_operators','record_admin_heartbeat','record_package_payment')
  loop
    select coalesce(string_agg(split_part(trim(a), ' ', 1), ', '), '')
      into v_names
      from unnest(string_to_array(nullif(f.idargs, ''), ',')) a;

    execute format('alter function public.%I(%s) rename to %I', f.proname, f.idargs, f.proname || '_impl');
    execute format('alter function public.%I(%s) set schema private', f.proname || '_impl', f.idargs);
    execute format('revoke all on function private.%I(%s) from public, anon, authenticated', f.proname || '_impl', f.idargs);
    execute format('grant execute on function private.%I(%s) to service_role', f.proname || '_impl', f.idargs);

    if f.proretset then
      v_body := format('begin perform private.require_mfa(); return query select * from private.%I(%s); end', f.proname || '_impl', v_names);
    elsif f.result = 'void' then
      v_body := format('begin perform private.require_mfa(); perform private.%I(%s); end', f.proname || '_impl', v_names);
    else
      v_body := format('begin perform private.require_mfa(); return private.%I(%s); end', f.proname || '_impl', v_names);
    end if;

    execute format(
      'create function public.%I(%s) returns %s language plpgsql security definer set search_path to '''' as %L',
      f.proname, f.args, f.result, v_body);
    execute format('revoke all on function public.%I(%s) from public, anon', f.proname, f.idargs);
    execute format('grant execute on function public.%I(%s) to authenticated, service_role', f.proname, f.idargs);
  end loop;
end
$$;
