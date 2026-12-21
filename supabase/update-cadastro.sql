-- Tutscine: atualização (cadastro com gênero/nascimento e app que funciona sozinho). Rode uma vez no SQL Editor.

-- ---------- Dados pessoais (só a própria pessoa vê) ----------
create table if not exists public.private_profiles (
  id uuid primary key references auth.users(id) on delete cascade,
  gender text check (gender in ('mulher','homem','nao-binario','outro','prefiro-nao-dizer')),
  birth_date date,
  marketing_opt_in boolean not null default false,
  consent_at timestamptz,
  updated_at timestamptz not null default now()
);
alter table public.private_profiles enable row level security;
drop policy if exists p_private_own on public.private_profiles;
create policy p_private_own on public.private_profiles for all using (id = auth.uid()) with check (id = auth.uid());
grant select, insert, update, delete on public.private_profiles to authenticated;

create or replace function public.handle_new_user() returns trigger
language plpgsql security definer set search_path = public as $$
declare m jsonb := coalesce(new.raw_user_meta_data, '{}');
begin
  insert into profiles (id, display_name)
  values (new.id, coalesce(m->>'display_name', split_part(new.email, '@', 1)))
  on conflict (id) do nothing;
  insert into private_profiles (id, gender, birth_date, marketing_opt_in, consent_at)
  values (new.id, nullif(m->>'gender', ''), nullif(m->>'birth_date', '')::date,
          coalesce((m->>'marketing_opt_in')::boolean, false),
          case when (m->>'marketing_opt_in')::boolean then now() end)
  on conflict (id) do nothing;
  return new;
end $$;

-- Cada pessoa começa com o próprio espaço (um "casal" de uma pessoa só): diário, lista e "O que ver?" funcionam sozinhos.
-- Entrar no casal de alguém: se o meu espaço só tem eu, minha lista vai junto e o espaço antigo é apagado.
create or replace function public.join_couple(code text) returns public.couples
language plpgsql security definer set search_path = public as $$
declare c couples; n int; old uuid;
begin
  if auth.uid() is null then raise exception 'not_authenticated'; end if;
  select * into c from couples where invite_code = upper(trim(code));
  if c.id is null then raise exception 'invalid_code'; end if;
  if exists (select 1 from couple_members where couple_id = c.id and user_id = auth.uid()) then return c; end if;
  select count(*) into n from couple_members where couple_id = c.id;
  if n >= 2 then raise exception 'couple_full'; end if;
  select couple_id into old from couple_members where user_id = auth.uid() limit 1;
  if old is not null then
    if (select count(*) from couple_members where couple_id = old) > 1 then raise exception 'already_in_couple'; end if;
    insert into watchlist (couple_id, tmdb_id, media_type, title, poster_path, year, runtime, genre_ids, note, suggested_by, created_at)
      select c.id, tmdb_id, media_type, title, poster_path, year, runtime, genre_ids, note, suggested_by, created_at
      from watchlist where couple_id = old
      on conflict (couple_id, media_type, tmdb_id) do nothing;
    insert into watch_interest (watch_id, couple_id, user_id, level)
      select nw.id, c.id, wi.user_id, wi.level
      from watch_interest wi
      join watchlist ow on ow.id = wi.watch_id
      join watchlist nw on nw.couple_id = c.id and nw.media_type = ow.media_type and nw.tmdb_id = ow.tmdb_id
      where wi.couple_id = old
      on conflict (watch_id, user_id) do nothing;
    delete from couples where id = old;
  end if;
  insert into couple_members (couple_id, user_id) values (c.id, auth.uid()) on conflict do nothing;
  return c;
end $$;

-- Sair do casal: o diário continua com cada um, e quem sai ganha um espaço novo só seu.
create or replace function public.leave_couple() returns void
language plpgsql security definer set search_path = public as $$
declare c uuid; nc uuid;
begin
  select couple_id into c from couple_members where user_id = auth.uid() limit 1;
  if c is null then return; end if;
  if (select count(*) from couple_members where couple_id = c) < 2 then return; end if;
  delete from couple_members where couple_id = c and user_id = auth.uid();
  update entries set together = false where user_id = auth.uid();
  update couples set invite_code = upper(substr(md5(random()::text), 1, 6)) where id = c;
  insert into couples (name) select coalesce(nullif(display_name, ''), 'Eu') from profiles where id = auth.uid() returning id into nc;
  if nc is null then insert into couples (name) values ('Eu') returning id into nc; end if;
  insert into couple_members (couple_id, user_id) values (nc, auth.uid());
end $$;


grant usage on schema public to authenticated;
grant select, insert, update, delete on all tables in schema public to authenticated;
grant execute on all functions in schema public to authenticated;
alter default privileges in schema public grant select, insert, update, delete on tables to authenticated;
alter default privileges in schema public grant execute on functions to authenticated;
