-- Custom trips: pay the deposit and the rest online, count children, and warn
-- when a day has too much in it. Extends the online payments from the
-- transvista-mobile repo with a third kind, 'plan'.

alter table public.trip_plans
  -- online_payments points at a number, so each trip gets one.
  add column payment_no bigint generated always as identity unique,
  add column amount_paid numeric(12,2) not null default 0 check (amount_paid >= 0),
  -- Children are already counted in residents and visitors.
  add column children int not null default 0 check (children >= 0 and children <= residents + visitors),
  add column confirmed_email_at timestamptz;
-- Roughly how long it takes. Empty means it does not use up the day.
alter table public.trip_services add column hours numeric(4,1) check (hours > 0 and hours <= 24);
alter table public.trip_plan_items add column hours numeric(4,1);

alter table public.online_payments drop constraint online_payments_request_kind_check;
alter table public.online_payments add constraint online_payments_request_kind_check
  check (request_kind in ('package', 'custom', 'plan'));

-- What to pay now: half to hold the trip, and everything from 7 days before it.
-- Nothing is due until every part is confirmed.
create function private.trip_due(p_plan uuid)
returns numeric language sql stable set search_path to '' as $$
  select case
    when p.status <> 'open' or p.travel_date < current_date or private.trip_state(p.id) <> 'confirmed' then 0
    when p.travel_date - current_date <= 7 then greatest(t.total - p.amount_paid, 0)
    when p.amount_paid <= 0 then ceil(t.total * 0.5)
    else greatest(t.total - p.amount_paid, 0) end::numeric(12,2)
  from public.trip_plans p cross join lateral (select private.trip_total(p.id) as total) t
  where p.id = p_plan
$$;

create or replace function public.online_payment_due(p_kind text, p_reference text)
returns table (
  request_kind text, request_id bigint, booking_reference text, title text,
  traveller_user_id uuid, full_name text, email text,
  currency text, total numeric, amount_paid numeric, amount_due numeric,
  payable boolean, reason text
)
language plpgsql stable security definer set search_path = '' as $$
declare
begin
  if p_kind = 'package' then
    return query
    with r as (select * from public.package_reservations where reference = p_reference)
    select 'package'::text, r.id, r.reference, r.package_title,
           r.traveller_user_id, r.full_name, r.email, r.currency,
           r.total_price::numeric, r.amount_paid::numeric,
           d.due, d.due > 0 and d.why is null, coalesce(d.why, case when d.due <= 0 then 'Nothing is due on this booking right now.' end)
    from r
    cross join lateral (
      select
        case
          when r.payment_request_amount > 0 and r.payment_status in ('payment-requested', 'deposit-requested')
            then least(r.payment_request_amount, greatest(r.total_price - r.amount_paid, 0))
          when r.status = 'confirmed-awaiting-deposit' and greatest(coalesce(r.deposit_due, 0) - r.amount_paid, 0) > 0
            then greatest(coalesce(r.deposit_due, 0) - r.amount_paid, 0)
          when r.status in ('confirmed-awaiting-deposit', 'deposit-paid')
            then greatest(r.total_price - r.amount_paid, 0)
          else 0
        end::numeric(12,2) as due,
        case
          when r.status in ('pending-review', 'waitlisted') then 'TransVista is still confirming your seats. You can pay once they are confirmed.'
          when r.status in ('cancelled') then 'This booking was cancelled.'
          when r.status in ('completed', 'in-progress', 'paid') or r.payment_status = 'paid' then 'This booking is paid in full.'
          when r.currency <> 'GHS' then 'Online payment is available in Ghana cedis only. Please use the payment instructions TransVista sent you.'
        end as why
    ) d;
  elsif p_kind = 'custom' then
    return query
    with t as (select * from public.trip_requests where reference = p_reference)
    select 'custom'::text, t.id, t.reference, 'Custom trip ' || t.reference,
           t.traveller_user_id, t.full_name, t.email, coalesce(t.quote_currency, 'GHS'),
           t.quoted_amount::numeric, t.amount_paid::numeric,
           d.due, d.due > 0 and d.why is null, coalesce(d.why, case when d.due <= 0 then 'There is no payment request on this trip right now.' end)
    from t
    cross join lateral (
      select
        case
          when t.payment_request_amount > 0 and t.payment_status in ('payment-requested', 'deposit-requested')
            then case when t.quoted_amount is null then t.payment_request_amount
                      else least(t.payment_request_amount, greatest(t.quoted_amount - t.amount_paid, 0)) end
          else 0
        end::numeric(12,2) as due,
        case
          when t.status in ('cancelled', 'closed') then 'This trip request is closed.'
          when t.payment_status = 'paid' then 'This trip is paid in full.'
          when coalesce(t.quote_currency, 'GHS') <> 'GHS' then 'Online payment is available in Ghana cedis only. Please use the payment instructions TransVista sent you.'
        end as why
    ) d;
  elsif p_kind = 'plan' then
    return query
    select 'plan'::text, p.payment_no, p.reference, 'Your trip ' || p.reference,
           null::uuid, p.full_name, p.email, 'GHS'::text,
           private.trip_total(p.id), p.amount_paid,
           private.trip_due(p.id), private.trip_due(p.id) > 0,
           case
             when private.trip_due(p.id) > 0 then null
             when p.status = 'cancelled' then 'This trip was cancelled.'
             when p.amount_paid > 0 and p.amount_paid >= private.trip_total(p.id) then 'This trip is paid in full.'
             when private.trip_state(p.id) <> 'confirmed' then 'We are still confirming your trip. You can pay once every part is confirmed.'
             else 'Nothing is due on this trip right now.'
           end
    from public.trip_plans p where p.reference = p_reference;
  end if;
end;
$$;

create or replace function public.online_payment_lookup_token(p_token uuid)
returns table (request_kind text, booking_reference text)
language sql stable security definer set search_path = '' as $$
  select 'package'::text, reference from public.package_reservations where pay_token = p_token
  union all
  select 'custom'::text, reference from public.trip_requests where pay_token = p_token
  union all
  select 'plan'::text, reference from public.trip_plans where token = p_token
$$;

create or replace function public.record_online_payment(
  p_reference text, p_amount numeric, p_currency text, p_channel text,
  p_provider_transaction_id text, p_paid_at timestamptz
)
returns table (result text, receipt text)
language plpgsql security definer set search_path = '' as $$
declare
  v_pay public.online_payments%rowtype;
  v_res public.package_reservations%rowtype;
  v_trip public.trip_requests%rowtype;
  v_tx public.package_payment_transactions%rowtype;
  v_method text := case when p_channel = 'card' then 'card' else 'mobile-money' end;
  v_paid numeric(12,2); v_balance numeric(12,2); v_status text;
  v_label text := case when p_channel = 'card' then 'card' else 'Mobile Money' end;
begin
  select * into v_pay from public.online_payments where reference = p_reference for update;
  if not found then raise exception 'Unknown payment reference %', p_reference; end if;

  if v_pay.status = 'success' then
    return query select 'success'::text,
      (select t.receipt_number from public.package_payment_transactions t where t.id = v_pay.ledger_transaction_id);
    return;
  end if;

  -- Paystack must have charged exactly what we asked for.
  if p_currency <> v_pay.currency or round(p_amount, 2) <> v_pay.amount then
    update public.online_payments
       set status = 'failed', failure_reason = format('Amount mismatch: charged %s %s', p_currency, p_amount), updated_at = now()
     where id = v_pay.id;
    return query select 'failed'::text, null::text;
    return;
  end if;

  if v_pay.request_kind = 'plan' then
    update public.trip_plans set amount_paid = amount_paid + v_pay.amount, updated_at = now()
     where payment_no = v_pay.request_id;
    if not found then raise exception 'Trip not found for payment %', p_reference; end if;
  elsif v_pay.request_kind = 'package' then
    select * into v_res from public.package_reservations where id = v_pay.request_id for update;
    insert into public.package_payment_transactions (
      reservation_id, booking_reference, transaction_type, amount, currency, payment_method,
      external_reference, payment_date, status, verified_at, notes, idempotency_key
    ) values (
      v_res.id, v_res.reference, 'payment', v_pay.amount, v_res.currency, v_method,
      coalesce(p_provider_transaction_id, v_pay.reference), coalesce(p_paid_at, now()), 'verified', now(),
      'Paid online with Paystack (' || v_label || '), reference ' || v_pay.reference || '.',
      'paystack-' || v_pay.reference
    ) returning * into v_tx;

    select coalesce(sum(case when t.transaction_type in ('payment', 'opening_balance') then t.amount
                             when t.transaction_type = 'adjustment' then -t.amount else 0 end), 0)
      into v_paid from public.package_payment_transactions t
     where t.reservation_id = v_res.id and t.status = 'verified';
    v_paid := greatest(0, v_paid);
    v_balance := greatest(0, coalesce(v_res.total_price, 0) - v_paid);
    v_status := case when v_paid >= v_res.total_price then 'paid' when v_paid > 0 then 'deposit-paid' else v_res.payment_status end;

    update public.package_reservations
       set amount_paid = v_paid, payment_status = v_status,
           status = case when v_status = 'paid' and status in ('confirmed-awaiting-deposit', 'deposit-paid') then 'paid'
                         when v_status = 'deposit-paid' and status = 'confirmed-awaiting-deposit' then 'deposit-paid'
                         else status end,
           payment_method = v_method, payment_verified_at = now(), updated_at = now()
     where id = v_res.id;

    insert into public.request_activity (request_kind, request_id, reference, activity_type, summary, from_status, to_status, author_member_id)
    values ('package', v_res.id, v_res.reference, 'payment',
      'Paid online (' || v_label || '): ' || v_res.currency || ' ' || to_char(v_pay.amount, 'FM999999990.00') ||
      '. Receipt ' || v_tx.receipt_number || '. Total received: ' || to_char(v_paid, 'FM999999990.00') ||
      '; outstanding: ' || to_char(v_balance, 'FM999999990.00') || '.',
      v_res.status,
      case when v_status = 'paid' and v_res.status in ('confirmed-awaiting-deposit', 'deposit-paid') then 'paid'
           when v_status = 'deposit-paid' and v_res.status = 'confirmed-awaiting-deposit' then 'deposit-paid'
           else v_res.status end,
      null);
  else
    select * into v_trip from public.trip_requests where id = v_pay.request_id for update;
    v_paid := coalesce(v_trip.amount_paid, 0) + v_pay.amount;
    v_status := case when v_trip.quoted_amount is not null and v_paid >= v_trip.quoted_amount then 'paid' else 'deposit-paid' end;
    v_balance := greatest(0, coalesce(v_trip.quoted_amount, v_paid) - v_paid);

    update public.trip_requests
       set amount_paid = v_paid, payment_status = v_status, payment_method = v_method,
           payment_verified_at = now(), updated_at = now()
     where id = v_trip.id;

    insert into public.request_activity (request_kind, request_id, reference, activity_type, summary, from_status, to_status, author_member_id)
    values ('custom', v_trip.id, v_trip.reference, 'payment',
      'Paid online (' || v_label || '): ' || coalesce(v_trip.quote_currency, 'GHS') || ' ' || to_char(v_pay.amount, 'FM999999990.00') ||
      ', Paystack reference ' || v_pay.reference || '. Total received: ' || to_char(v_paid, 'FM999999990.00') ||
      '; outstanding: ' || to_char(v_balance, 'FM999999990.00') || '.',
      v_trip.status, v_trip.status, null);
  end if;

  update public.online_payments
     set status = 'success', channel = p_channel, provider_transaction_id = p_provider_transaction_id,
         paid_at = coalesce(p_paid_at, now()), ledger_transaction_id = v_tx.id, updated_at = now()
   where id = v_pay.id;

  return query select 'success'::text, v_tx.receipt_number;
end;
$$;

create or replace function public.trip_catalog(p_trip text, p_people int, p_date date, p_test boolean)
returns jsonb language sql stable set search_path to '' as $$
  select jsonb_build_object(
    'transport', public.transport_options(p_trip, p_people, p_date, p_test),
    'services', (select coalesce(jsonb_agg(jsonb_build_object('id', s.id, 'kind', s.kind, 'name', s.name,
        'description', s.description, 'packages', s.packages, 'unit', s.unit, 'unitLabel', s.unit_label,
        'covers', s.covers, 'hours', s.hours, 'price', s.price, 'priceVisitor', s.price_visitor) order by s.price, s.name), '[]'::jsonb)
      from private.trip_open_services(p_trip, p_people, p_date, p_test) s))
$$;

create or replace function public.trip_book(p jsonb, p_test boolean)
returns jsonb language plpgsql set search_path to '' as $$
declare
  v_trip text := p->>'trip'; v_date date := (p->>'date')::date;
  v_res int := (p->>'residents')::int; v_vis int := (p->>'visitors')::int;
  v_people int := (p->>'residents')::int + (p->>'visitors')::int;
  v_vehicle text := nullif(p->>'vehicle', ''); v_transport numeric := 0;
  v_ids uuid[]; v_found int; v_total numeric; v_double boolean;
  v_booking jsonb; v_transport_id uuid; v_id uuid; v_token uuid; v_ref text;
begin
  select coalesce(array_agg(distinct x::uuid), '{}') into v_ids from jsonb_array_elements_text(p->'items') x;
  select count(*), coalesce(sum(private.trip_line(s, v_res, v_vis, s.price, s.price_visitor)), 0)
    into v_found, v_total
    from private.trip_open_services(v_trip, v_people, v_date, p_test) s where s.id = any (v_ids);
  if v_found <> cardinality(v_ids) then return jsonb_build_object('error', 'unavailable'); end if;
  select exists (select 1 from public.trip_services s where s.id = any (v_ids)
    and s.kind in ('guide','tour','media','stay') group by s.kind having count(*) > 1) into v_double;
  if v_double then return jsonb_build_object('error', 'unavailable'); end if;
  if v_found = 0 and v_vehicle is null and nullif(p->>'request', '') is null then
    return jsonb_build_object('error', 'empty');
  end if;

  if v_vehicle is not null then
    select (o->>'price')::numeric into v_transport
      from jsonb_array_elements(public.transport_options(v_trip, v_people, v_date, p_test)) o where o->>'vehicle' = v_vehicle;
    if v_transport is null then return jsonb_build_object('error', 'unavailable'); end if;
  end if;
  -- The total they saw is the total they get, or they are asked to look again.
  if v_total + v_transport is distinct from (p->>'total')::numeric then return jsonb_build_object('error', 'price_changed'); end if;

  if v_vehicle is not null then
    v_booking := public.transport_book(p || jsonb_build_object('passengers', v_people, 'price', v_transport, 'notes', ''), p_test);
    if v_booking ? 'error' then return v_booking; end if;
    select id into v_transport_id from public.transport_bookings where token = (v_booking->>'token')::uuid;
  end if;

  v_ref := 'TVB-' || upper(substr(replace(gen_random_uuid()::text, '-', ''), 1, 8));
  insert into public.trip_plans (reference, trip, travel_date, start_time, residents, visitors, children, full_name, email, phone,
    request, transport_id, is_test)
  values (v_ref, v_trip, v_date, (p->>'time')::time, v_res, v_vis, coalesce((p->>'children')::int, 0), p->>'fullName', p->>'email', p->>'phone',
    nullif(p->>'request', ''), v_transport_id, p_test)
  returning id, token into v_id, v_token;

  insert into public.trip_plan_items (plan_id, kind, name, partner_name, partner_phone, quantity, unit_label, hours, cost, price)
  select v_id, s.kind, s.name, s.partner_name, s.partner_phone, private.trip_quantity(s, v_people),
    coalesce(s.unit_label, case s.unit when 'person' then 'person' else 'group' end), s.hours,
    private.trip_line(s, v_res, v_vis, s.cost, s.cost_visitor), private.trip_line(s, v_res, v_vis, s.price, s.price_visitor)
  from private.trip_open_services(v_trip, v_people, v_date, p_test) s where s.id = any (v_ids);

  perform private.trip_offer(v_id);
  return jsonb_build_object('reference', v_ref, 'token', v_token);
end $$;

create or replace function public.trip_view(p_token uuid)
returns jsonb language plpgsql set search_path to '' as $$
begin
  perform private.transport_expire();
  perform private.trip_expire();
  return (select jsonb_build_object('reference', p.reference, 'state', private.trip_state(p.id), 'trip', p.trip,
      'date', p.travel_date, 'time', to_char(p.start_time, 'HH24:MI'), 'people', p.residents + p.visitors, 'children', p.children,
      'paid', p.amount_paid, 'due', private.trip_due(p.id),
      'request', p.request, 'total', private.trip_total(p.id), 'isTest', p.is_test,
      'transport', case when b.id is not null and (b.status <> 'cancelled' or p.status = 'cancelled')
        then public.transport_booking_view(b.token) end,
      'items', (select coalesce(jsonb_agg(jsonb_build_object('id', i.id, 'name', i.name, 'quantity', i.quantity,
          'unitLabel', i.unit_label, 'price', i.price, 'state', case when i.status = 'quoted' then 'quoted'
            when i.job_id is null then 'ours' when j.status = 'offered' then 'asked'
            when j.status = 'accepted' then 'confirmed' else 'changing' end) order by i.created_at, i.kind, i.name), '[]'::jsonb)
        from public.trip_plan_items i left join public.trip_jobs j on j.id = i.job_id
        where i.plan_id = p.id and i.status in ('active','quoted')))
    from public.trip_plans p left join public.transport_bookings b on b.id = p.transport_id
    where p.token = p_token);
end $$;

create or replace function public.trip_job_view(p_token uuid)
returns jsonb language plpgsql set search_path to '' as $$
begin
  perform private.trip_expire();
  return (select jsonb_build_object('reference', p.reference, 'partner', j.partner_name, 'status', j.status,
      'planStatus', p.status, 'trip', p.trip, 'date', p.travel_date, 'time', to_char(p.start_time, 'HH24:MI'),
      'residents', p.residents, 'visitors', p.visitors, 'children', p.children, 'expiresAt', j.expires_at, 'isTest', p.is_test,
      'payout', coalesce(sum(i.cost), 0),
      'items', coalesce(jsonb_agg(jsonb_build_object('name', i.name, 'quantity', i.quantity, 'unitLabel', i.unit_label,
        'pay', i.cost) order by i.name) filter (where i.id is not null), '[]'::jsonb),
      'customer', case when j.status = 'accepted' and p.status = 'open'
        then jsonb_build_object('name', p.full_name, 'phone', p.phone) end)
    from public.trip_jobs j join public.trip_plans p on p.id = j.plan_id
    left join public.trip_plan_items i on i.job_id = j.id and i.status = 'active'
    where j.token = p_token group by j.id, p.id);
end $$;

create or replace function public.trip_admin_overview()
returns jsonb language plpgsql set search_path to '' as $$
begin
  perform private.transport_expire();
  perform private.trip_expire();
  return jsonb_build_object(
    'plans', (select coalesce(jsonb_agg(to_jsonb(p) || jsonb_build_object('state', private.trip_state(p.id), 'total', private.trip_total(p.id), 'due', private.trip_due(p.id),
        'items', (select coalesce(jsonb_agg(to_jsonb(i) order by i.created_at, i.kind, i.name), '[]'::jsonb) from public.trip_plan_items i where i.plan_id = p.id),
        'jobs', (select coalesce(jsonb_agg(to_jsonb(j) order by j.created_at, j.partner_name), '[]'::jsonb) from public.trip_jobs j where j.plan_id = p.id),
        'transport', (select to_jsonb(b) || jsonb_build_object('jobs', (select coalesce(jsonb_agg(to_jsonb(t) order by t.position), '[]'::jsonb)
            from public.transport_jobs t where t.booking_id = b.id)) from public.transport_bookings b where b.id = p.transport_id)
      ) order by p.created_at desc), '[]'::jsonb)
      from (select * from public.trip_plans order by created_at desc limit 200) p),
    'services', (select coalesce(jsonb_agg(to_jsonb(s) order by s.is_test, s.kind, s.name), '[]'::jsonb) from public.trip_services s));
end $$;

create or replace function public.trip_admin_service(p jsonb)
returns boolean language plpgsql set search_path to '' as $$
declare v_id uuid := nullif(p->>'id', '')::uuid;
begin
  if v_id is null then
    insert into public.trip_services (kind, name, trips, unit, cost, price)
      values (p->>'kind', p->>'name', array(select jsonb_array_elements_text(p->'trips')), p->>'unit', 0, 0) returning id into v_id;
  end if;
  update public.trip_services set kind = p->>'kind', name = p->>'name', description = nullif(p->>'description', ''),
    partner_name = nullif(p->>'partner', ''), partner_phone = nullif(p->>'phone', ''),
    trips = array(select jsonb_array_elements_text(p->'trips')), unit = p->>'unit', unit_label = nullif(p->>'unitLabel', ''),
    covers = (p->>'covers')::int, hours = (p->>'hours')::numeric, cost = (p->>'cost')::numeric, price = (p->>'price')::numeric,
    cost_visitor = (p->>'costVisitor')::numeric, price_visitor = (p->>'priceVisitor')::numeric,
    min_notice_days = (p->>'notice')::int, active = (p->>'active')::boolean, updated_at = now()
    where id = v_id;
  return found;
end $$;

-- Trips that have just been confirmed and whose customer has not been told.
-- Marks them first, so two people clicking at once never send two emails.
create function public.trip_claim_confirmed(p_test boolean)
returns jsonb language plpgsql set search_path to '' as $$
declare v jsonb;
begin
  with claimed as (
    update public.trip_plans p set confirmed_email_at = now()
      where p.status = 'open' and p.is_test = p_test and p.confirmed_email_at is null
        and p.travel_date >= current_date and private.trip_state(p.id) = 'confirmed'
      returning p.*)
  select coalesce(jsonb_agg(jsonb_build_object('token', c.token, 'reference', c.reference, 'name', c.full_name, 'email', c.email,
    'trip', c.trip, 'date', c.travel_date, 'time', to_char(c.start_time, 'HH24:MI'), 'people', c.residents + c.visitors,
    'total', private.trip_total(c.id), 'due', private.trip_due(c.id))), '[]'::jsonb) into v from claimed c;
  return v;
end $$;

-- The email could not be sent: try again next time something changes.
create function public.trip_unclaim_confirmed(p_token uuid)
returns void language sql set search_path to '' as $$
  update public.trip_plans set confirmed_email_at = null where token = p_token
$$;

revoke all on function private.trip_due(uuid), public.trip_claim_confirmed(boolean), public.trip_unclaim_confirmed(uuid) from public, anon, authenticated;
grant execute on function private.trip_due(uuid), public.trip_claim_confirmed(boolean), public.trip_unclaim_confirmed(uuid) to service_role;
