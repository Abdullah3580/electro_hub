-- One delivery per order per organization.
create unique index if not exists deliveries_org_order_unique
  on public.deliveries (org_id, order_id);
