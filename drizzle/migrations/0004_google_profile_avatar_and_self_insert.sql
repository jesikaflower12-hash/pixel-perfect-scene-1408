ALTER TABLE public.profiles ADD COLUMN IF NOT EXISTS avatar_url text;
GRANT INSERT ON public.profiles TO authenticated;
CREATE POLICY own_profile_insert ON public.profiles FOR INSERT TO authenticated WITH CHECK (id = auth.uid());