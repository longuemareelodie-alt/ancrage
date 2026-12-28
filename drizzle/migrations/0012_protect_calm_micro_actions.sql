-- Exercices calmants : réservés à l'accès complet, donc lus dans la base et jamais livrés dans l'appli.
CREATE TABLE public.calm_micro_actions (
  mood text NOT NULL,
  variant text NOT NULL,
  emoji text NOT NULL,
  title text NOT NULL,
  duration text NOT NULL,
  steps jsonb NOT NULL,
  why text NOT NULL,
  PRIMARY KEY (mood, variant)
);
REVOKE ALL ON public.calm_micro_actions FROM anon, authenticated;
GRANT SELECT ON public.calm_micro_actions TO authenticated;
GRANT ALL ON public.calm_micro_actions TO service_role;
ALTER TABLE public.calm_micro_actions ENABLE ROW LEVEL SECURITY;
CREATE POLICY "Paid accounts read calming exercises" ON public.calm_micro_actions
  FOR SELECT TO authenticated USING ((select public.has_paid_access()));
INSERT INTO public.calm_micro_actions (mood, variant, emoji, title, duration, steps, why) VALUES
('calm', 'breathing', '🌿', 'Ancrer ce calme — souffle long', '2 min', '["Pose une main sur ton cœur, une sur ton ventre.","Inspire 4 sec, expire 6 sec — 8 fois.","Note mentalement : « Ce calme m''appartient. »"]'::jsonb, 'Le souffle long imprime la sensation de calme.'),
('calm', 'sensory', '🌿', 'Ancrer ce calme — par les sens', '2 min', '["Pose tes mains sur une surface : note la texture, la température.","Repère 3 sons agréables autour de toi.","Choisis 1 image mentale à garder de ce moment."]'::jsonb, 'Tes sens gravent la mémoire du calme.'),
('ok', 'breathing', '🙂', 'Renforcer ton équilibre — respiration douce', '2 min', '["Inspire 4 sec, expire 4 sec — 6 fois, calmement.","À chaque expiration, relâche les épaules.","Cite 1 chose qui va, là, maintenant."]'::jsonb, 'Petit souffle pour consolider ton « ça va ».'),
('ok', 'sensory', '🙂', 'Renforcer ton équilibre — par les sens', '2 min', '["Étire doucement ta nuque (3 cercles de chaque côté).","Bois un grand verre d''eau lentement, sens-la descendre.","Cite 1 chose qui va, là, maintenant."]'::jsonb, 'Le corps confirme : « ça va, vraiment ».'),
('tense', 'breathing', '😣', 'Relâcher la tension — respiration carrée', '2 min', '["Décroche les épaules — laisse-les tomber 3 fois.","Respire en carré : 4 sec inspire, 4 sec pause, 4 sec expire, 4 sec pause (×6).","Sens ta mâchoire se desserrer."]'::jsonb, 'La respiration carrée sort du mode « alerte ».'),
('tense', 'sensory', '😣', 'Relâcher la tension — ancrage par les sens', '2 min', '["Pose les pieds au sol : sens leur poids.","Regarde autour : nomme 3 objets que tu vois, 2 sons que tu entends.","Passe une main fraîche sur ton visage ou ta nuque."]'::jsonb, 'Tes sens te ramènent ici, hors de la vigilance.'),
('overflow', 'breathing', '🌊', 'Calmer la vague — souffle d''urgence', '2 min', '["Inspire 4 sec par le nez, expire 8 sec par la bouche (×6).","À chaque expiration, dis tout bas : « ça passe ».","Pose une main sur ton ventre, sens-le bouger."]'::jsonb, 'L''expiration longue freine la panique en 1 minute.'),
('overflow', 'sensory', '🌊', 'Revenir dans ton corps — 5-4-3-2-1', '2 min', '["Pose les pieds bien à plat. Sens le sol.","5-4-3-2-1 : 5 choses vues, 4 entendues, 3 touchées, 2 senties, 1 goûtée.","Dis-toi : « La vague passe. Je suis là. »"]'::jsonb, 'Nanãh sensoriel pour sortir du débordement.');
