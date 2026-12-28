begin;

-- 1. Public visitors must not read cost_price.
revoke select on public.products from anon;
grant select (id, org_id, name, slug, description, brand, category_id, status, price, compare_at_price,
  sku, barcode, hs_code, track_stock, stock_qty, low_stock_threshold, allow_backorder, weight_grams,
  tags, attributes, seo, is_featured, position, created_at, updated_at) on public.products to anon;

-- 2. Secrets: settings (payment API keys) for owner/admin, courier credentials for staff+.
drop policy if exists org_settings_select_members on public.org_settings;
drop policy if exists courier_accounts_select_members on public.courier_accounts;
create policy courier_accounts_select_members on public.courier_accounts
  for select to authenticated
  using (public.has_org_role(org_id, array['owner','admin','manager','staff']));

-- 3. Only an owner can create, change or remove an owner.
drop policy if exists org_members_manage_owner_admin on public.org_members;
create policy org_members_manage_owner_admin on public.org_members
  for all to authenticated
  using (public.has_org_role(org_id, array['owner']) or (public.has_org_role(org_id, array['admin']) and role <> 'owner'))
  with check (public.has_org_role(org_id, array['owner']) or (public.has_org_role(org_id, array['admin']) and role <> 'owner'));

drop policy if exists invitations_all_owner_admin on public.invitations;
create policy invitations_all_owner_admin on public.invitations
  for all to authenticated
  using (public.has_org_role(org_id, array['owner']) or (public.has_org_role(org_id, array['admin']) and role <> 'owner'))
  with check (public.has_org_role(org_id, array['owner']) or (public.has_org_role(org_id, array['admin']) and role <> 'owner'));

-- 4. Org owners cannot change their own plan or re-activate a suspended org.
create or replace function public.protect_org_columns() returns trigger
language plpgsql as $$
begin
  if current_user in ('anon', 'authenticated')
     and (new.plan is distinct from old.plan or new.is_active is distinct from old.is_active) then
    raise exception 'plan and is_active are managed by the platform';
  end if;
  return new;
end $$;
drop trigger if exists orgs_protect_columns on public.orgs;
create trigger orgs_protect_columns before update on public.orgs
  for each row execute function public.protect_org_columns();

-- 5. Document numbers: members (or the server) only.
create or replace function public.next_doc_number(p_org uuid, p_doc_type text, p_prefix text)
returns text language plpgsql security definer set search_path = public as $$
declare v_no int; v_padding int;
begin
  if auth.role() = 'authenticated' and not public.is_org_member(p_org) then
    raise exception 'not a member of this organization';
  end if;
  insert into public.doc_sequences (org_id, doc_type, prefix) values (p_org, p_doc_type, p_prefix)
  on conflict (org_id, doc_type) do nothing;
  update public.doc_sequences set next_no = next_no + 1
  where org_id = p_org and doc_type = p_doc_type
  returning next_no - 1, padding into v_no, v_padding;
  return p_prefix || lpad(v_no::text, v_padding, '0');
end $$;
revoke execute on function public.next_doc_number(uuid, text, text) from public, anon;
grant execute on function public.next_doc_number(uuid, text, text) to authenticated, service_role;

-- 6. Payments are written only by the server (verification stays in one place).
drop policy if exists payments_write_staff on public.payments;

-- 7. Riders could edit any column of their delivery, including COD amount.
drop policy if exists deliveries_update_rider on public.deliveries;

commit;
