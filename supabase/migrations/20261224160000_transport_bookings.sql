-- Pre-booked transport: private partner rates, customer bookings, and the job
-- offered to one partner at a time. Only the website server (service role) can
-- use any of this. Partner rates and margins never reach a customer or partner.

create table public.transport_rates (
  id uuid primary key default gen_random_uuid(),
  partner_id uuid references public.partner_applications(id) on delete set null,
  partner_name text not null check (char_length(partner_name) between 2 and 120),
  partner_phone text,
  trip text not null check (trip in ('airport','accra-day','aburi-day','akosombo-day','cape-coast-day','cape-coast-weekend','volta-day','volta-weekend')),
  vehicle text not null check (vehicle in ('saloon','mini-suv','suv','minibus','coach')),
  seats int not null check (seats between 1 and 60),
  partner_cost numeric(10,2) not null check (partner_cost > 0),
  extras_cost numeric(10,2) not null default 0 check (extras_cost >= 0),
  margin_pct numeric(4,1) not null check (margin_pct between 5 and 60),
  min_notice_days int not null default 2 check (min_notice_days between 0 and 60),
  note text,
  active boolean not null default false,
  is_test boolean not null default false,
  updated_at timestamptz not null default now(),
  unique (partner_name, trip, vehicle, is_test)
);

create table public.transport_bookings (
  id uuid primary key default gen_random_uuid(),
  reference text not null unique,
  token uuid not null unique default gen_random_uuid(),
  trip text not null,
  vehicle text not null,
  travel_date date not null,
  pickup_time time not null,
  pickup text not null check (char_length(pickup) between 3 and 200),
  dropoff text,
  passengers int not null check (passengers between 1 and 60),
  full_name text not null check (char_length(full_name) between 2 and 120),
  email text not null check (position('@' in email) > 1),
  phone text not null check (char_length(phone) between 7 and 40),
  notes text,
  price numeric(10,2) not null,
  status text not null default 'searching'
    check (status in ('searching','accepted','no_partner','cancelled','completed')),
  is_test boolean not null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table public.transport_jobs (
  id uuid primary key default gen_random_uuid(),
  booking_id uuid not null references public.transport_bookings(id) on delete cascade,
  token uuid not null unique default gen_random_uuid(),
  position int not null,
  partner_name text not null,
  partner_phone text,
  payout numeric(10,2) not null,
  extras numeric(10,2) not null,
  status text not null default 'waiting'
    check (status in ('waiting','offered','accepted','declined','expired','withdrawn')),
  offered_at timestamptz,
  expires_at timestamptz,
  responded_at timestamptz,
  decline_reason text,
  driver_name text,
  driver_phone text,
  vehicle_plate text,
  unique (booking_id, position)
);
-- One partner at a time: never two live offers, or two acceptances, per booking.
create unique index transport_jobs_one_live on public.transport_jobs (booking_id)
  where status in ('offered','accepted');

alter table public.transport_rates enable row level security;
alter table public.transport_bookings enable row level security;
alter table public.transport_jobs enable row level security;
revoke all on public.transport_rates, public.transport_bookings, public.transport_jobs from anon, authenticated;

create function private.transport_price(p_cost numeric, p_extras numeric, p_margin numeric)
returns numeric language sql immutable set search_path to '' as $$
  select ceil((p_cost + p_extras) / (1 - p_margin / 100) / 10) * 10
$$;

-- 30 minutes to answer. Outside 8 am to 6 pm (Ghana is on UTC) until 8:30 next morning.
create function private.transport_offer_expiry(p_at timestamptz)
returns timestamptz language sql immutable set search_path to '' as $$
  select case
    when extract(hour from p_at at time zone 'UTC') >= 18
      then (date_trunc('day', p_at at time zone 'UTC') + interval '1 day 8 hours 30 minutes') at time zone 'UTC'
    when extract(hour from p_at at time zone 'UTC') < 8
      then (date_trunc('day', p_at at time zone 'UTC') + interval '8 hours 30 minutes') at time zone 'UTC'
    else p_at + interval '30 minutes' end
$$;

-- Offer the job to the next partner in line, or flag it for the team.
create function private.transport_offer_next(p_booking uuid)
returns void language plpgsql set search_path to '' as $$
declare v_job uuid;
begin
  select j.id into v_job from public.transport_jobs j
    where j.booking_id = p_booking and j.status = 'waiting' order by j.position limit 1;
  if v_job is null then
    update public.transport_bookings set status = 'no_partner', updated_at = now() where id = p_booking;
  else
    update public.transport_jobs
      set status = 'offered', offered_at = now(), expires_at = private.transport_offer_expiry(now())
      where id = v_job;
  end if;
end $$;

-- Move on from offers nobody answered. Runs whenever anyone opens a page.
create function private.transport_expire()
returns void language plpgsql set search_path to '' as $$
declare r record;
begin
  for r in select b.id from public.transport_bookings b
    join public.transport_jobs j on j.booking_id = b.id
    where b.status = 'searching' and j.status = 'offered' and j.expires_at < now()
    for update of b skip locked
  loop
    update public.transport_jobs set status = 'expired', responded_at = now()
      where booking_id = r.id and status = 'offered' and expires_at < now();
    if found then perform private.transport_offer_next(r.id); end if;
  end loop;
end $$;

create function public.transport_options(p_trip text, p_passengers int, p_date date, p_test boolean)
returns jsonb language sql stable set search_path to '' as $$
  select coalesce(jsonb_agg(jsonb_build_object('vehicle', o.vehicle, 'seats', o.seats, 'price', o.price) order by o.price), '[]'::jsonb)
  from (
    select distinct on (r.vehicle) r.vehicle, r.seats,
      private.transport_price(r.partner_cost, r.extras_cost, r.margin_pct) as price
    from public.transport_rates r
    where r.active and r.is_test = p_test and r.trip = p_trip and r.seats >= p_passengers
      and p_date >= current_date + r.min_notice_days
    order by r.vehicle, r.partner_cost + r.extras_cost, r.partner_name
  ) o
$$;

create function public.transport_book(p jsonb, p_test boolean)
returns jsonb language plpgsql set search_path to '' as $$
declare
  v_price numeric; v_id uuid; v_token uuid; v_ref text;
  v_trip text := p->>'trip'; v_vehicle text := p->>'vehicle';
  v_date date := (p->>'date')::date; v_people int := (p->>'passengers')::int;
begin
  select (o->>'price')::numeric into v_price
    from jsonb_array_elements(public.transport_options(v_trip, v_people, v_date, p_test)) o
    where o->>'vehicle' = v_vehicle;
  if v_price is null then return jsonb_build_object('error', 'unavailable'); end if;
  -- The price they saw is the price they get, or they are asked to look again.
  if v_price is distinct from (p->>'price')::numeric then return jsonb_build_object('error', 'price_changed'); end if;

  v_ref := 'TVT-' || upper(substr(replace(gen_random_uuid()::text, '-', ''), 1, 8));
  insert into public.transport_bookings (reference, trip, vehicle, travel_date, pickup_time, pickup, dropoff,
    passengers, full_name, email, phone, notes, price, is_test)
  values (v_ref, v_trip, v_vehicle, v_date, (p->>'time')::time, p->>'pickup', nullif(p->>'dropoff', ''),
    v_people, p->>'fullName', p->>'email', p->>'phone', nullif(p->>'notes', ''), v_price, p_test)
  returning id, token into v_id, v_token;

  -- Cheapest partner first. Backups only where TransVista still keeps 5% or more.
  insert into public.transport_jobs (booking_id, position, partner_name, partner_phone, payout, extras)
  select v_id, row_number() over (order by r.partner_cost + r.extras_cost, r.partner_name),
    r.partner_name, r.partner_phone, r.partner_cost, r.extras_cost
  from public.transport_rates r
  where r.active and r.is_test = p_test and r.trip = v_trip and r.vehicle = v_vehicle and r.seats >= v_people
    and v_date >= current_date + r.min_notice_days
    and r.partner_cost + r.extras_cost <= v_price * 0.95;

  perform private.transport_offer_next(v_id);
  return jsonb_build_object('reference', v_ref, 'token', v_token);
end $$;

-- What the customer sees: never a partner's rate, and the driver only once confirmed.
create function public.transport_booking_view(p_token uuid)
returns jsonb language plpgsql set search_path to '' as $$
begin
  perform private.transport_expire();
  return (select jsonb_build_object('reference', b.reference, 'status', b.status, 'trip', b.trip, 'vehicle', b.vehicle,
      'date', b.travel_date, 'time', to_char(b.pickup_time, 'HH24:MI'), 'pickup', b.pickup, 'dropoff', b.dropoff,
      'passengers', b.passengers, 'price', b.price, 'isTest', b.is_test,
      'driver', case when b.status in ('accepted','completed') and j.driver_name is not null
        then jsonb_build_object('name', j.driver_name, 'phone', j.driver_phone, 'plate', j.vehicle_plate) end)
    from public.transport_bookings b
    left join public.transport_jobs j on j.booking_id = b.id and j.status = 'accepted'
    where b.token = p_token);
end $$;

-- What the partner sees: their own pay, never the customer's price. The
-- customer's full name and phone only after they accept.
create function public.transport_job_view(p_token uuid)
returns jsonb language plpgsql set search_path to '' as $$
begin
  perform private.transport_expire();
  return (select jsonb_build_object('reference', b.reference, 'partner', j.partner_name, 'status', j.status,
      'bookingStatus', b.status, 'trip', b.trip, 'vehicle', b.vehicle, 'date', b.travel_date,
      'time', to_char(b.pickup_time, 'HH24:MI'), 'pickup', b.pickup, 'dropoff', b.dropoff, 'passengers', b.passengers,
      'notes', b.notes, 'payout', j.payout, 'weCoverExtras', j.extras > 0, 'expiresAt', j.expires_at, 'isTest', b.is_test,
      'driver', case when j.driver_name is not null
        then jsonb_build_object('name', j.driver_name, 'phone', j.driver_phone, 'plate', j.vehicle_plate) end,
      'customer', case when j.status = 'accepted' and b.status = 'accepted'
        then jsonb_build_object('name', b.full_name, 'phone', b.phone) end)
    from public.transport_jobs j join public.transport_bookings b on b.id = j.booking_id
    where j.token = p_token and j.status <> 'waiting');
end $$;

create function public.transport_job_respond(p_token uuid, p_accept boolean, p_reason text default null)
returns text language plpgsql set search_path to '' as $$
declare v_booking uuid;
begin
  perform private.transport_expire();
  -- Lock the booking first, so a late tap can't clash with an expiry or a cancel.
  select b.id into v_booking from public.transport_bookings b
    join public.transport_jobs j on j.booking_id = b.id
    where j.token = p_token and b.status = 'searching' for update of b;
  if v_booking is null then return 'closed'; end if;
  update public.transport_jobs
    set status = case when p_accept then 'accepted' else 'declined' end,
        responded_at = now(), decline_reason = case when p_accept then null else left(p_reason, 200) end
    where token = p_token and status = 'offered' and expires_at >= now();
  if not found then return 'closed'; end if;
  if p_accept then
    update public.transport_bookings set status = 'accepted', updated_at = now() where id = v_booking;
    return 'accepted';
  end if;
  perform private.transport_offer_next(v_booking);
  return 'declined';
end $$;

create function public.transport_job_driver(p_token uuid, p_name text, p_phone text, p_plate text)
returns boolean language plpgsql set search_path to '' as $$
begin
  update public.transport_jobs j set driver_name = left(p_name, 120), driver_phone = left(p_phone, 40), vehicle_plate = left(p_plate, 20)
    from public.transport_bookings b
    where j.token = p_token and j.status = 'accepted' and b.id = j.booking_id and b.status = 'accepted';
  return found;
end $$;

create function public.transport_admin_overview()
returns jsonb language plpgsql set search_path to '' as $$
begin
  perform private.transport_expire();
  return jsonb_build_object(
    'bookings', (select coalesce(jsonb_agg(to_jsonb(b) || jsonb_build_object('jobs',
        (select coalesce(jsonb_agg(to_jsonb(j) order by j.position), '[]'::jsonb) from public.transport_jobs j where j.booking_id = b.id)
      ) order by b.created_at desc), '[]'::jsonb)
      from (select * from public.transport_bookings order by created_at desc limit 200) b),
    'rates', (select coalesce(jsonb_agg(to_jsonb(r) || jsonb_build_object('price',
        private.transport_price(r.partner_cost, r.extras_cost, r.margin_pct)) order by r.is_test, r.partner_name, r.trip, r.partner_cost), '[]'::jsonb)
      from public.transport_rates r));
end $$;

create function public.transport_admin_booking(p_id uuid, p_action text)
returns boolean language plpgsql set search_path to '' as $$
declare v_status text;
begin
  select status into v_status from public.transport_bookings where id = p_id for update;
  if p_action = 'next' and v_status = 'searching' then
    update public.transport_jobs set status = 'withdrawn', responded_at = now() where booking_id = p_id and status = 'offered';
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

create function public.transport_admin_rate(p_id uuid, p_cost numeric, p_extras numeric, p_margin numeric, p_active boolean)
returns boolean language plpgsql set search_path to '' as $$
begin
  update public.transport_rates set partner_cost = p_cost, extras_cost = p_extras, margin_pct = p_margin,
    active = p_active, updated_at = now() where id = p_id;
  return found;
end $$;

-- Functions are open to everyone by default: close them, then allow the server.
do $$ declare f record; begin
  for f in select p.oid::regprocedure as sig from pg_proc p
    where p.pronamespace in ('public'::regnamespace, 'private'::regnamespace) and p.proname like 'transport\_%'
  loop
    execute format('revoke all on function %s from public, anon, authenticated', f.sig);
    execute format('grant execute on function %s to service_role', f.sig);
  end loop;
end $$;
grant usage on schema private to service_role;
grant select, insert, update, delete on public.transport_rates, public.transport_bookings, public.transport_jobs to service_role;
