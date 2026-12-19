drop policy "Anyone reads listings" on public.listings;
drop policy "Anyone reads listings (anon)" on public.listings;
create policy "Unsold listings readable (anon)" on public.listings for select to anon
  using (status <> 'sold');
create policy "Unsold or own listings readable" on public.listings for select to authenticated
  using (
    status <> 'sold'
    or (select public.has_role((select auth.uid()), 'admin'))
    or id in (select listing_id from public.reservations where user_id = (select auth.uid()))
    or id in (select listing_id from public.sell_requests where user_id = (select auth.uid()) and listing_id is not null)
  );

drop policy "Shop photos readable by anyone (anon)" on storage.objects;
drop policy "Photos readable" on storage.objects;
create policy "Own or staff photos readable" on storage.objects for select to authenticated
  using (bucket_id = 'listing-images' and (
    ((storage.foldername(name))[1] = 'requests' and (storage.foldername(name))[2] = (select auth.uid())::text)
    or (select public.has_role((select auth.uid()), 'admin'))
  ));