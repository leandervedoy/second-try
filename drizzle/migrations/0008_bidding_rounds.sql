ALTER TABLE public.listings ADD COLUMN bidding_ends_at timestamptz;
COMMENT ON COLUMN public.listings.bidding_ends_at IS 'When the bidding round ends. NULL means a fixed-price item.';

CREATE TABLE public.bids (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  listing_id uuid NOT NULL REFERENCES public.listings(id) ON DELETE CASCADE,
  user_id uuid NOT NULL,
  amount integer NOT NULL CHECK (amount > 0 AND amount <= 10000000),
  contact_email text,
  created_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX bids_listing_amount_idx ON public.bids (listing_id, amount DESC, created_at);
CREATE INDEX bids_user_idx ON public.bids (user_id);
GRANT SELECT, DELETE ON public.bids TO authenticated;
GRANT ALL ON public.bids TO service_role;
ALTER TABLE public.bids ENABLE ROW LEVEL SECURITY;
CREATE POLICY "Own or staff bids read" ON public.bids FOR SELECT TO authenticated
  USING (user_id = (SELECT auth.uid()) OR (SELECT public.has_role((SELECT auth.uid()), 'admin')));
CREATE POLICY "Staff remove bids" ON public.bids FOR DELETE TO authenticated
  USING ((SELECT public.has_role((SELECT auth.uid()), 'admin')));

-- Places a bid for the signed-in person. The first bid must reach the starting price, later ones the highest bid + 50 kr
-- (the same step as BID_STEP in src/lib/bidding.ts).
CREATE OR REPLACE FUNCTION public.place_bid(_listing_id uuid, _amount integer)
RETURNS text LANGUAGE plpgsql SECURITY DEFINER SET search_path = '' AS $$
DECLARE _uid uuid := auth.uid(); _l record; _top integer;
BEGIN
  IF _uid IS NULL THEN RAISE EXCEPTION 'not signed in'; END IF;
  SELECT id, price, status, is_example, bidding_ends_at INTO _l FROM public.listings WHERE id = _listing_id FOR UPDATE;
  IF NOT FOUND OR _l.status <> 'available' OR _l.is_example OR _l.bidding_ends_at IS NULL OR _l.bidding_ends_at <= now() THEN
    RETURN 'closed';
  END IF;
  SELECT max(amount) INTO _top FROM public.bids WHERE listing_id = _listing_id;
  IF _amount IS NULL OR _amount > 10000000 OR _amount < (CASE WHEN _top IS NULL THEN _l.price ELSE _top + 50 END) THEN
    RETURN 'too_low';
  END IF;
  INSERT INTO public.bids (listing_id, user_id, amount, contact_email) VALUES (_listing_id, _uid, _amount, auth.jwt() ->> 'email');
  RETURN 'placed';
END $$;
REVOKE ALL ON FUNCTION public.place_bid(uuid, integer) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.place_bid(uuid, integer) TO authenticated;

-- The highest bid and number of bids per item, and whether the caller holds the highest bid. Never who the bidders are.
CREATE OR REPLACE FUNCTION public.listing_bids(_ids uuid[])
RETURNS TABLE (listing_id uuid, highest integer, bid_count integer, is_leading boolean)
LANGUAGE sql STABLE SECURITY DEFINER SET search_path = '' AS $$
  SELECT b.listing_id, max(b.amount)::integer, count(*)::integer,
    COALESCE((SELECT b2.user_id FROM public.bids b2 WHERE b2.listing_id = b.listing_id ORDER BY b2.amount DESC, b2.created_at LIMIT 1) = auth.uid(), false)
  FROM public.bids b WHERE b.listing_id = ANY(_ids) GROUP BY b.listing_id
$$;
REVOKE ALL ON FUNCTION public.listing_bids(uuid[]) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.listing_bids(uuid[]) TO anon, authenticated;

-- An item in a bidding round can't be reserved; one whose round ended without bids can.
CREATE OR REPLACE FUNCTION public.reserve_listing(_listing_id uuid)
RETURNS boolean LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
DECLARE _uid uuid := auth.uid(); _ok uuid;
BEGIN
  IF _uid IS NULL THEN RAISE EXCEPTION 'not signed in'; END IF;
  UPDATE public.listings SET status = 'reserved'
    WHERE id = _listing_id AND status = 'available' AND is_example = false
      AND (bidding_ends_at IS NULL OR (bidding_ends_at <= now() AND NOT EXISTS (SELECT 1 FROM public.bids WHERE listing_id = _listing_id)))
    RETURNING id INTO _ok;
  IF _ok IS NULL THEN RETURN false; END IF;
  INSERT INTO public.reservations (listing_id, user_id, contact_email)
    VALUES (_listing_id, _uid, auth.jwt() ->> 'email');
  RETURN true;
END $$;