create type public.app_role as enum ('admin', 'user');

create table public.user_roles (
  id uuid primary key default gen_random_uuid(),
  user_id uuid references auth.users(id) on delete cascade not null,
  role public.app_role not null,
  unique (user_id, role)
);
grant select on public.user_roles to authenticated;
grant all on public.user_roles to service_role;
alter table public.user_roles enable row level security;

create or replace function public.has_role(_user_id uuid, _role public.app_role)
returns boolean language sql stable security definer set search_path = public as $$
  select exists (select 1 from public.user_roles where user_id = _user_id and role = _role)
$$;
revoke execute on function public.has_role(uuid, public.app_role) from public, anon;
grant execute on function public.has_role(uuid, public.app_role) to authenticated, service_role;

create policy "Users read own roles" on public.user_roles for select to authenticated
  using (user_id = (select auth.uid()));

-- Shop items
create table public.listings (
  id uuid primary key default gen_random_uuid(),
  title text not null,
  description text not null default '',
  price integer not null check (price >= 0),
  category text not null,
  condition text not null,
  image_path text,
  status text not null default 'available' check (status in ('available','reserved','sold')),
  is_example boolean not null default false,
  created_at timestamptz not null default now()
);
create index listings_created_idx on public.listings (created_at desc, id);
create index listings_category_idx on public.listings (category);
grant select on public.listings to anon;
grant select, insert, update, delete on public.listings to authenticated;
grant all on public.listings to service_role;
alter table public.listings enable row level security;
create policy "Anyone reads listings (anon)" on public.listings for select to anon using (true);
create policy "Anyone reads listings" on public.listings for select to authenticated using (true);
create policy "Staff add listings" on public.listings for insert to authenticated
  with check ((select public.has_role((select auth.uid()), 'admin')));
create policy "Staff update listings" on public.listings for update to authenticated
  using ((select public.has_role((select auth.uid()), 'admin')))
  with check ((select public.has_role((select auth.uid()), 'admin')));
create policy "Staff delete listings" on public.listings for delete to authenticated
  using ((select public.has_role((select auth.uid()), 'admin')));

-- Saved items
create table public.favorites (
  user_id uuid not null default auth.uid(),
  listing_id uuid not null references public.listings(id) on delete cascade,
  created_at timestamptz not null default now(),
  primary key (user_id, listing_id)
);
create index favorites_listing_idx on public.favorites (listing_id);
grant select, insert, delete on public.favorites to authenticated;
grant all on public.favorites to service_role;
alter table public.favorites enable row level security;
create policy "Own favorites read" on public.favorites for select to authenticated using (user_id = (select auth.uid()));
create policy "Own favorites add" on public.favorites for insert to authenticated with check (user_id = (select auth.uid()));
create policy "Own favorites remove" on public.favorites for delete to authenticated using (user_id = (select auth.uid()));

-- Reservations
create table public.reservations (
  id uuid primary key default gen_random_uuid(),
  listing_id uuid not null references public.listings(id) on delete cascade,
  user_id uuid not null,
  created_at timestamptz not null default now(),
  unique (listing_id)
);
create index reservations_user_idx on public.reservations (user_id, created_at desc);
grant select on public.reservations to authenticated;
grant all on public.reservations to service_role;
alter table public.reservations enable row level security;
create policy "Own or staff reservations read" on public.reservations for select to authenticated
  using (user_id = (select auth.uid()) or (select public.has_role((select auth.uid()), 'admin')));

create or replace function public.reserve_listing(_listing_id uuid)
returns boolean language plpgsql security definer set search_path = public as $$
declare _uid uuid := auth.uid(); _ok uuid;
begin
  if _uid is null then raise exception 'not signed in'; end if;
  update public.listings set status = 'reserved'
    where id = _listing_id and status = 'available' and is_example = false
    returning id into _ok;
  if _ok is null then return false; end if;
  insert into public.reservations (listing_id, user_id) values (_listing_id, _uid);
  return true;
end $$;
revoke execute on function public.reserve_listing(uuid) from public, anon;
grant execute on function public.reserve_listing(uuid) to authenticated, service_role;

-- Send-in requests
create table public.sell_requests (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid(),
  title text not null,
  category text not null,
  condition text not null,
  description text not null default '',
  asking_price integer check (asking_price is null or asking_price >= 0),
  image_path text,
  status text not null default 'received'
    check (status in ('received','offer','accepted','declined','arrived','listed','sold')),
  offer_amount integer check (offer_amount is null or offer_amount >= 0),
  staff_note text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index sell_requests_user_idx on public.sell_requests (user_id, created_at desc);
create index sell_requests_created_idx on public.sell_requests (created_at desc, id);
grant select, insert, update, delete on public.sell_requests to authenticated;
grant all on public.sell_requests to service_role;
alter table public.sell_requests enable row level security;
create policy "Own or staff requests read" on public.sell_requests for select to authenticated
  using (user_id = (select auth.uid()) or (select public.has_role((select auth.uid()), 'admin')));
create policy "Own requests add" on public.sell_requests for insert to authenticated
  with check (user_id = (select auth.uid()) and status = 'received' and offer_amount is null and staff_note is null);
create policy "Staff update requests" on public.sell_requests for update to authenticated
  using ((select public.has_role((select auth.uid()), 'admin')))
  with check ((select public.has_role((select auth.uid()), 'admin')));
create policy "Staff delete requests" on public.sell_requests for delete to authenticated
  using ((select public.has_role((select auth.uid()), 'admin')));

create or replace function public.respond_to_offer(_request_id uuid, _accept boolean)
returns boolean language plpgsql security definer set search_path = public as $$
declare _ok uuid;
begin
  update public.sell_requests
    set status = case when _accept then 'accepted' else 'declined' end, updated_at = now()
    where id = _request_id and user_id = auth.uid() and status = 'offer'
    returning id into _ok;
  return _ok is not null;
end $$;
revoke execute on function public.respond_to_offer(uuid, boolean) from public, anon;
grant execute on function public.respond_to_offer(uuid, boolean) to authenticated, service_role;

-- Photos
create policy "Shop photos readable by anyone (anon)" on storage.objects for select to anon
  using (bucket_id = 'listing-images' and (storage.foldername(name))[1] = 'shop');
create policy "Photos readable" on storage.objects for select to authenticated
  using (bucket_id = 'listing-images' and (
    (storage.foldername(name))[1] = 'shop'
    or ((storage.foldername(name))[1] = 'requests' and (storage.foldername(name))[2] = (select auth.uid())::text)
    or (select public.has_role((select auth.uid()), 'admin'))
  ));
create policy "Photos upload" on storage.objects for insert to authenticated
  with check (bucket_id = 'listing-images' and (
    ((storage.foldername(name))[1] = 'requests' and (storage.foldername(name))[2] = (select auth.uid())::text)
    or ((storage.foldername(name))[1] = 'shop' and (select public.has_role((select auth.uid()), 'admin')))
  ));

-- Example shop items
insert into public.listings (title, description, price, category, condition, image_path, is_example, created_at) values
  ('iPhone 13, 128 GB, Midnight', 'Cleaned and tested by Vedoy. Battery health 89%. Light marks on the frame, screen without scratches. Charging cable included.', 3990, 'Phones', 'Good', 'shop/samples/phone.jpg', true, now() - interval '2 hours'),
  ('MacBook Air 13" M1, 8 GB / 256 GB', 'New thermal paste and a deep clean. Battery at 91%, 142 cycles. Small dent on one corner, does not affect use.', 6490, 'Laptops', 'Good', 'shop/samples/laptop.jpg', true, now() - interval '1 day'),
  ('Sony WH-1000XM4 headphones', 'New ear pads fitted. Noise cancelling tested and working. Comes with case and cable.', 1490, 'Audio', 'Like new', 'shop/samples/headphones.jpg', true, now() - interval '2 days'),
  ('Fujifilm X-T30 with 15-45 mm lens', 'Sensor cleaned, shutter count about 8,400. Light wear on the grip. Battery and charger included.', 5990, 'Cameras', 'Good', 'shop/samples/camera.jpg', true, now() - interval '3 days'),
  ('Nintendo Switch OLED, white', 'Left stick replaced to fix drift. Dock, both controllers and charger included.', 2690, 'Gaming', 'Good', 'shop/samples/console.jpg', true, now() - interval '5 days'),
  ('Apple Watch Series 7, 45 mm', 'Battery health 86%. Fine scratches on the glass, only visible with the screen off. New sport band.', 1990, 'Wearables', 'Fair', 'shop/samples/watch.jpg', true, now() - interval '6 days'),
  ('iPad Air 4, 64 GB, with keyboard cover', 'Screen and ports cleaned, everything tested. Keyboard cover has light wear on the corners.', 3490, 'Tablets', 'Good', 'shop/samples/tablet.jpg', true, now() - interval '9 days'),
  ('Keychron K6 mechanical keyboard', 'Opened, cleaned and relubed. Brown switches, Bluetooth and USB-C. Cable included.', 690, 'Accessories', 'Like new', 'shop/samples/keyboard.jpg', true, now() - interval '12 days');