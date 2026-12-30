-- Instant confirmation. A partner can promise us a number of places a day in
-- advance. When every part of a trip has one free, the customer has 30 minutes
-- to pay, and the trip is confirmed the moment the payment arrives. Everything
-- else still asks the partners first.

create table public.transport_holds (
  partner_name text not null check (char_length(partner_name) between 2 and 120),
  vehicle text not null check (vehicle in ('saloon','mini-suv','suv','minibus','coach')),
  is_test boolean not null default false,
  per_day int not null check (per_day between 1 and 100),
  -- Weekdays, 0 for Sunday to 6 for Saturday. Empty means every day.
  days int[] check (cardinality(days) > 0 and days <@ array[0,1,2,3,4,5,6]),
  updated_at timestamptz not null default now(),
  primary key (partner_name, vehicle, is_test)
);
alter table public.transport_holds enable row level security;
revoke all on public.transport_holds from anon, authenticated;
grant select, insert, update, delete on public.transport_holds to service_role;

-- Counted in what the customer buys: people, rooms, guides.
alter table public.trip_services
  add column held_per_day int check (held_per_day between 1 and 1000),
  add column held_days int[] check (cardinality(held_days) > 0 and held_days <@ array[0,1,2,3,4,5,6]);
alter table public.trip_plan_items add column service_id uuid references public.trip_services(id) on delete set null;
create index trip_plan_items_service on public.trip_plan_items (service_id);
update public.trip_plan_items i set service_id = s.id from public.trip_plans p, public.trip_services s
  where p.id = i.plan_id and s.name = i.name and s.is_test = p.is_test;
-- Places are kept until this time. Empty once paid, and for trips that ask first.
alter table public.trip_plans add column held_until timestamptz;
-- failed_at: agreed, then could not do it. That day's place stays used up.
alter table public.transport_jobs add column held boolean not null default false, add column failed_at timestamptz;
alter table public.trip_jobs add column held boolean not null default false, add column failed_at timestamptz;

create function private.trip_last_day(p_trip text, p_date date)
returns date language sql immutable set search_path to '' as $$
  select p_date + case when p_trip like '%-weekend' then 1 else 0 end
$$;

-- Not a trip waiting to be paid, or still in time. Someone approving a payment
-- gets up to 15 minutes more, so nobody pays for a place we have just let go.
create function private.trip_hold_live(p public.trip_plans)
returns boolean language sql stable set search_path to '' as $$
  select p.held_until is null or p.held_until > now()
    or (p.held_until > now() - interval '15 minutes' and exists (select 1 from public.online_payments o
      where o.request_kind = 'plan' and o.request_id = p.payment_no and o.status = 'pending' and o.created_at > now() - interval '15 minutes'))
$$;

-- Held vehicles still free on every day of the trip.
create function private.transport_held_free(p_partner text, p_vehicle text, p_test boolean, p_trip text, p_date date)
returns int language sql stable set search_path to '' as $$
  select coalesce((select min(case when h.days is null or extract(dow from d.day)::int = any (h.days) then h.per_day else 0 end
      - (select count(*) from public.transport_jobs j join public.transport_bookings b on b.id = j.booking_id
          left join public.trip_plans p on p.transport_id = b.id
          where j.partner_name = h.partner_name and b.vehicle = h.vehicle and b.is_test = h.is_test
            and d.day between b.travel_date and private.trip_last_day(b.trip, b.travel_date)
            and (j.failed_at is not null or (j.status = 'accepted' and b.status in ('accepted','completed')
              and (p.id is null or private.trip_hold_live(p))))))
    from public.transport_holds h
    cross join lateral (select g::date as day from generate_series(p_date, private.trip_last_day(p_trip, p_date), interval '1 day') g) d
    where h.partner_name = p_partner and h.vehicle = p_vehicle and h.is_test = p_test), 0)::int
$$;

-- The cheapest partner with a held vehicle, where TransVista keeps 5% or more.
create function private.transport_held_partner(p_trip text, p_vehicle text, p_people int, p_date date, p_test boolean, p_price numeric)
returns text language sql stable set search_path to '' as $$
  select r.partner_name from public.transport_rates r
  where r.active and r.is_test = p_test and r.trip = p_trip and r.vehicle = p_vehicle and r.seats >= p_people
    and p_date >= current_date + r.min_notice_days and r.partner_cost + r.extras_cost <= p_price * 0.95
    and private.transport_held_free(r.partner_name, r.vehicle, p_test, p_trip, p_date) > 0
  order by r.partner_cost + r.extras_cost, r.partner_name limit 1
$$;

-- Held places of one choice still free on every day of the trip.
create function private.service_held_free(s public.trip_services, p_trip text, p_date date)
returns int language sql stable set search_path to '' as $$
  select case when s.held_per_day is null then 0 else (
    select min(case when s.held_days is null or extract(dow from g)::int = any (s.held_days) then s.held_per_day else 0 end
      - (select coalesce(sum(i.quantity), 0) from public.trip_plan_items i join public.trip_jobs j on j.id = i.job_id
          join public.trip_plans p on p.id = i.plan_id
          where i.service_id = s.id and g::date between p.travel_date and private.trip_last_day(p.trip, p.travel_date)
            and (j.failed_at is not null or (i.status = 'active' and j.status = 'accepted' and p.status <> 'cancelled' and private.trip_hold_live(p)))))
    from generate_series(p_date, private.trip_last_day(p_trip, p_date), interval '1 day') g)::int end
$$;

create or replace function private.trip_state(p_plan uuid)
returns text language sql stable set search_path to '' as $$
  select case
    when p.status <> 'open' then p.status
    when p.held_until is not null then 'held'
    when b.status = 'no_partner' or (p.request is not null and not p.request_done)
      or exists (select 1 from public.trip_plan_items i join public.trip_jobs j on j.id = i.job_id
        where i.plan_id = p.id and i.status = 'active' and j.status in ('declined','expired','withdrawn')) then 'attention'
    when exists (select 1 from public.trip_plan_items i where i.plan_id = p.id and i.status = 'quoted') then 'quoted'
    when b.status = 'searching' or exists (select 1 from public.trip_plan_items i join public.trip_jobs j on j.id = i.job_id
        where i.plan_id = p.id and i.status = 'active' and j.status = 'offered') then 'waiting'
    else 'confirmed' end
  from public.trip_plans p left join public.transport_bookings b on b.id = p.transport_id where p.id = p_plan
$$;

-- Also lets go of held places nobody paid for. held_until stays, so the
-- customer can be told why, and a late payment can still be matched.
create or replace function private.trip_expire()
returns void language plpgsql set search_path to '' as $$
declare r record;
begin
  update public.trip_jobs set status = 'expired', responded_at = now() where status = 'offered' and expires_at < now();
  for r in select p.id, p.transport_id from public.trip_plans p
    where p.status = 'open' and p.held_until < now() and not private.trip_hold_live(p) for update skip locked
  loop
    update public.trip_plans set status = 'cancelled', updated_at = now() where id = r.id;
    update public.transport_jobs set status = 'withdrawn' where booking_id = r.transport_id and status = 'waiting';
    update public.transport_bookings set status = 'cancelled', updated_at = now() where id = r.transport_id;
  end loop;
end $$;

create or replace function private.trip_due(p_plan uuid)
returns numeric language sql stable set search_path to '' as $$
  select case
    when p.status <> 'open' or p.travel_date < current_date or private.trip_state(p.id) not in ('confirmed','held')
      or not private.trip_hold_live(p) then 0
    when p.travel_date - current_date <= 7 then greatest(t.total - p.amount_paid, 0)
    when p.amount_paid <= 0 then ceil(t.total * 0.5)
    else greatest(t.total - p.amount_paid, 0) end::numeric(12,2)
  from public.trip_plans p cross join lateral (select private.trip_total(p.id) as total) t
  where p.id = p_plan
$$;

-- The first payment on a held trip confirms it. If the money comes after the
-- places were let go, they are taken again when still free; otherwise the team
-- sees the trip and asks the partners.
create function private.trip_held_paid()
returns trigger language plpgsql set search_path to '' as $$
declare v_ok boolean;
begin
  perform pg_advisory_xact_lock(hashtext('trip_held_places'));
  v_ok := old.status = 'open' and private.trip_hold_live(old);
  if not v_ok then
    -- Let go first, so this trip's own places are not counted against it.
    select coalesce(bool_and(private.service_held_free(s, old.trip, old.travel_date) >= i.quantity), true) into v_ok
      from public.trip_plan_items i join public.trip_services s on s.id = i.service_id
      where i.plan_id = old.id and i.status = 'active' and i.job_id is not null;
    if old.transport_id is not null then
      v_ok := v_ok and coalesce((select private.transport_held_free(j.partner_name, b.vehicle, b.is_test, b.trip, b.travel_date) > 0
        from public.transport_bookings b join public.transport_jobs j on j.booking_id = b.id and j.status = 'accepted'
        where b.id = old.transport_id), false);
    end if;
    if v_ok then
      update public.transport_bookings set status = 'accepted', updated_at = now() where id = old.transport_id;
    else
      update public.transport_jobs set status = 'expired', held = false where booking_id = old.transport_id and status = 'accepted';
      update public.transport_bookings set status = 'no_partner', updated_at = now() where id = old.transport_id;
      update public.trip_jobs set status = 'expired', held = false where plan_id = old.id and status = 'accepted';
    end if;
  end if;
  new.held_until := null;
  new.status := 'open';
  return new;
end $$;
create trigger trip_held_paid before update of amount_paid on public.trip_plans for each row
  when (old.held_until is not null and new.amount_paid > old.amount_paid) execute function private.trip_held_paid();

-- How many vehicles a partner keeps for us. Nothing or 0 takes the promise away.
create function public.transport_admin_hold(p_partner text, p_vehicle text, p_test boolean, p_per_day int, p_days int[])
returns boolean language plpgsql set search_path to '' as $$
begin
  if coalesce(p_per_day, 0) = 0 then
    delete from public.transport_holds where partner_name = p_partner and vehicle = p_vehicle and is_test = p_test;
    return true;
  end if;
  if not exists (select 1 from public.transport_rates where partner_name = p_partner and vehicle = p_vehicle and is_test = p_test) then return false; end if;
  insert into public.transport_holds (partner_name, vehicle, is_test, per_day, days)
    values (p_partner, p_vehicle, p_test, p_per_day, nullif(p_days, '{}'))
    on conflict (partner_name, vehicle, is_test) do update set per_day = excluded.per_day, days = excluded.days, updated_at = now();
  return true;
end $$;

-- Everything below is the same as before, plus the parts about held places.
create or replace function public.transport_options(p_trip text, p_passengers int, p_date date, p_test boolean)
returns jsonb language sql stable set search_path to '' as $$
  select coalesce(jsonb_agg(jsonb_build_object('vehicle', o.vehicle, 'seats', o.seats, 'price', o.price,
      'instant', private.transport_held_partner(p_trip, o.vehicle, p_passengers, p_date, p_test, o.price) is not null) order by o.price), '[]'::jsonb)
  from (
    select distinct on (r.vehicle) r.vehicle, r.seats,
      private.transport_price(r.partner_cost, r.extras_cost, r.margin_pct) as price
    from public.transport_rates r
    where r.active and r.is_test = p_test and r.trip = p_trip and r.seats >= p_passengers
      and p_date >= current_date + r.min_notice_days
    order by r.vehicle, r.partner_cost + r.extras_cost, r.partner_name
  ) o
$$;

create or replace function public.trip_catalog(p_trip text, p_people int, p_date date, p_test boolean)
returns jsonb language sql stable set search_path to '' as $$
  select jsonb_build_object(
    'transport', public.transport_options(p_trip, p_people, p_date, p_test),
    'services', (select coalesce(jsonb_agg(jsonb_build_object('id', s.id, 'kind', s.kind, 'name', s.name,
        'description', s.description, 'packages', s.packages, 'unit', s.unit, 'unitLabel', s.unit_label,
        'covers', s.covers, 'hours', s.hours, 'price', s.price, 'priceVisitor', s.price_visitor,
        'instant', s.partner_name is null or private.service_held_free(s, p_trip, p_date) >= private.trip_quantity(s, p_people)) order by s.price, s.name), '[]'::jsonb)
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
  v_instant boolean; v_held text;
begin
  -- One booking at a time, so two people can never take the same held place.
  perform pg_advisory_xact_lock(hashtext('trip_held_places'));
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

  -- Instant only when every part is held for us and nothing needs a price.
  select nullif(p->>'request', '') is null and (v_found > 0 or v_vehicle is not null)
      and coalesce(bool_and(s.partner_name is null or private.service_held_free(s, v_trip, v_date) >= private.trip_quantity(s, v_people)), true)
    into v_instant from public.trip_services s where s.id = any (v_ids);
  if v_vehicle is not null then
    v_held := private.transport_held_partner(v_trip, v_vehicle, v_people, v_date, p_test, v_transport);
    v_instant := v_instant and v_held is not null;
  end if;

  if v_vehicle is not null then
    v_booking := public.transport_book(p || jsonb_build_object('passengers', v_people, 'price', v_transport, 'notes', ''), p_test);
    if v_booking ? 'error' then return v_booking; end if;
    select id into v_transport_id from public.transport_bookings where token = (v_booking->>'token')::uuid;
  end if;

  v_ref := 'TVB-' || upper(substr(replace(gen_random_uuid()::text, '-', ''), 1, 8));
  insert into public.trip_plans (reference, trip, travel_date, start_time, residents, visitors, children, full_name, email, phone,
    request, transport_id, is_test, held_until)
  values (v_ref, v_trip, v_date, (p->>'time')::time, v_res, v_vis, coalesce((p->>'children')::int, 0), p->>'fullName', p->>'email', p->>'phone',
    nullif(p->>'request', ''), v_transport_id, p_test,
    case when v_instant then now() + interval '30 minutes' end)
  returning id, token into v_id, v_token;

  insert into public.trip_plan_items (plan_id, service_id, kind, name, partner_name, partner_phone, quantity, unit_label, hours, cost, price)
  select v_id, s.id, s.kind, s.name, s.partner_name, s.partner_phone, private.trip_quantity(s, v_people),
    coalesce(s.unit_label, case s.unit when 'person' then 'person' else 'group' end), s.hours,
    private.trip_line(s, v_res, v_vis, s.cost, s.cost_visitor), private.trip_line(s, v_res, v_vis, s.price, s.price_visitor)
  from private.trip_open_services(v_trip, v_people, v_date, p_test) s where s.id = any (v_ids);

  perform private.trip_offer(v_id);
  if v_instant then
    -- These partners agreed in advance, so nobody has to be asked.
    update public.trip_jobs set status = 'accepted', held = true, responded_at = now() where plan_id = v_id;
    if v_transport_id is not null then
      update public.transport_jobs set status = 'waiting', offered_at = null, expires_at = null
        where booking_id = v_transport_id and status = 'offered';
      update public.transport_jobs set status = 'accepted', held = true, responded_at = now()
        where booking_id = v_transport_id and partner_name = v_held;
      update public.transport_bookings set status = 'accepted' where id = v_transport_id;
    end if;
  end if;
  return jsonb_build_object('reference', v_ref, 'token', v_token, 'held', v_instant);
end $$;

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
             when p.held_until is not null then 'We held this trip for 30 minutes, and that time has passed. Please book it again.'
             when p.status = 'cancelled' then 'This trip was cancelled.'
             when p.amount_paid > 0 and p.amount_paid >= private.trip_total(p.id) then 'This trip is paid in full.'
             when private.trip_state(p.id) <> 'confirmed' then 'We are still confirming your trip. You can pay once every part is confirmed.'
             else 'Nothing is due on this trip right now.'
           end
    from public.trip_plans p where p.reference = p_reference;
  end if;
end;
$$;

create or replace function public.trip_view(p_token uuid)
returns jsonb language plpgsql set search_path to '' as $$
begin
  perform private.transport_expire();
  perform private.trip_expire();
  return (select jsonb_build_object('reference', p.reference, 'state', private.trip_state(p.id), 'trip', p.trip,
      'date', p.travel_date, 'time', to_char(p.start_time, 'HH24:MI'), 'people', p.residents + p.visitors, 'children', p.children,
      'paid', p.amount_paid, 'due', private.trip_due(p.id),
      'heldUntil', case when p.status = 'open' then p.held_until end, 'released', p.status = 'cancelled' and p.held_until is not null,
      'request', p.request, 'total', private.trip_total(p.id), 'isTest', p.is_test,
      'transport', case when b.id is not null and (b.status <> 'cancelled' or p.status = 'cancelled')
        then public.transport_booking_view(b.token) || jsonb_build_object('driver', private.trip_driver(p.id)) end,
      'hosts', private.trip_hosts(p.id),
      'items', (select coalesce(jsonb_agg(jsonb_build_object('id', i.id, 'name', i.name, 'quantity', i.quantity,
          'unitLabel', i.unit_label, 'price', i.price, 'state', case when i.status = 'quoted' then 'quoted'
            when i.job_id is null then 'ours' when j.status = 'offered' then 'asked'
            when j.status = 'accepted' then 'confirmed' else 'changing' end) order by i.created_at, i.kind, i.name), '[]'::jsonb)
        from public.trip_plan_items i left join public.trip_jobs j on j.id = i.job_id
        where i.plan_id = p.id and i.status in ('active','quoted')))
    from public.trip_plans p left join public.transport_bookings b on b.id = p.transport_id
    where p.token = p_token);
end $$;

create or replace function public.trip_claim_confirmed(p_test boolean)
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
    'paid', c.amount_paid, 'instant', exists (select 1 from public.trip_jobs j where j.plan_id = c.id and j.held)
      or exists (select 1 from public.transport_jobs t where t.booking_id = c.transport_id and t.held),
    'total', private.trip_total(c.id), 'due', private.trip_due(c.id))), '[]'::jsonb) into v from claimed c;
  return v;
end $$;

create or replace function public.transport_job_view(p_token uuid)
returns jsonb language plpgsql set search_path to '' as $$
begin
  perform private.transport_expire();
  return (select jsonb_build_object('reference', b.reference, 'partner', j.partner_name, 'status', j.status, 'held', j.held,
      'bookingStatus', b.status, 'trip', b.trip, 'vehicle', b.vehicle, 'date', b.travel_date,
      'time', to_char(b.pickup_time, 'HH24:MI'), 'pickup', b.pickup, 'dropoff', b.dropoff, 'passengers', b.passengers,
      'notes', b.notes, 'payout', j.payout, 'weCoverExtras', j.extras > 0, 'expiresAt', j.expires_at, 'isTest', b.is_test,
      'driver', case when j.driver_name is not null
        then jsonb_build_object('name', j.driver_name, 'phone', j.driver_phone, 'plate', j.vehicle_plate, 'car', j.vehicle_details) end,
      'customer', case when j.status = 'accepted' and b.status = 'accepted'
        then jsonb_build_object('name', b.full_name, 'phone', b.phone) end)
    from public.transport_jobs j join public.transport_bookings b on b.id = j.booking_id
    where j.token = p_token and j.status <> 'waiting');
end $$;

create or replace function public.trip_job_view(p_token uuid)
returns jsonb language plpgsql set search_path to '' as $$
begin
  perform private.trip_expire();
  return (select jsonb_build_object('reference', p.reference, 'partner', j.partner_name, 'status', j.status, 'held', j.held,
      'planStatus', p.status, 'trip', p.trip, 'date', p.travel_date, 'time', to_char(p.start_time, 'HH24:MI'),
      'residents', p.residents, 'visitors', p.visitors, 'children', p.children, 'expiresAt', j.expires_at, 'isTest', p.is_test,
      'payout', coalesce(sum(i.cost), 0),
      'items', coalesce(jsonb_agg(jsonb_build_object('name', i.name, 'quantity', i.quantity, 'unitLabel', i.unit_label,
        'pay', i.cost) order by i.name) filter (where i.id is not null), '[]'::jsonb),
      'contact', case when j.contact_name is not null then jsonb_build_object('name', j.contact_name, 'phone', j.contact_phone,
        'place', j.meet_place, 'time', to_char(j.meet_time, 'HH24:MI')) end,
      'customer', case when j.status = 'accepted' and p.status = 'open'
        then jsonb_build_object('name', p.full_name, 'phone', p.phone, 'pickup',
          (select b.pickup from public.transport_bookings b where b.id = p.transport_id and b.status <> 'cancelled')) end)
    from public.trip_jobs j join public.trip_plans p on p.id = j.plan_id
    left join public.trip_plan_items i on i.job_id = j.id and i.status = 'active'
    where j.token = p_token group by j.id, p.id);
end $$;

create or replace function public.transport_ask_again(p_booking uuid, p_job uuid)
returns boolean language plpgsql set search_path to '' as $$
begin
  perform 1 from public.transport_bookings
    where id = p_booking and status = 'no_partner' and travel_date >= current_date for update;
  if not found then return false; end if;
  update public.transport_jobs set status = 'offered', offered_at = now(), expires_at = private.transport_offer_expiry(now()),
      responded_at = null, decline_reason = null, held = false, failed_at = null
    where id = p_job and booking_id = p_booking and status in ('declined','expired','withdrawn');
  if not found then return false; end if;
  update public.transport_bookings set status = 'searching', updated_at = now() where id = p_booking;
  return true;
end $$;

create or replace function public.transport_admin_booking(p_id uuid, p_action text)
returns boolean language plpgsql set search_path to '' as $$
declare v_status text;
begin
  select status into v_status from public.transport_bookings where id = p_id for update;
  if p_action = 'next' and v_status = 'searching' then
    update public.transport_jobs set status = 'withdrawn', responded_at = now() where booking_id = p_id and status = 'offered';
    perform private.transport_offer_next(p_id);
  elsif p_action = 'failed' and v_status = 'accepted' then
    update public.transport_jobs set status = 'declined', decline_reason = 'Can’t do it after all', failed_at = now(), responded_at = now(),
        driver_name = null, driver_phone = null, vehicle_plate = null, vehicle_details = null
      where booking_id = p_id and status = 'accepted';
    update public.transport_bookings set status = 'searching', updated_at = now() where id = p_id;
    perform private.transport_offer_next(p_id);
  elsif p_action = 'cancel' and v_status in ('searching','accepted','no_partner') then
    update public.transport_jobs set status = 'withdrawn' where booking_id = p_id and status in ('waiting','offered');
    update public.transport_bookings set status = 'cancelled', updated_at = now() where id = p_id;
  elsif p_action = 'complete' and v_status = 'accepted' then
    update public.transport_bookings set status = 'completed', updated_at = now() where id = p_id;
  else return false;
  end if;
  return true;
end $$;

create or replace function public.trip_admin_action(p_plan uuid, p_action text, p_id uuid default null, p jsonb default '{}')
returns boolean language plpgsql set search_path to '' as $$
declare v_plan public.trip_plans; v_job uuid;
begin
  select * into v_plan from public.trip_plans where id = p_plan and status = 'open' for update;
  if v_plan.id is null then return false; end if;

  if p_action = 'cancel' then
    update public.trip_jobs set status = 'withdrawn' where plan_id = p_plan and status = 'offered';
    if v_plan.transport_id is not null then perform public.transport_admin_booking(v_plan.transport_id, 'cancel'); end if;
    update public.trip_plans set status = 'cancelled', held_until = null, updated_at = now() where id = p_plan;
  elsif p_action = 'complete' then
    if private.trip_state(p_plan) <> 'confirmed' then return false; end if;
    if v_plan.transport_id is not null then perform public.transport_admin_booking(v_plan.transport_id, 'complete'); end if;
    update public.trip_plans set status = 'completed', updated_at = now() where id = p_plan;
  elsif p_action = 'ask_again' then
    update public.trip_jobs set status = 'offered', expires_at = private.transport_offer_expiry(now()), responded_at = null, decline_reason = null, held = false, failed_at = null
      where id = p_id and plan_id = p_plan and status in ('declined','expired');
    return found;
  -- A partner who had agreed can't do it after all.
  elsif p_action = 'job_failed' then
    update public.trip_jobs set status = 'declined', decline_reason = 'Can’t do it after all', failed_at = now(), responded_at = now(),
        contact_name = null, contact_phone = null, meet_place = null, meet_time = null
      where id = p_id and plan_id = p_plan and status = 'accepted' and v_plan.held_until is null;
    if not found then return false; end if;
    update public.trip_plans set details_email_at = null, updated_at = now() where id = p_plan;
  elsif p_action = 'car_failed' then
    if v_plan.transport_id is null or v_plan.held_until is not null then return false; end if;
    if not public.transport_admin_booking(v_plan.transport_id, 'failed') then return false; end if;
    update public.trip_plans set details_email_at = null, updated_at = now() where id = p_plan;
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
    lat = case when p ? 'lat' then (p->>'lat')::numeric else lat end, lng = case when p ? 'lng' then (p->>'lng')::numeric else lng end,
    held_per_day = case when p ? 'heldPerDay' then (p->>'heldPerDay')::int else held_per_day end,
    held_days = case when p ? 'heldDays' then (select array_agg(d::int order by d::int) from jsonb_array_elements_text(p->'heldDays') d) else held_days end,
    min_notice_days = (p->>'notice')::int, active = (p->>'active')::boolean, updated_at = now()
    where id = v_id;
  return found;
end $$;

create or replace function public.transport_admin_overview()
returns jsonb language plpgsql set search_path to '' as $$
begin
  perform private.transport_expire();
  return jsonb_build_object(
    'bookings', (select coalesce(jsonb_agg(to_jsonb(b) || jsonb_build_object('jobs',
        (select coalesce(jsonb_agg(to_jsonb(j) order by j.position), '[]'::jsonb) from public.transport_jobs j where j.booking_id = b.id)
      ) order by b.created_at desc), '[]'::jsonb)
      from (select * from public.transport_bookings order by created_at desc limit 200) b),
    'holds', (select coalesce(jsonb_agg(to_jsonb(h)), '[]'::jsonb) from public.transport_holds h),
    'rates', (select coalesce(jsonb_agg(to_jsonb(r) || jsonb_build_object('price',
        private.transport_price(r.partner_cost, r.extras_cost, r.margin_pct)) order by r.is_test, r.partner_name, r.trip, r.partner_cost), '[]'::jsonb)
      from public.transport_rates r));
end $$;

-- New functions are open to everyone by default: close them, then allow the server.
do $$ declare f text; begin
  foreach f in array array['private.trip_last_day(text,date)', 'private.trip_hold_live(public.trip_plans)',
    'private.transport_held_free(text,text,boolean,text,date)', 'private.transport_held_partner(text,text,int,date,boolean,numeric)',
    'private.service_held_free(public.trip_services,text,date)', 'private.trip_held_paid()',
    'public.transport_admin_hold(text,text,boolean,int,int[])']
  loop
    execute format('revoke all on function %s from public, anon, authenticated', f);
    execute format('grant execute on function %s to service_role', f);
  end loop;
end $$;
