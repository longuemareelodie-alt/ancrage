CREATE TABLE public.parcours_day_entries (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid NOT NULL DEFAULT auth.uid(),
  day_number integer NOT NULL CHECK (day_number BETWEEN 1 AND 56),
  programme_version integer NOT NULL DEFAULT 1,
  status text NOT NULL DEFAULT 'not_started' CHECK (status IN ('not_started', 'in_progress', 'done', 'paused')),
  answers jsonb NOT NULL DEFAULT '{}'::jsonb,
  last_opened_at timestamptz,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE (user_id, day_number)
);
GRANT SELECT, INSERT, UPDATE, DELETE ON public.parcours_day_entries TO authenticated;
GRANT ALL ON public.parcours_day_entries TO service_role;
ALTER TABLE public.parcours_day_entries ENABLE ROW LEVEL SECURITY;
CREATE POLICY "Owner reads own parcours days" ON public.parcours_day_entries
  FOR SELECT TO authenticated USING (user_id = (select auth.uid()));
CREATE POLICY "Owner adds own parcours days" ON public.parcours_day_entries
  FOR INSERT TO authenticated WITH CHECK (user_id = (select auth.uid()));
CREATE POLICY "Owner edits own parcours days" ON public.parcours_day_entries
  FOR UPDATE TO authenticated USING (user_id = (select auth.uid())) WITH CHECK (user_id = (select auth.uid()));
CREATE POLICY "Owner deletes own parcours days" ON public.parcours_day_entries
  FOR DELETE TO authenticated USING (user_id = (select auth.uid()));
CREATE TRIGGER parcours_day_entries_updated_at BEFORE UPDATE ON public.parcours_day_entries
  FOR EACH ROW EXECUTE FUNCTION public.update_updated_at_column();

CREATE TABLE public.parcours_week_reviews (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid NOT NULL DEFAULT auth.uid(),
  week_number integer NOT NULL CHECK (week_number BETWEEN 1 AND 8),
  programme_version integer NOT NULL DEFAULT 1,
  answers jsonb NOT NULL DEFAULT '{}'::jsonb,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE (user_id, week_number)
);
GRANT SELECT, INSERT, UPDATE, DELETE ON public.parcours_week_reviews TO authenticated;
GRANT ALL ON public.parcours_week_reviews TO service_role;
ALTER TABLE public.parcours_week_reviews ENABLE ROW LEVEL SECURITY;
CREATE POLICY "Owner reads own parcours reviews" ON public.parcours_week_reviews
  FOR SELECT TO authenticated USING (user_id = (select auth.uid()));
CREATE POLICY "Owner adds own parcours reviews" ON public.parcours_week_reviews
  FOR INSERT TO authenticated WITH CHECK (user_id = (select auth.uid()));
CREATE POLICY "Owner edits own parcours reviews" ON public.parcours_week_reviews
  FOR UPDATE TO authenticated USING (user_id = (select auth.uid())) WITH CHECK (user_id = (select auth.uid()));
CREATE POLICY "Owner deletes own parcours reviews" ON public.parcours_week_reviews
  FOR DELETE TO authenticated USING (user_id = (select auth.uid()));
CREATE TRIGGER parcours_week_reviews_updated_at BEFORE UPDATE ON public.parcours_week_reviews
  FOR EACH ROW EXECUTE FUNCTION public.update_updated_at_column();