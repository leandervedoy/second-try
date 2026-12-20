-- New shops start empty. Only remove rows explicitly marked as samples on older installations.
DELETE FROM public.listings WHERE is_example IS TRUE;
