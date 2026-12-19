alter table public.reservations add column contact_email text;
alter table public.sell_requests add column contact_email text;

create or replace function public.reserve_listing(_listing_id uuid)
returns boolean language plpgsql security definer set search_path = public as $$
declare _uid uuid := auth.uid(); _ok uuid;
begin
  if _uid is null then raise exception 'not signed in'; end if;
  update public.listings set status = 'reserved'
    where id = _listing_id and status = 'available' and is_example = false
    returning id into _ok;
  if _ok is null then return false; end if;
  insert into public.reservations (listing_id, user_id, contact_email)
    values (_listing_id, _uid, auth.jwt() ->> 'email');
  return true;
end $$;