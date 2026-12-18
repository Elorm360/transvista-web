-- Structured price list and business terms from the partner application form.
alter table public.partner_applications
  add column if not exists pricing jsonb;

comment on column public.partner_applications.pricing is
  'Structured price list and business terms from the partner form (validated in app/actions/partners.ts).';

alter table public.partner_applications
  add constraint partner_applications_pricing_size check (pricing is null or pg_column_size(pricing) <= 20000);
