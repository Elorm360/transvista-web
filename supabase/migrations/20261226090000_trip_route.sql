-- Planned route for custom trips: where each choice is, and what the route
-- needs. Google's terms don't let us keep its routes, so none are stored here.

alter table public.trip_services
  add column lat numeric(9,6) check (lat between 4 and 12),
  add column lng numeric(9,6) check (lng between -4 and 2),
  add constraint trip_services_place check ((lat is null) = (lng is null));

-- Locations are looked up by name, so correcting one also fixes trips already booked.
create function public.trip_route(p_token uuid)
returns jsonb language sql stable set search_path to '' as $$
  select jsonb_build_object('trip', p.trip, 'date', p.travel_date, 'time', to_char(p.start_time, 'HH24:MI'), 'pickup', b.pickup,
    'items', (select coalesce(jsonb_agg(jsonb_build_object('name', i.name, 'kind', i.kind, 'hours', coalesce(i.hours, s.hours),
        'lat', s.lat, 'lng', s.lng, 'meet', case when j.status = 'accepted' then to_char(j.meet_time, 'HH24:MI') end) order by i.name), '[]'::jsonb)
      from public.trip_plan_items i
      left join lateral (select x.hours, x.lat, x.lng from public.trip_services x where x.name = i.name and x.is_test = p.is_test
        order by x.lat is null, x.active desc, x.id limit 1) s on true
      left join public.trip_jobs j on j.id = i.job_id
      where i.plan_id = p.id and i.status = 'active'))
  from public.trip_plans p join public.transport_bookings b on b.id = p.transport_id and b.status <> 'cancelled'
  where p.token = p_token and p.status <> 'cancelled'
$$;
revoke all on function public.trip_route(uuid) from public, anon, authenticated;
grant execute on function public.trip_route(uuid) to service_role;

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
    min_notice_days = (p->>'notice')::int, active = (p->>'active')::boolean, updated_at = now()
    where id = v_id;
  return found;
end $$;
