drop function if exists public.respond_to_offer(uuid, boolean);
drop policy "Own requests add" on public.sell_requests;

alter table public.sell_requests drop constraint sell_requests_status_check;
comment on column public.sell_requests.offer_amount is 'DEPRECATED: sellers get share_percent of sale_price instead';
alter table public.sell_requests
  add column share_percent integer not null default 60 check (share_percent between 0 and 100),
  add column listing_id uuid references public.listings(id) on delete set null,
  add column sale_price integer check (sale_price is null or sale_price >= 0),
  add column payout_amount integer check (payout_amount is null or payout_amount >= 0),
  add constraint sell_requests_status_check
    check (status in ('received','approved','declined','arrived','listed','sold','paid'));
create index sell_requests_listing_idx on public.sell_requests (listing_id);

create policy "Own requests add" on public.sell_requests for insert to authenticated
  with check (
    user_id = (select auth.uid()) and status = 'received' and staff_note is null
    and offer_amount is null and listing_id is null and sale_price is null and payout_amount is null
  );