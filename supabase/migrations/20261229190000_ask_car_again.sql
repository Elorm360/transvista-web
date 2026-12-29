-- Staff can ask a car company again after it declined or ran out of time.

create function public.transport_ask_again(p_booking uuid, p_job uuid)
returns boolean language plpgsql set search_path to '' as $$
begin
  perform 1 from public.transport_bookings
    where id = p_booking and status = 'no_partner' and travel_date >= current_date for update;
  if not found then return false; end if;
  update public.transport_jobs set status = 'offered', offered_at = now(), expires_at = private.transport_offer_expiry(now()),
      responded_at = null, decline_reason = null
    where id = p_job and booking_id = p_booking and status in ('declined','expired','withdrawn');
  if not found then return false; end if;
  update public.transport_bookings set status = 'searching', updated_at = now() where id = p_booking;
  return true;
end $$;
revoke all on function public.transport_ask_again(uuid, uuid) from public, anon, authenticated;
grant execute on function public.transport_ask_again(uuid, uuid) to service_role;

-- Same as before, plus 'ask_car_again'.
create or replace function public.trip_admin_action(p_plan uuid, p_action text, p_id uuid default null, p jsonb default '{}')
returns boolean language plpgsql set search_path to '' as $$
declare v_plan public.trip_plans; v_job uuid;
begin
  select * into v_plan from public.trip_plans where id = p_plan and status = 'open' for update;
  if v_plan.id is null then return false; end if;

  if p_action = 'cancel' then
    update public.trip_jobs set status = 'withdrawn' where plan_id = p_plan and status = 'offered';
    if v_plan.transport_id is not null then perform public.transport_admin_booking(v_plan.transport_id, 'cancel'); end if;
    update public.trip_plans set status = 'cancelled', updated_at = now() where id = p_plan;
  elsif p_action = 'complete' then
    if private.trip_state(p_plan) <> 'confirmed' then return false; end if;
    if v_plan.transport_id is not null then perform public.transport_admin_booking(v_plan.transport_id, 'complete'); end if;
    update public.trip_plans set status = 'completed', updated_at = now() where id = p_plan;
  elsif p_action = 'ask_again' then
    update public.trip_jobs set status = 'offered', expires_at = private.transport_offer_expiry(now()), responded_at = null, decline_reason = null
      where id = p_id and plan_id = p_plan and status in ('declined','expired');
    return found;
  elsif p_action = 'ask_car_again' then
    return v_plan.transport_id is not null and public.transport_ask_again(v_plan.transport_id, p_id);
  elsif p_action = 'remove' then
    update public.trip_plan_items set status = 'removed' where id = p_id and plan_id = p_plan and status in ('active','quoted') returning job_id into v_job;
    if not found then return false; end if;
    update public.trip_jobs j set status = 'withdrawn' where j.id = v_job and j.status in ('offered','accepted')
      and not exists (select 1 from public.trip_plan_items i where i.job_id = j.id and i.status = 'active');
  elsif p_action = 'remove_transport' then
    return v_plan.transport_id is not null and public.transport_admin_booking(v_plan.transport_id, 'cancel');
  elsif p_action = 'quote' then
    insert into public.trip_plan_items (plan_id, kind, name, partner_name, partner_phone, quantity, unit_label, cost, price, status)
      values (p_plan, 'extra', p->>'name', nullif(p->>'partner', ''), nullif(p->>'phone', ''), 1, 'group',
        (p->>'cost')::numeric, (p->>'price')::numeric, 'quoted');
    update public.trip_plans set request_done = true, updated_at = now() where id = p_plan;
  elsif p_action = 'request_done' then
    update public.trip_plans set request_done = true, updated_at = now() where id = p_plan;
  else return false;
  end if;
  return true;
end $$;
