-- Build-your-own trips: customers pick transport, places, food, photos, a stay
-- and extras, and see one total. Each partner gets a job link for their part.
-- Only the website server (service role) can use any of this. Partner costs
-- never reach a customer, and the customer's prices never reach a partner.

create table public.trip_services (
  id uuid primary key default gen_random_uuid(),
  kind text not null check (kind in ('place','guide','tour','food','media','stay','extra')),
  name text not null check (char_length(name) between 2 and 120),
  description text check (char_length(description) <= 300),
  partner_name text check (char_length(partner_name) between 2 and 120),
  partner_phone text,
  trips text[] not null check (cardinality(trips) > 0),
  packages text[] not null default '{}',
  -- 'person': charged for each person. 'group': one price, or one per `covers` people.
  unit text not null check (unit in ('person','group')),
  unit_label text check (char_length(unit_label) <= 30),
  covers int check (covers between 1 and 60),
  cost numeric(10,2) not null check (cost >= 0),
  price numeric(10,2) not null check (price >= 0),
  -- Non-Ghanaian fee, where a site charges one. Empty means the same for all.
  cost_visitor numeric(10,2) check (cost_visitor >= 0),
  price_visitor numeric(10,2) check (price_visitor >= 0),
  min_people int not null default 1 check (min_people between 1 and 60),
  max_people int not null default 60 check (max_people between 1 and 60),
  min_notice_days int not null default 2 check (min_notice_days between 0 and 60),
  active boolean not null default false,
  is_test boolean not null default false,
  updated_at timestamptz not null default now(),
  unique (name, is_test),
  check ((cost_visitor is null) = (price_visitor is null)),
  check (min_people <= max_people)
);

create table public.trip_plans (
  id uuid primary key default gen_random_uuid(),
  reference text not null unique,
  token uuid not null unique default gen_random_uuid(),
  trip text not null,
  travel_date date not null,
  start_time time not null,
  residents int not null check (residents between 0 and 60),
  visitors int not null check (visitors between 0 and 60),
  full_name text not null check (char_length(full_name) between 2 and 120),
  email text not null check (position('@' in email) > 1),
  phone text not null check (char_length(phone) between 7 and 40),
  request text check (char_length(request) <= 1000),
  request_done boolean not null default false,
  transport_id uuid references public.transport_bookings(id) on delete set null,
  status text not null default 'open' check (status in ('open','cancelled','completed')),
  is_test boolean not null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  check (residents + visitors between 1 and 60)
);

create table public.trip_jobs (
  id uuid primary key default gen_random_uuid(),
  plan_id uuid not null references public.trip_plans(id) on delete cascade,
  token uuid not null unique default gen_random_uuid(),
  partner_name text not null,
  partner_phone text,
  status text not null default 'offered' check (status in ('offered','accepted','declined','expired','withdrawn')),
  expires_at timestamptz not null,
  responded_at timestamptz,
  decline_reason text,
  created_at timestamptz not null default now()
);
create index trip_jobs_plan on public.trip_jobs (plan_id);

-- Names and amounts are copied, so later price changes never alter a booking.
create table public.trip_plan_items (
  id uuid primary key default gen_random_uuid(),
  plan_id uuid not null references public.trip_plans(id) on delete cascade,
  job_id uuid references public.trip_jobs(id) on delete set null,
  kind text not null,
  name text not null check (char_length(name) between 2 and 120),
  partner_name text,
  partner_phone text,
  quantity int not null check (quantity >= 1),
  unit_label text not null,
  cost numeric(10,2) not null check (cost >= 0),
  price numeric(10,2) not null check (price >= 0),
  -- 'quoted' waits for the customer to say yes and is not in the total.
  status text not null default 'active' check (status in ('active','quoted','refused','removed')),
  created_at timestamptz not null default now()
);
create index trip_plan_items_plan on public.trip_plan_items (plan_id);
create index trip_plan_items_job on public.trip_plan_items (job_id);

alter table public.trip_services enable row level security;
alter table public.trip_plans enable row level security;
alter table public.trip_jobs enable row level security;
alter table public.trip_plan_items enable row level security;
revoke all on public.trip_services, public.trip_plans, public.trip_jobs, public.trip_plan_items from anon, authenticated;

-- What can be booked for this trip, date and group size.
create function private.trip_open_services(p_trip text, p_people int, p_date date, p_test boolean)
returns setof public.trip_services language sql stable set search_path to '' as $$
  select s.* from public.trip_services s
  where s.active and s.is_test = p_test and p_trip = any (s.trips)
    and p_people between s.min_people and s.max_people
    and p_date >= current_date + s.min_notice_days
$$;

create function public.trip_catalog(p_trip text, p_people int, p_date date, p_test boolean)
returns jsonb language sql stable set search_path to '' as $$
  select jsonb_build_object(
    'transport', public.transport_options(p_trip, p_people, p_date, p_test),
    'services', (select coalesce(jsonb_agg(jsonb_build_object('id', s.id, 'kind', s.kind, 'name', s.name,
        'description', s.description, 'packages', s.packages, 'unit', s.unit, 'unitLabel', s.unit_label,
        'covers', s.covers, 'price', s.price, 'priceVisitor', s.price_visitor) order by s.price, s.name), '[]'::jsonb)
      from private.trip_open_services(p_trip, p_people, p_date, p_test) s))
$$;

create function private.trip_offer(p_plan uuid)
returns void language plpgsql set search_path to '' as $$
declare r record; v_job uuid;
begin
  -- One job per partner, covering everything they supply that isn't on a job yet.
  for r in select i.partner_name, max(i.partner_phone) as phone from public.trip_plan_items i
    where i.plan_id = p_plan and i.status = 'active' and i.job_id is null and i.partner_name is not null
    group by i.partner_name order by i.partner_name
  loop
    insert into public.trip_jobs (plan_id, partner_name, partner_phone, expires_at)
      values (p_plan, r.partner_name, r.phone, private.transport_offer_expiry(now())) returning id into v_job;
    update public.trip_plan_items set job_id = v_job
      where plan_id = p_plan and status = 'active' and job_id is null and partner_name = r.partner_name;
  end loop;
end $$;

create function private.trip_expire()
returns void language sql set search_path to '' as $$
  update public.trip_jobs set status = 'expired', responded_at = now() where status = 'offered' and expires_at < now()
$$;

create function public.trip_book(p jsonb, p_test boolean)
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
  insert into public.trip_plans (reference, trip, travel_date, start_time, residents, visitors, full_name, email, phone,
    request, transport_id, is_test)
  values (v_ref, v_trip, v_date, (p->>'time')::time, v_res, v_vis, p->>'fullName', p->>'email', p->>'phone',
    nullif(p->>'request', ''), v_transport_id, p_test)
  returning id, token into v_id, v_token;

  insert into public.trip_plan_items (plan_id, kind, name, partner_name, partner_phone, quantity, unit_label, cost, price)
  select v_id, s.kind, s.name, s.partner_name, s.partner_phone, private.trip_quantity(s, v_people),
    coalesce(s.unit_label, case s.unit when 'person' then 'person' else 'group' end),
    private.trip_line(s, v_res, v_vis, s.cost, s.cost_visitor), private.trip_line(s, v_res, v_vis, s.price, s.price_visitor)
  from private.trip_open_services(v_trip, v_people, v_date, p_test) s where s.id = any (v_ids);

  perform private.trip_offer(v_id);
  return jsonb_build_object('reference', v_ref, 'token', v_token);
end $$;

create function private.trip_quantity(s public.trip_services, p_people int)
returns int language sql immutable set search_path to '' as $$
  select case when s.unit = 'person' then p_people when s.covers is null then 1 else ceil(p_people::numeric / s.covers)::int end
$$;

create function private.trip_line(s public.trip_services, p_res int, p_vis int, p_amount numeric, p_visitor numeric)
returns numeric language sql immutable set search_path to '' as $$
  select case when s.unit = 'person' then p_res * p_amount + p_vis * coalesce(p_visitor, p_amount)
    else private.trip_quantity(s, p_res + p_vis) * p_amount end
$$;

-- 'confirmed' only when every part is; 'attention' when the team has to act.
create function private.trip_state(p_plan uuid)
returns text language sql stable set search_path to '' as $$
  select case
    when p.status <> 'open' then p.status
    when b.status = 'no_partner' or (p.request is not null and not p.request_done)
      or exists (select 1 from public.trip_plan_items i join public.trip_jobs j on j.id = i.job_id
        where i.plan_id = p.id and i.status = 'active' and j.status in ('declined','expired','withdrawn')) then 'attention'
    when exists (select 1 from public.trip_plan_items i where i.plan_id = p.id and i.status = 'quoted') then 'quoted'
    when b.status = 'searching' or exists (select 1 from public.trip_plan_items i join public.trip_jobs j on j.id = i.job_id
        where i.plan_id = p.id and i.status = 'active' and j.status = 'offered') then 'waiting'
    else 'confirmed' end
  from public.trip_plans p left join public.transport_bookings b on b.id = p.transport_id where p.id = p_plan
$$;

create function private.trip_total(p_plan uuid)
returns numeric language sql stable set search_path to '' as $$
  select coalesce((select b.price from public.trip_plans p join public.transport_bookings b on b.id = p.transport_id
      where p.id = p_plan and (b.status <> 'cancelled' or p.status = 'cancelled')), 0)
    + coalesce((select sum(i.price) from public.trip_plan_items i where i.plan_id = p_plan and i.status = 'active'), 0)
$$;

create function public.trip_view(p_token uuid)
returns jsonb language plpgsql set search_path to '' as $$
begin
  perform private.transport_expire();
  perform private.trip_expire();
  return (select jsonb_build_object('reference', p.reference, 'state', private.trip_state(p.id), 'trip', p.trip,
      'date', p.travel_date, 'time', to_char(p.start_time, 'HH24:MI'), 'people', p.residents + p.visitors,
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

-- The customer says yes or no to an extra we priced for them.
create function public.trip_quote_respond(p_token uuid, p_item uuid, p_accept boolean)
returns boolean language plpgsql set search_path to '' as $$
declare v_plan uuid;
begin
  select id into v_plan from public.trip_plans where token = p_token and status = 'open' for update;
  if v_plan is null then return false; end if;
  update public.trip_plan_items set status = case when p_accept then 'active' else 'refused' end
    where id = p_item and plan_id = v_plan and status = 'quoted';
  if not found then return false; end if;
  perform private.trip_offer(v_plan);
  return true;
end $$;

create function public.trip_job_view(p_token uuid)
returns jsonb language plpgsql set search_path to '' as $$
begin
  perform private.trip_expire();
  return (select jsonb_build_object('reference', p.reference, 'partner', j.partner_name, 'status', j.status,
      'planStatus', p.status, 'trip', p.trip, 'date', p.travel_date, 'time', to_char(p.start_time, 'HH24:MI'),
      'residents', p.residents, 'visitors', p.visitors, 'expiresAt', j.expires_at, 'isTest', p.is_test,
      'payout', coalesce(sum(i.cost), 0),
      'items', coalesce(jsonb_agg(jsonb_build_object('name', i.name, 'quantity', i.quantity, 'unitLabel', i.unit_label,
        'pay', i.cost) order by i.name) filter (where i.id is not null), '[]'::jsonb),
      'customer', case when j.status = 'accepted' and p.status = 'open'
        then jsonb_build_object('name', p.full_name, 'phone', p.phone) end)
    from public.trip_jobs j join public.trip_plans p on p.id = j.plan_id
    left join public.trip_plan_items i on i.job_id = j.id and i.status = 'active'
    where j.token = p_token group by j.id, p.id);
end $$;

create function public.trip_job_respond(p_token uuid, p_accept boolean, p_reason text default null)
returns text language plpgsql set search_path to '' as $$
begin
  perform private.trip_expire();
  perform 1 from public.trip_plans p join public.trip_jobs j on j.plan_id = p.id
    where j.token = p_token and p.status = 'open' for update of p;
  if not found then return 'closed'; end if;
  update public.trip_jobs set status = case when p_accept then 'accepted' else 'declined' end, responded_at = now(),
      decline_reason = case when p_accept then null else left(p_reason, 200) end
    where token = p_token and status = 'offered';
  if not found then return 'closed'; end if;
  return case when p_accept then 'accepted' else 'declined' end;
end $$;

create function public.trip_admin_overview()
returns jsonb language plpgsql set search_path to '' as $$
begin
  perform private.transport_expire();
  perform private.trip_expire();
  return jsonb_build_object(
    'plans', (select coalesce(jsonb_agg(to_jsonb(p) || jsonb_build_object('state', private.trip_state(p.id), 'total', private.trip_total(p.id),
        'items', (select coalesce(jsonb_agg(to_jsonb(i) order by i.created_at, i.kind, i.name), '[]'::jsonb) from public.trip_plan_items i where i.plan_id = p.id),
        'jobs', (select coalesce(jsonb_agg(to_jsonb(j) order by j.created_at, j.partner_name), '[]'::jsonb) from public.trip_jobs j where j.plan_id = p.id),
        'transport', (select to_jsonb(b) || jsonb_build_object('jobs', (select coalesce(jsonb_agg(to_jsonb(t) order by t.position), '[]'::jsonb)
            from public.transport_jobs t where t.booking_id = b.id)) from public.transport_bookings b where b.id = p.transport_id)
      ) order by p.created_at desc), '[]'::jsonb)
      from (select * from public.trip_plans order by created_at desc limit 200) p),
    'services', (select coalesce(jsonb_agg(to_jsonb(s) order by s.is_test, s.kind, s.name), '[]'::jsonb) from public.trip_services s));
end $$;

create function public.trip_admin_action(p_plan uuid, p_action text, p_id uuid default null, p jsonb default '{}')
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

-- Add a choice (no id) or change one.
create function public.trip_admin_service(p jsonb)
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
    covers = (p->>'covers')::int, cost = (p->>'cost')::numeric, price = (p->>'price')::numeric,
    cost_visitor = (p->>'costVisitor')::numeric, price_visitor = (p->>'priceVisitor')::numeric,
    min_notice_days = (p->>'notice')::int, active = (p->>'active')::boolean, updated_at = now()
    where id = v_id;
  return found;
end $$;

-- Functions are open to everyone by default: close them, then allow the server.
do $$ declare f record; begin
  for f in select p.oid::regprocedure as sig from pg_proc p
    where p.pronamespace in ('public'::regnamespace, 'private'::regnamespace) and p.proname like 'trip\_%'
      and p.proname in ('trip_open_services','trip_catalog','trip_offer','trip_expire','trip_book','trip_quantity','trip_line','trip_state',
        'trip_total','trip_view','trip_quote_respond','trip_job_view','trip_job_respond','trip_admin_overview','trip_admin_action','trip_admin_service')
  loop
    execute format('revoke all on function %s from public, anon, authenticated', f.sig);
    execute format('grant execute on function %s to service_role', f.sig);
  end loop;
end $$;
grant select, insert, update, delete on public.trip_services, public.trip_plans, public.trip_jobs, public.trip_plan_items to service_role;
