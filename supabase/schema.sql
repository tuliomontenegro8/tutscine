-- Tutscine: estrutura do banco (Supabase / Postgres)
-- Cole tudo no SQL Editor do Supabase e clique em "Run". Pode rodar de novo sem quebrar nada.
--
-- Ideia geral: tudo pertence a um "casal" (couples). Cada pessoa só enxerga
-- os dados do(s) casal(is) de que faz parte (regras de RLS no fim do arquivo).
-- Assim, o mesmo banco já serve para muitos casais quando virar produto.

create extension if not exists pgcrypto;

-- Perfil de cada pessoa (1 por login)
create table if not exists public.profiles (
  id uuid primary key references auth.users(id) on delete cascade,
  display_name text not null default '',
  color text not null default '#0abab5',
  created_at timestamptz not null default now()
);

-- Casal
create table if not exists public.couples (
  id uuid primary key default gen_random_uuid(),
  name text not null default 'Nós dois',
  invite_code text not null unique default upper(substr(md5(random()::text), 1, 6)),
  plan text not null default 'free',            -- futuro: monetização
  created_at timestamptz not null default now()
);

-- Personalização da aba do casal
alter table public.couples add column if not exists tagline text not null default '';
alter table public.couples add column if not exists color text not null default '#0abab5';
alter table public.couples add column if not exists since date;
alter table public.couples add column if not exists art text not null default 'rolos';

create table if not exists public.couple_members (
  couple_id uuid not null references public.couples(id) on delete cascade,
  user_id uuid not null references auth.users(id) on delete cascade,
  joined_at timestamptz not null default now(),
  primary key (couple_id, user_id)
);

-- Diário pessoal: o que cada um viu e achou (aba "Túlio" / aba "Isadora")
create table if not exists public.entries (
  id uuid primary key default gen_random_uuid(),
  couple_id uuid not null references public.couples(id) on delete cascade,
  user_id uuid not null references auth.users(id) on delete cascade default auth.uid(),
  tmdb_id bigint not null,
  media_type text not null check (media_type in ('movie','tv')),
  title text not null,
  poster_path text,
  year int,
  rating numeric(3,1) check (rating between 0 and 10),
  comment text not null default '',
  tags text[] not null default '{}',
  together boolean not null default false,
  watched_on date not null default current_date,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (user_id, couple_id, media_type, tmdb_id)
);

-- Opinião do casal (aba "Sessão Compartida")
create table if not exists public.shared_reviews (
  id uuid primary key default gen_random_uuid(),
  couple_id uuid not null references public.couples(id) on delete cascade,
  tmdb_id bigint not null,
  media_type text not null check (media_type in ('movie','tv')),
  title text not null,
  poster_path text,
  year int,
  rating numeric(3,1) check (rating between 0 and 10),
  comment text not null default '',
  tags text[] not null default '{}',
  watched_on date not null default current_date,
  updated_by uuid default auth.uid(),
  updated_at timestamptz not null default now(),
  unique (couple_id, media_type, tmdb_id)
);

-- Lista "Queremos ver"
create table if not exists public.watchlist (
  id uuid primary key default gen_random_uuid(),
  couple_id uuid not null references public.couples(id) on delete cascade,
  tmdb_id bigint not null,
  media_type text not null check (media_type in ('movie','tv')),
  title text not null,
  poster_path text,
  year int,
  runtime int,                 -- minutos (filme) ou duração do episódio (série)
  genre_ids int[] not null default '{}',
  note text not null default '',
  suggested_by uuid default auth.uid(),
  created_at timestamptz not null default now(),
  unique (couple_id, media_type, tmdb_id)
);

-- Quanto cada um está a fim de ver (1 = tanto faz, 2 = quero, 3 = quero muito)
create table if not exists public.watch_interest (
  watch_id uuid not null references public.watchlist(id) on delete cascade,
  couple_id uuid not null references public.couples(id) on delete cascade,
  user_id uuid not null references auth.users(id) on delete cascade default auth.uid(),
  level int not null check (level between 1 and 3),
  primary key (watch_id, user_id)
);

-- "Vamos assistir o quê?": uma rodada de decisão com até 8 opções
create table if not exists public.decide_sessions (
  id uuid primary key default gen_random_uuid(),
  couple_id uuid not null references public.couples(id) on delete cascade,
  created_by uuid default auth.uid(),
  answers jsonb not null default '{}',
  candidates jsonb not null default '[]',
  status text not null default 'open' check (status in ('open','matched','closed')),
  chosen jsonb,
  created_at timestamptz not null default now()
);

create table if not exists public.decide_votes (
  session_id uuid not null references public.decide_sessions(id) on delete cascade,
  couple_id uuid not null references public.couples(id) on delete cascade,
  user_id uuid not null references auth.users(id) on delete cascade default auth.uid(),
  item_key text not null,      -- ex.: "movie:550"
  vote boolean not null,
  created_at timestamptz not null default now(),
  primary key (session_id, user_id, item_key)
);

create index if not exists entries_couple on public.entries (couple_id);
create index if not exists shared_couple on public.shared_reviews (couple_id);
create index if not exists watch_couple on public.watchlist (couple_id);
create index if not exists decide_couple on public.decide_sessions (couple_id, created_at desc);

-- ---------- Funções ----------

-- A pessoa logada faz parte deste casal?
create or replace function public.is_member(c uuid) returns boolean
language sql stable security definer set search_path = public as $$
  select exists (select 1 from couple_members where couple_id = c and user_id = auth.uid());
$$;

-- Duas pessoas que compartilham um casal podem ver o perfil uma da outra
create or replace function public.shares_couple(other uuid) returns boolean
language sql stable security definer set search_path = public as $$
  select exists (
    select 1 from couple_members a join couple_members b on a.couple_id = b.couple_id
    where a.user_id = auth.uid() and b.user_id = other);
$$;

-- Cria um casal e já coloca quem criou dentro dele
create or replace function public.create_couple(couple_name text) returns public.couples
language plpgsql security definer set search_path = public as $$
declare c couples;
begin
  if auth.uid() is null then raise exception 'not_authenticated'; end if;
  insert into couples (name) values (coalesce(nullif(trim(couple_name), ''), 'Nós dois')) returning * into c;
  insert into couple_members (couple_id, user_id) values (c.id, auth.uid());
  return c;
end $$;

-- Entra num casal pelo código de convite (máximo 2 pessoas)
create or replace function public.join_couple(code text) returns public.couples
language plpgsql security definer set search_path = public as $$
declare c couples; n int;
begin
  if auth.uid() is null then raise exception 'not_authenticated'; end if;
  select * into c from couples where invite_code = upper(trim(code));
  if c.id is null then raise exception 'invalid_code'; end if;
  select count(*) into n from couple_members where couple_id = c.id;
  if n >= 2 and not exists (select 1 from couple_members where couple_id = c.id and user_id = auth.uid()) then
    raise exception 'couple_full';
  end if;
  insert into couple_members (couple_id, user_id) values (c.id, auth.uid()) on conflict do nothing;
  return c;
end $$;

-- Cria o perfil automaticamente quando alguém se cadastra
create or replace function public.handle_new_user() returns trigger
language plpgsql security definer set search_path = public as $$
begin
  insert into profiles (id, display_name)
  values (new.id, coalesce(new.raw_user_meta_data->>'display_name', split_part(new.email, '@', 1)))
  on conflict (id) do nothing;
  return new;
end $$;

drop trigger if exists on_auth_user_created on auth.users;
create trigger on_auth_user_created after insert on auth.users
  for each row execute function public.handle_new_user();

-- ---------- Regras de acesso (RLS) ----------

alter table public.profiles enable row level security;
alter table public.couples enable row level security;
alter table public.couple_members enable row level security;
alter table public.entries enable row level security;
alter table public.shared_reviews enable row level security;
alter table public.watchlist enable row level security;
alter table public.watch_interest enable row level security;
alter table public.decide_sessions enable row level security;
alter table public.decide_votes enable row level security;

drop policy if exists p_profiles_read on public.profiles;
create policy p_profiles_read on public.profiles for select using (id = auth.uid() or public.shares_couple(id));
drop policy if exists p_profiles_write on public.profiles;
create policy p_profiles_write on public.profiles for update using (id = auth.uid()) with check (id = auth.uid());

drop policy if exists p_couples_read on public.couples;
create policy p_couples_read on public.couples for select using (public.is_member(id));
drop policy if exists p_couples_update on public.couples;
create policy p_couples_update on public.couples for update using (public.is_member(id)) with check (public.is_member(id));

drop policy if exists p_members_read on public.couple_members;
create policy p_members_read on public.couple_members for select using (public.is_member(couple_id));

-- Diário pessoal: o casal todo lê, só o dono escreve
drop policy if exists p_entries_read on public.entries;
create policy p_entries_read on public.entries for select using (public.is_member(couple_id));
drop policy if exists p_entries_write on public.entries;
create policy p_entries_write on public.entries for all
  using (user_id = auth.uid() and public.is_member(couple_id))
  with check (user_id = auth.uid() and public.is_member(couple_id));

-- Tabelas do casal: os dois leem e escrevem
do $$
declare t text;
begin
  foreach t in array array['shared_reviews','watchlist','decide_sessions'] loop
    execute format('drop policy if exists p_%1$s_all on public.%1$s', t);
    execute format('create policy p_%1$s_all on public.%1$s for all using (public.is_member(couple_id)) with check (public.is_member(couple_id))', t);
  end loop;
end $$;

-- Interesse e votos: os dois leem, cada um escreve o seu
do $$
declare t text;
begin
  foreach t in array array['watch_interest','decide_votes'] loop
    execute format('drop policy if exists p_%1$s_read on public.%1$s', t);
    execute format('create policy p_%1$s_read on public.%1$s for select using (public.is_member(couple_id))', t);
    execute format('drop policy if exists p_%1$s_write on public.%1$s', t);
    execute format('create policy p_%1$s_write on public.%1$s for all using (user_id = auth.uid() and public.is_member(couple_id)) with check (user_id = auth.uid() and public.is_member(couple_id))', t);
  end loop;
end $$;

-- ---------- Tempo real ----------
do $$
declare t text;
begin
  foreach t in array array['entries','shared_reviews','watchlist','watch_interest','decide_sessions','decide_votes','profiles'] loop
    if not exists (select 1 from pg_publication_tables where pubname = 'supabase_realtime' and tablename = t) then
      execute format('alter publication supabase_realtime add table public.%I', t);
    end if;
  end loop;
end $$;
