-- Tutscine: libera as tabelas para quem está logado no app.
-- (Projetos novos do Supabase não liberam isso sozinhos. As regras de acesso, RLS, continuam valendo.)
grant usage on schema public to authenticated;
grant select, insert, update, delete on all tables in schema public to authenticated;
grant execute on all functions in schema public to authenticated;
alter default privileges in schema public grant select, insert, update, delete on tables to authenticated;
alter default privileges in schema public grant execute on functions to authenticated;
