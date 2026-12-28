begin;

create table if not exists public.rate_limits (
  key text primary key,
  window_start timestamptz not null default now(),
  hits int not null default 1
);
alter table public.rate_limits enable row level security;

create or replace function public.hit_rate_limit(p_key text, p_max int, p_window int)
returns boolean language plpgsql security definer set search_path = public as $$
declare v_hits int;
begin
  insert into public.rate_limits as r (key) values (p_key)
  on conflict (key) do update set
    hits = case when r.window_start < now() - make_interval(secs => p_window) then 1 else r.hits + 1 end,
    window_start = case when r.window_start < now() - make_interval(secs => p_window) then now() else r.window_start end
  returning hits into v_hits;
  return v_hits <= p_max;
end $$;

create or replace function public.adjust_stock(p_org uuid, p_product uuid, p_variant uuid, p_delta int)
returns void language plpgsql security definer set search_path = public as $$
begin
  if p_variant is null then
    update public.products set stock_qty = stock_qty + p_delta where org_id = p_org and id = p_product;
  else
    update public.product_variants set stock_qty = stock_qty + p_delta where org_id = p_org and id = p_variant;
  end if;
end $$;

create or replace function public.consume_discount(p_id uuid)
returns boolean language plpgsql security definer set search_path = public as $$
begin
  update public.discounts set used_count = used_count + 1
  where id = p_id and (max_uses is null or used_count < max_uses);
  return found;
end $$;

-- Server only.
revoke execute on function public.hit_rate_limit(text, int, int) from public, anon, authenticated;
revoke execute on function public.adjust_stock(uuid, uuid, uuid, int) from public, anon, authenticated;
revoke execute on function public.consume_discount(uuid) from public, anon, authenticated;
grant execute on function public.hit_rate_limit(text, int, int) to service_role;
grant execute on function public.adjust_stock(uuid, uuid, uuid, int) to service_role;
grant execute on function public.consume_discount(uuid) to service_role;

-- A failed/returned/cancelled delivery no longer blocks sending the order again.
drop index if exists public.deliveries_org_order_unique;
create unique index deliveries_org_order_unique on public.deliveries (org_id, order_id)
  where status not in ('failed', 'returned', 'cancelled');

-- Media: visitors see only display columns of active orgs.
drop policy if exists media_anon_select on public.media;
create policy media_anon_select on public.media for select to anon
  using (exists (select 1 from public.orgs o where o.id = media.org_id and o.is_active));
revoke select on public.media from anon;
grant select (id, org_id, path, alt, mime, width, height) on public.media to anon;

-- Storage: no public listing (public URLs still work); viewers and riders cannot write.
drop policy if exists media_bucket_public_read on storage.objects;
drop policy if exists media_bucket_org_insert on storage.objects;
drop policy if exists media_bucket_org_update on storage.objects;
drop policy if exists media_bucket_org_delete on storage.objects;
drop policy if exists media_bucket_staff_write on storage.objects;
create policy media_bucket_staff_write on storage.objects for all to authenticated
  using (bucket_id = 'media' and exists (select 1 from public.org_members m
    where m.user_id = auth.uid() and m.org_id::text = (storage.foldername(name))[1]
      and m.role in ('owner','admin','manager','staff')))
  with check (bucket_id = 'media' and exists (select 1 from public.org_members m
    where m.user_id = auth.uid() and m.org_id::text = (storage.foldername(name))[1]
      and m.role in ('owner','admin','manager','staff')));

commit;
