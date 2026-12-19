CREATE TABLE public.saved_searches (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid NOT NULL,
  name text NOT NULL CHECK (char_length(name) BETWEEN 1 AND 60),
  q text,
  category text,
  conditions text[] NOT NULL DEFAULT '{}' CHECK (cardinality(conditions) <= 3),
  min_price integer CHECK (min_price >= 0),
  max_price integer CHECK (max_price >= 0),
  available_only boolean NOT NULL DEFAULT false,
  sort text NOT NULL DEFAULT 'newest',
  created_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX saved_searches_user_idx ON public.saved_searches (user_id, created_at DESC);
GRANT SELECT, INSERT, DELETE ON public.saved_searches TO authenticated;
GRANT ALL ON public.saved_searches TO service_role;
ALTER TABLE public.saved_searches ENABLE ROW LEVEL SECURITY;
CREATE POLICY "Own saved searches read" ON public.saved_searches FOR SELECT TO authenticated USING (user_id = (SELECT auth.uid()));
CREATE POLICY "Own saved searches add" ON public.saved_searches FOR INSERT TO authenticated WITH CHECK (user_id = (SELECT auth.uid()));
CREATE POLICY "Own saved searches remove" ON public.saved_searches FOR DELETE TO authenticated USING (user_id = (SELECT auth.uid()));