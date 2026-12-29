-- "My file": the owner can now sign first, so each team member sees the company's
-- signature before they sign. A file is final once all three have signed, in any
-- order that keeps the witness after the team member.

-- Every agreement in this person's file has all three signatures.
create function private.staff_file_complete(p_member uuid)
returns boolean language sql stable security definer set search_path = '' as $$
  select exists (select 1 from public.staff_documents where member_id = p_member and kind = 'agreement')
    and not exists (select 1 from public.staff_documents where member_id = p_member and kind = 'agreement'
      and (signed_at is null or witnessed_at is null or company_signed_at is null))
$$;
revoke all on function private.staff_file_complete(uuid) from public, anon;
grant execute on function private.staff_file_complete(uuid) to authenticated;

-- The letter now waits for the whole file, not just the owner's signature.
drop policy "Own documents, or all for the owner" on public.staff_documents;
create policy "Own documents, or all for the owner" on public.staff_documents
  for select to authenticated
  using (
    (select private.is_active_owner())
    or (member_id = (select private.my_member_id()) and (kind = 'agreement' or private.staff_file_complete(member_id)))
  );

create or replace function private.staff_documents_guard()
returns trigger language plpgsql security definer set search_path = '' as $$
begin
  if old.company_signed_at is not null and (
      (old.signed_at is not null and old.witnessed_at is not null)
      or (old.kind = 'letter' and private.staff_file_complete(old.member_id))) then
    raise exception 'This document is fully signed and cannot be changed.';
  end if;
  if tg_op = 'DELETE' then
    if old.signed_at is not null or old.company_signed_at is not null then raise exception 'A signed document cannot be deleted.'; end if;
    return old;
  end if;
  if (old.signed_at is not null or old.company_signed_at is not null)
      and (new.body, new.body_hash, new.title, new.member_id, new.role_title)
        is distinct from (old.body, old.body_hash, old.title, old.member_id, old.role_title) then
    raise exception 'The text of a signed document cannot be changed.';
  end if;
  return new;
end$$;
revoke all on function private.staff_documents_guard() from public, anon, authenticated;

-- The owner signs for the company: one signature for every file given.
drop function public.countersign_staff_documents(uuid, text);
create function public.sign_documents_for_company(p_members uuid[], p_signature text)
returns int language plpgsql security definer set search_path = '' as $$
declare v_name text; v_files int;
begin
  perform private.require_mfa();
  if not private.is_active_owner() then raise exception 'Only the owner can sign for the company.'; end if;
  perform private.check_signature(p_signature);
  select full_name into v_name from public.admin_team_members where user_id = auth.uid();
  with done as (
    update public.staff_documents set company_name = v_name, company_position = 'Founder & CEO', company_signature = p_signature,
      company_user_id = auth.uid(), company_signed_at = now()
    where member_id = any (p_members) and company_signed_at is null
    returning member_id)
  select count(distinct member_id) into v_files from done;
  if v_files = 0 then raise exception 'You have already signed these documents.'; end if;
  return v_files;
end$$;
revoke all on function public.sign_documents_for_company(uuid[], text) from public, anon;
grant execute on function public.sign_documents_for_company(uuid[], text) to authenticated;

-- Start a file again after a mistake. Clears every signature, the company's too.
-- Not possible once the file is final (the guard refuses).
create or replace function public.reopen_staff_documents(p_member uuid)
returns void language plpgsql security definer set search_path = '' as $$
begin
  perform private.require_mfa();
  if not private.is_active_owner() then raise exception 'Only the owner can do this.'; end if;
  update public.staff_documents set signer_name = null, signer_consent = null, signer_signature = null, signer_schedule = null,
    signer_user_id = null, signed_at = null, witness_name = null, witness_contact = null, witness_signature = null, witnessed_at = null,
    company_name = null, company_position = null, company_signature = null, company_user_id = null, company_signed_at = null
  where member_id = p_member;
end$$;
