-- "My file": each team member reads and signs their own agreements on their phone.
--
-- Order: the team member signs each agreement, a witness signs once for the set,
-- then the owner countersigns. After that nothing can be changed.
-- The agreement text lives only here, never in the code. Everyone sees only
-- their own documents; the owner sees all. All writes go through the functions below.

create table public.staff_documents (
  id                uuid primary key default gen_random_uuid(),
  member_id         uuid not null references public.admin_team_members(id) on delete restrict,
  kind              text not null default 'agreement' check (kind in ('agreement', 'letter')),
  position          int not null check (position between 1 and 20),
  title             text not null check (char_length(title) between 3 and 200),
  party_label       text not null default 'Team Member' check (char_length(party_label) <= 60),
  role_title        text not null check (char_length(role_title) <= 120),
  body              jsonb not null check (jsonb_typeof(body) = 'array'),
  body_hash         text not null,
  created_at        timestamptz not null default now(),

  signer_name       text check (char_length(signer_name) between 3 and 120),
  signer_consent    text check (char_length(signer_consent) <= 500),
  signer_signature  text,
  signer_schedule   jsonb,
  signer_user_id    uuid,
  signed_at         timestamptz,

  witness_name      text check (char_length(witness_name) between 3 and 120),
  witness_contact   text check (char_length(witness_contact) between 3 and 200),
  witness_signature text,
  witnessed_at      timestamptz,

  company_name      text,
  company_position  text,
  company_signature text,
  company_user_id   uuid,
  company_signed_at timestamptz,

  unique (member_id, position)
);

alter table public.staff_documents enable row level security;
revoke all on public.staff_documents from anon, authenticated;
grant select on public.staff_documents to authenticated;

create function private.is_active_owner()
returns boolean language sql stable security definer set search_path = '' as $$
  select exists (select 1 from public.admin_team_members m
    where m.user_id = (select auth.uid()) and m.status = 'active' and m.role = 'owner')
$$;

create function private.my_member_id()
returns uuid language sql stable security definer set search_path = '' as $$
  select m.id from public.admin_team_members m
  where m.user_id = (select auth.uid()) and m.status = 'active'
$$;
revoke all on function private.is_active_owner(), private.my_member_id() from public, anon;
grant execute on function private.is_active_owner(), private.my_member_id() to authenticated;

-- A letter shows only once the owner has signed it.
create policy "Own documents, or all for the owner" on public.staff_documents
  for select to authenticated
  using (
    (select private.is_active_owner())
    or (member_id = (select private.my_member_id()) and (kind = 'agreement' or company_signed_at is not null))
  );
create policy "Two-step sign-in required" on public.staff_documents
  as restrictive for select to authenticated using ((select private.mfa_satisfied()));

-- The text can't change once signed, and nothing can once both sides have signed.
create function private.staff_documents_guard()
returns trigger language plpgsql set search_path = '' as $$
begin
  if old.company_signed_at is not null then
    raise exception 'This document is fully signed and cannot be changed.';
  end if;
  if tg_op = 'DELETE' then
    if old.signed_at is not null then raise exception 'A signed document cannot be deleted.'; end if;
    return old;
  end if;
  if old.signed_at is not null and (new.body, new.body_hash, new.title, new.member_id, new.role_title)
      is distinct from (old.body, old.body_hash, old.title, old.member_id, old.role_title) then
    raise exception 'The text of a signed document cannot be changed.';
  end if;
  return new;
end$$;
create trigger staff_documents_guard before update or delete on public.staff_documents
  for each row execute function private.staff_documents_guard();

create function private.check_signature(p text)
returns void language plpgsql immutable set search_path = '' as $$
begin
  if p is null or p !~ '^data:image/png;base64,iVBORw0KGgo[A-Za-z0-9+/]+=*$' or length(p) not between 300 and 300000 then
    raise exception 'Please draw your signature again.';
  end if;
end$$;

-- 1. The team member signs one agreement. p_hash proves which text they were shown.
create function public.sign_my_document(p_id uuid, p_hash text, p_name text, p_consent text, p_signature text, p_schedule jsonb default null)
returns void language plpgsql security definer set search_path = '' as $$
declare d public.staff_documents;
begin
  perform private.require_mfa();
  select * into d from public.staff_documents where id = p_id and member_id = private.my_member_id() and kind = 'agreement' for update;
  if not found then raise exception 'This document is not in your file.'; end if;
  if d.signed_at is not null then raise exception 'You have already signed this document.'; end if;
  if d.body_hash is distinct from p_hash then raise exception 'This document has changed. Reload the page and read it again.'; end if;
  if coalesce(char_length(trim(p_name)), 0) not between 3 and 120 or trim(p_name) !~ '\s' then
    raise exception 'Enter your full legal name, as shown on your Ghana Card.';
  end if;
  if coalesce(trim(p_consent), '') = '' then raise exception 'Please confirm that you have read and agree.'; end if;
  perform private.check_signature(p_signature);
  if d.body @> '[{"t":"ip"}]' and (p_schedule is null or jsonb_typeof(p_schedule) <> 'array'
      or jsonb_array_length(p_schedule) > 10 or length(p_schedule::text) > 8000) then
    raise exception 'Please complete Schedule A.';
  end if;
  update public.staff_documents set signer_name = trim(p_name), signer_consent = trim(p_consent), signer_signature = p_signature,
    signer_schedule = case when d.body @> '[{"t":"ip"}]' then p_schedule end, signer_user_id = auth.uid(), signed_at = now()
  where id = d.id;
end$$;

-- 2. The witness signs once, on the team member's phone, for every agreement just signed.
create function public.witness_my_documents(p_name text, p_contact text, p_signature text)
returns void language plpgsql security definer set search_path = '' as $$
declare v_member uuid := private.my_member_id();
begin
  perform private.require_mfa();
  perform 1 from public.staff_documents where member_id = v_member for update;
  if not exists (select 1 from public.staff_documents where member_id = v_member and kind = 'agreement') then
    raise exception 'There are no documents in your file yet.';
  end if;
  if exists (select 1 from public.staff_documents where member_id = v_member and kind = 'agreement' and signed_at is null) then
    raise exception 'Sign every document before your witness signs.';
  end if;
  if exists (select 1 from public.staff_documents where member_id = v_member and kind = 'agreement' and witnessed_at is not null) then
    raise exception 'Your witness has already signed.';
  end if;
  if coalesce(char_length(trim(p_name)), 0) not between 3 and 120 or trim(p_name) !~ '\s' then raise exception 'Enter the witness''s full name.'; end if;
  if coalesce(char_length(trim(p_contact)), 0) not between 3 and 200 then raise exception 'Enter the witness''s phone number or address.'; end if;
  if exists (select 1 from public.staff_documents where member_id = v_member and lower(signer_name) = lower(trim(p_name)))
    or exists (select 1 from public.admin_team_members where role = 'owner' and lower(full_name) = lower(trim(p_name))) then
    raise exception 'The witness must be someone other than the two people signing.';
  end if;
  perform private.check_signature(p_signature);
  update public.staff_documents set witness_name = trim(p_name), witness_contact = trim(p_contact), witness_signature = p_signature, witnessed_at = now()
  where member_id = v_member and kind = 'agreement';
end$$;

-- 3. The owner countersigns everything in one person's file, including their letter.
create function public.countersign_staff_documents(p_member uuid, p_signature text)
returns void language plpgsql security definer set search_path = '' as $$
declare v_name text;
begin
  perform private.require_mfa();
  if not private.is_active_owner() then raise exception 'Only the owner can countersign.'; end if;
  perform 1 from public.staff_documents where member_id = p_member for update;
  if not exists (select 1 from public.staff_documents where member_id = p_member and kind = 'agreement') then
    raise exception 'There are no documents in this file.';
  end if;
  if exists (select 1 from public.staff_documents where member_id = p_member and kind = 'agreement' and (signed_at is null or witnessed_at is null)) then
    raise exception 'The team member and their witness must sign first.';
  end if;
  if exists (select 1 from public.staff_documents where member_id = p_member and company_signed_at is not null) then
    raise exception 'You have already countersigned this file.';
  end if;
  perform private.check_signature(p_signature);
  select full_name into v_name from public.admin_team_members where user_id = auth.uid();
  update public.staff_documents set company_name = v_name, company_position = 'Founder & CEO', company_signature = p_signature,
    company_user_id = auth.uid(), company_signed_at = now()
  where member_id = p_member;
end$$;

-- A mistake (a misspelt name, say): the owner clears the signatures so they can sign again.
-- Not possible once countersigned.
create function public.reopen_staff_documents(p_member uuid)
returns void language plpgsql security definer set search_path = '' as $$
begin
  perform private.require_mfa();
  if not private.is_active_owner() then raise exception 'Only the owner can do this.'; end if;
  update public.staff_documents set signer_name = null, signer_consent = null, signer_signature = null, signer_schedule = null,
    signer_user_id = null, signed_at = null, witness_name = null, witness_contact = null, witness_signature = null, witnessed_at = null
  where member_id = p_member;
end$$;

-- The owner adds documents from a prepared file. Replaces unsigned ones; refuses if anything is signed.
create function public.import_staff_documents(p_documents jsonb)
returns int language plpgsql security definer set search_path = '' as $$
declare v_count int;
begin
  perform private.require_mfa();
  if not private.is_active_owner() then raise exception 'Only the owner can add documents.'; end if;
  if jsonb_typeof(p_documents) is distinct from 'array' or jsonb_array_length(p_documents) not between 1 and 100 then
    raise exception 'This is not a documents file.';
  end if;
  if exists (select 1 from public.staff_documents s join jsonb_array_elements(p_documents) d on s.member_id = (d ->> 'member_id')::uuid
             where s.signed_at is not null or s.company_signed_at is not null) then
    raise exception 'Someone in this file has already signed. Their documents cannot be replaced.';
  end if;
  delete from public.staff_documents where member_id in (select (d ->> 'member_id')::uuid from jsonb_array_elements(p_documents) d);
  insert into public.staff_documents (member_id, kind, position, title, party_label, role_title, body, body_hash)
  select (d ->> 'member_id')::uuid, coalesce(d ->> 'kind', 'agreement'), (d ->> 'position')::int, d ->> 'title',
    coalesce(d ->> 'party_label', 'Team Member'), d ->> 'role_title', d -> 'body',
    encode(sha256(convert_to((d -> 'body')::text, 'UTF8')), 'hex')
  from jsonb_array_elements(p_documents) d;
  get diagnostics v_count = row_count;
  return v_count;
end$$;

revoke all on function public.sign_my_document(uuid, text, text, text, text, jsonb), public.witness_my_documents(text, text, text),
  public.countersign_staff_documents(uuid, text), public.reopen_staff_documents(uuid), public.import_staff_documents(jsonb) from public, anon;
grant execute on function public.sign_my_document(uuid, text, text, text, text, jsonb), public.witness_my_documents(text, text, text),
  public.countersign_staff_documents(uuid, text), public.reopen_staff_documents(uuid), public.import_staff_documents(jsonb) to authenticated;
