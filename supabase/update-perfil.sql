-- Tutscine: figurinha e nome do cantinho de cada pessoa (rode uma vez no SQL Editor do Supabase)
alter table public.profiles add column if not exists avatar text;
alter table public.profiles add column if not exists space_name text; -- nome do diário (ex.: Cine Túlio)
-- gosto da pessoa (cadastro de gosto); só ela vê. Precisa do update-cadastro.sql antes.
alter table public.private_profiles add column if not exists taste jsonb;
