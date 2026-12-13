ALTER TABLE public.daily_planner
  ADD COLUMN IF NOT EXISTS review_energy_drain text,
  ADD COLUMN IF NOT EXISTS review_tomorrow text,
  ADD COLUMN IF NOT EXISTS review_saved_at timestamp with time zone,
  ADD COLUMN IF NOT EXISTS review_unfinished_count integer;

COMMENT ON COLUMN public.daily_planner.review_energy_drain IS 'Bilan facultatif : ce qui a demandé le plus d’énergie, saisi par l’utilisatrice.';
COMMENT ON COLUMN public.daily_planner.review_tomorrow IS 'Bilan facultatif : ce que l’utilisatrice souhaite reporter ou changer demain.';
COMMENT ON COLUMN public.daily_planner.review_saved_at IS 'Dernier enregistrement du bilan ; distingue un bilan réel d’une journée simplement planifiée.';
COMMENT ON COLUMN public.daily_planner.review_unfinished_count IS 'Nombre de tâches non terminées constaté lors du bilan, pour évaluer la charge sans reconstituer ni inventer.';