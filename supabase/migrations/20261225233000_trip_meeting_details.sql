-- Custom trips: who the customer meets. Each partner adds a contact person,
-- meeting place and time, and transport adds the car. Phone numbers stay hidden
-- until the customer has paid something. One email goes out when all is filled in.

alter table public.transport_jobs add column vehicle_details text check (char_length(vehicle_details) <= 80);
alter table public.trip_jobs
  add column contact_name text check (char_length(contact_name) <= 120),
  add column contact_phone text check (char_length(contact_phone) <= 40),
  add column meet_place text check (char_length(meet_place) <= 200),
  add column meet_time time;
alter table public.trip_plans add column details_email_at timestamptz;

-- How many partners still have to say who is coming.
create function private.trip_missing(p_plan uuid)
returns int language sql stable set search_path to '' as $$
  select (select count(*) from public.trip_jobs j where j.plan_id = p_plan and j.status = 'accepted' and j.contact_name is null
      and exists (select 1 from public.trip_plan_items i where i.job_id = j.id and i.status = 'active'))::int
    + (select count(*) from public.trip_plans p join public.transport_bookings b on b.id = p.transport_id and b.status = 'accepted'
        join public.transport_jobs t on t.booking_id = b.id and t.status = 'accepted'
        where p.id = p_plan and (t.driver_name is null or t.vehicle_details is null))::int
$$;

-- Everyone the customer meets, except the driver. Empty while a trip is not confirmed.
create function private.trip_hosts(p_plan uuid)
returns jsonb language sql stable set search_path to '' as $$
  select coalesce(jsonb_agg(jsonb_build_object('partner', j.partner_name, 'items', x.names, 'name', j.contact_name,
      'phone', case when p.amount_paid > 0 then j.contact_phone end, 'place', j.meet_place, 'time', to_char(j.meet_time, 'HH24:MI'))
      order by j.meet_time nulls last, j.partner_name), '[]'::jsonb)
  from public.trip_plans p join public.trip_jobs j on j.plan_id = p.id and j.status = 'accepted'
  cross join lateral (select string_agg(i.name, ', ' order by i.name) as names from public.trip_plan_items i
    where i.job_id = j.id and i.status = 'active') x
  where p.id = p_plan and x.names is not null and private.trip_state(p.id) in ('confirmed','completed')
$$;

-- The driver, with the phone number only once something is paid.
create function private.trip_driver(p_plan uuid)
returns jsonb language sql stable set search_path to '' as $$
  select jsonb_build_object('name', t.driver_name, 'phone', case when p.amount_paid > 0 then t.driver_phone end,
      'plate', t.vehicle_plate, 'car', t.vehicle_details)
  from public.trip_plans p join public.transport_bookings b on b.id = p.transport_id and b.status in ('accepted','completed')
  join public.transport_jobs t on t.booking_id = b.id and t.status = 'accepted' and t.driver_name is not null
  where p.id = p_plan
$$;

create or replace function public.transport_booking_view(p_token uuid)
returns jsonb language plpgsql set search_path to '' as $$
begin
  perform private.transport_expire();
  return (select jsonb_build_object('reference', b.reference, 'status', b.status, 'trip', b.trip, 'vehicle', b.vehicle,
      'date', b.travel_date, 'time', to_char(b.pickup_time, 'HH24:MI'), 'pickup', b.pickup, 'dropoff', b.dropoff,
      'passengers', b.passengers, 'price', b.price, 'isTest', b.is_test,
      'driver', case when b.status in ('accepted','completed') and j.driver_name is not null
        then jsonb_build_object('name', j.driver_name, 'phone', j.driver_phone, 'plate', j.vehicle_plate, 'car', j.vehicle_details) end)
    from public.transport_bookings b
    left join public.transport_jobs j on j.booking_id = b.id and j.status = 'accepted'
    where b.token = p_token);
end $$;

create or replace function public.transport_job_view(p_token uuid)
returns jsonb language plpgsql set search_path to '' as $$
begin
  perform private.transport_expire();
  return (select jsonb_build_object('reference', b.reference, 'partner', j.partner_name, 'status', j.status,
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

-- The new argument has a default, so the website that is live now keeps working.
drop function public.transport_job_driver(uuid, text, text, text);
create function public.transport_job_driver(p_token uuid, p_name text, p_phone text, p_plate text, p_car text default null)
returns boolean language plpgsql set search_path to '' as $$
declare v_job public.transport_jobs;
begin
  select j.* into v_job from public.transport_jobs j join public.transport_bookings b on b.id = j.booking_id
    where j.token = p_token and j.status = 'accepted' and b.status = 'accepted' for update of j;
  if v_job.id is null then return false; end if;
  update public.transport_jobs set driver_name = left(p_name, 120), driver_phone = left(p_phone, 40),
      vehicle_plate = left(p_plate, 20), vehicle_details = left(p_car, 80) where id = v_job.id;
  -- A different driver or car means the customer has to be told again.
  if (v_job.driver_name, v_job.driver_phone, v_job.vehicle_plate, v_job.vehicle_details)
    is distinct from (left(p_name, 120), left(p_phone, 40), left(p_plate, 20), left(p_car, 80)) then
    update public.trip_plans set details_email_at = null where transport_id = v_job.booking_id;
  end if;
  return true;
end $$;

create function public.trip_job_contact(p_token uuid, p_name text, p_phone text, p_place text, p_time time)
returns boolean language plpgsql set search_path to '' as $$
declare v_job public.trip_jobs;
begin
  select j.* into v_job from public.trip_jobs j join public.trip_plans p on p.id = j.plan_id
    where j.token = p_token and j.status = 'accepted' and p.status = 'open' for update of j;
  if v_job.id is null then return false; end if;
  update public.trip_jobs set contact_name = left(p_name, 120), contact_phone = left(p_phone, 40),
      meet_place = left(p_place, 200), meet_time = p_time where id = v_job.id;
  if (v_job.contact_name, v_job.contact_phone, v_job.meet_place, v_job.meet_time)
    is distinct from (left(p_name, 120), left(p_phone, 40), left(p_place, 200), p_time) then
    update public.trip_plans set details_email_at = null where id = v_job.plan_id;
  end if;
  return true;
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
      'contact', case when j.contact_name is not null then jsonb_build_object('name', j.contact_name, 'phone', j.contact_phone,
        'place', j.meet_place, 'time', to_char(j.meet_time, 'HH24:MI')) end,
      'customer', case when j.status = 'accepted' and p.status = 'open'
        then jsonb_build_object('name', p.full_name, 'phone', p.phone, 'pickup',
          (select b.pickup from public.transport_bookings b where b.id = p.transport_id and b.status <> 'cancelled')) end)
    from public.trip_jobs j join public.trip_plans p on p.id = j.plan_id
    left join public.trip_plan_items i on i.job_id = j.id and i.status = 'active'
    where j.token = p_token group by j.id, p.id);
end $$;

-- Paid trips where every partner has said who is coming, and the customer has
-- not been told. Marked first, so two clicks at once never send two emails.
create function public.trip_claim_details(p_test boolean)
returns jsonb language plpgsql set search_path to '' as $$
declare v jsonb;
begin
  with claimed as (
    update public.trip_plans p set details_email_at = now()
      where p.status = 'open' and p.is_test = p_test and p.details_email_at is null and p.amount_paid > 0
        and p.travel_date >= current_date and private.trip_state(p.id) = 'confirmed' and private.trip_missing(p.id) = 0
        and (private.trip_driver(p.id) is not null or private.trip_hosts(p.id) <> '[]'::jsonb)
      returning p.*)
  select coalesce(jsonb_agg(jsonb_build_object('token', c.token, 'reference', c.reference, 'name', c.full_name, 'email', c.email,
    'trip', c.trip, 'date', c.travel_date, 'time', to_char(c.start_time, 'HH24:MI'),
    'pickup', (select b.pickup from public.transport_bookings b where b.id = c.transport_id and b.status = 'accepted'),
    'driver', private.trip_driver(c.id), 'hosts', private.trip_hosts(c.id))), '[]'::jsonb) into v from claimed c;
  return v;
end $$;

create function public.trip_unclaim_details(p_token uuid)
returns void language sql set search_path to '' as $$
  update public.trip_plans set details_email_at = null where token = p_token
$$;

-- Functions are open to everyone by default: close them, then allow the server.
do $$ declare f text; begin
  foreach f in array array['private.trip_missing(uuid)', 'private.trip_hosts(uuid)', 'private.trip_driver(uuid)',
    'public.transport_job_driver(uuid,text,text,text,text)', 'public.trip_job_contact(uuid,text,text,text,time)',
    'public.trip_claim_details(boolean)', 'public.trip_unclaim_details(uuid)']
  loop
    execute format('revoke all on function %s from public, anon, authenticated', f);
    execute format('grant execute on function %s to service_role', f);
  end loop;
end $$;
