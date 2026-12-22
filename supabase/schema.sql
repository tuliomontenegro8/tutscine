-- Tutscine: estrutura do banco (Supabase / Postgres)
-- Cole tudo no SQL Editor do Supabase e clique em "Run". Pode rodar de novo sem quebrar nada.
--
-- Ideia geral:
--  * O diário (entries) é de cada PESSOA. Se ela sair do casal, leva o diário junto.
--  * Lista, opinião do casal e rodadas do "O que ver?" são do CASAL.
--  * Quem vê o diário de alguém: o par do casal e os amigos aceitos, exceto o que for marcado "só pra mim".
-- Assim o mesmo banco já serve para muitos casais quando virar produto.

create extension if not exists pgcrypto;

-- ---------- Pessoas ----------
create table if not exists public.profiles (
  id uuid primary key references auth.users(id) on delete cascade,
  display_name text not null default '',
  color text not null default '#0abab5',
  friend_code text not null unique default upper(substr(md5(random()::text), 1, 6)),
  created_at timestamptz not null default now()
);
alter table public.profiles add column if not exists avatar text;
alter table public.profiles add column if not exists space_name text; -- nome do diário (ex.: Cine Túlio) -- figurinha escolhida

-- ---------- Casal ----------
create table if not exists public.couples (
  id uuid primary key default gen_random_uuid(),
  name text not null default 'Nós dois',
  tagline text not null default '',
  color text not null default '#0abab5',
  art text not null default 'rolos',
  since date,
  invite_code text not null unique default upper(substr(md5(random()::text), 1, 6)),
  plan text not null default 'free',            -- futuro: monetização
  created_at timestamptz not null default now()
);

create table if not exists public.couple_members (
  couple_id uuid not null references public.couples(id) on delete cascade,
  user_id uuid not null references auth.users(id) on delete cascade,
  joined_at timestamptz not null default now(),
  primary key (couple_id, user_id)
);

-- ---------- Amizades (amigos de fora do casal) ----------
create table if not exists public.friendships (
  requester uuid not null references auth.users(id) on delete cascade,
  addressee uuid not null references auth.users(id) on delete cascade,
  status text not null default 'pending' check (status in ('pending','accepted')),
  created_at timestamptz not null default now(),
  primary key (requester, addressee),
  check (requester <> addressee)
);

-- ---------- Diário pessoal ----------
create table if not exists public.entries (
  id uuid primary key default gen_random_uuid(),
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
  private boolean not null default false,       -- "só pra mim": não aparece para o par nem para amigos
  season_ratings jsonb not null default '{}',   -- séries: {"1": 8.5, "2": 9}
  progress jsonb,                               -- séries: {"season":2,"episode":5,"status":"watching"|"done"|"dropped"}
  watched_on date default current_date,           -- pode ficar vazio ("não lembro")
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (user_id, media_type, tmdb_id)
);

-- Opinião do casal (aba do casal)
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
  runtime int,
  genre_ids int[] not null default '{}',
  note text not null default '',
  suggested_by uuid default auth.uid(),
  created_at timestamptz not null default now(),
  unique (couple_id, media_type, tmdb_id)
);

create table if not exists public.watch_interest (
  watch_id uuid not null references public.watchlist(id) on delete cascade,
  couple_id uuid not null references public.couples(id) on delete cascade,
  user_id uuid not null references auth.users(id) on delete cascade default auth.uid(),
  level int not null check (level between 1 and 3),
  primary key (watch_id, user_id)
);

-- "Vamos assistir o quê?"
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
  item_key text not null,
  vote boolean not null,
  created_at timestamptz not null default now(),
  primary key (session_id, user_id, item_key)
);

-- ---------- Avisos ----------
-- Cada coisa que um faz e o outro deveria saber vira uma linha aqui (o sininho do app).
create table if not exists public.activity (
  id uuid primary key default gen_random_uuid(),
  couple_id uuid not null references public.couples(id) on delete cascade,
  actor uuid not null references auth.users(id) on delete cascade,
  kind text not null,          -- 'entry' | 'watch' | 'round' | 'match' | 'shared'
  payload jsonb not null default '{}',
  created_at timestamptz not null default now()
);
-- Celulares que aceitaram notificação (Web Push)
create table if not exists public.push_subscriptions (
  endpoint text primary key,
  user_id uuid not null references auth.users(id) on delete cascade default auth.uid(),
  subscription jsonb not null,
  created_at timestamptz not null default now()
);

create index if not exists entries_user on public.entries (user_id);
create index if not exists shared_couple on public.shared_reviews (couple_id);
create index if not exists watch_couple on public.watchlist (couple_id);
create index if not exists decide_couple on public.decide_sessions (couple_id, created_at desc);
create index if not exists activity_couple on public.activity (couple_id, created_at desc);

-- ---------- Funções ----------
create or replace function public.is_member(c uuid) returns boolean
language sql stable security definer set search_path = public as $$
  select exists (select 1 from couple_members where couple_id = c and user_id = auth.uid());
$$;

create or replace function public.shares_couple(other uuid) returns boolean
language sql stable security definer set search_path = public as $$
  select exists (
    select 1 from couple_members a join couple_members b on a.couple_id = b.couple_id
    where a.user_id = auth.uid() and b.user_id = other);
$$;

create or replace function public.is_friend(other uuid) returns boolean
language sql stable security definer set search_path = public as $$
  select exists (select 1 from friendships where status = 'accepted'
    and ((requester = auth.uid() and addressee = other) or (addressee = auth.uid() and requester = other)));
$$;

-- Posso ver o diário dessa pessoa?
create or replace function public.can_see(other uuid) returns boolean
language sql stable as $$ select other = auth.uid() or public.shares_couple(other) or public.is_friend(other); $$;

create or replace function public.create_couple(couple_name text) returns public.couples
language plpgsql security definer set search_path = public as $$
declare c couples;
begin
  if auth.uid() is null then raise exception 'not_authenticated'; end if;
  if exists (select 1 from couple_members where user_id = auth.uid()) then raise exception 'already_in_couple'; end if;
  insert into couples (name) values (coalesce(nullif(trim(couple_name), ''), 'Nós dois')) returning * into c;
  insert into couple_members (couple_id, user_id) values (c.id, auth.uid());
  return c;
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

-- Adicionar amigo pelo código de amigo (se o outro já tinha pedido, vira amizade aceita)
create or replace function public.add_friend(code text) returns public.profiles
language plpgsql security definer set search_path = public as $$
declare p profiles;
begin
  select * into p from profiles where friend_code = upper(trim(code));
  if p.id is null then raise exception 'invalid_code'; end if;
  if p.id = auth.uid() then raise exception 'self'; end if;
  if exists (select 1 from friendships where requester = p.id and addressee = auth.uid()) then
    update friendships set status = 'accepted' where requester = p.id and addressee = auth.uid();
  else
    insert into friendships (requester, addressee) values (auth.uid(), p.id) on conflict do nothing;
  end if;
  return p;
end $$;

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

-- Gera os avisos automaticamente
create or replace function public.log_activity() returns trigger
language plpgsql security definer set search_path = public as $$
declare c uuid; k text; p jsonb;
begin
  if tg_table_name = 'entries' then
    if new.private then return new; end if;
    select couple_id into c from couple_members where user_id = new.user_id limit 1;
    k := 'entry'; p := jsonb_build_object('title', new.title, 'rating', new.rating, 'tmdb_id', new.tmdb_id, 'media_type', new.media_type, 'together', new.together);
  elsif tg_table_name = 'watchlist' then
    c := new.couple_id; k := 'watch'; p := jsonb_build_object('title', new.title);
  elsif tg_table_name = 'decide_sessions' then
    c := new.couple_id;
    if tg_op = 'INSERT' then k := 'round'; p := jsonb_build_object('mode', new.answers->>'mode');
    elsif new.status = 'matched' and old.status <> 'matched' then k := 'match'; p := jsonb_build_object('title', new.chosen->>'title');
    else return new; end if;
  elsif tg_table_name = 'shared_reviews' then
    c := new.couple_id; k := 'shared'; p := jsonb_build_object('title', new.title, 'rating', new.rating);
  end if;
  if c is null or auth.uid() is null then return new; end if;
  insert into activity (couple_id, actor, kind, payload) values (c, auth.uid(), k, p);
  return new;
end $$;
drop trigger if exists act_entries on public.entries;
create trigger act_entries after insert on public.entries for each row execute function public.log_activity();
drop trigger if exists act_watch on public.watchlist;
create trigger act_watch after insert on public.watchlist for each row execute function public.log_activity();
drop trigger if exists act_round on public.decide_sessions;
create trigger act_round after insert or update on public.decide_sessions for each row execute function public.log_activity();
drop trigger if exists act_shared on public.shared_reviews;
create trigger act_shared after insert on public.shared_reviews for each row execute function public.log_activity();

-- ---------- Regras de acesso (RLS) ----------
alter table public.profiles enable row level security;
alter table public.couples enable row level security;
alter table public.couple_members enable row level security;
alter table public.friendships enable row level security;
alter table public.entries enable row level security;
alter table public.shared_reviews enable row level security;
alter table public.watchlist enable row level security;
alter table public.watch_interest enable row level security;
alter table public.decide_sessions enable row level security;
alter table public.decide_votes enable row level security;
alter table public.activity enable row level security;
alter table public.push_subscriptions enable row level security;

-- Perfis: vejo o meu, o do par, dos amigos e de quem me pediu amizade
drop policy if exists p_profiles_read on public.profiles;
create policy p_profiles_read on public.profiles for select using (
  public.can_see(id) or exists (select 1 from friendships f where (f.requester = auth.uid() and f.addressee = id) or (f.addressee = auth.uid() and f.requester = id)));
drop policy if exists p_profiles_write on public.profiles;
create policy p_profiles_write on public.profiles for update using (id = auth.uid()) with check (id = auth.uid());

drop policy if exists p_couples_read on public.couples;
create policy p_couples_read on public.couples for select using (public.is_member(id));
drop policy if exists p_couples_update on public.couples;
create policy p_couples_update on public.couples for update using (public.is_member(id)) with check (public.is_member(id));

drop policy if exists p_members_read on public.couple_members;
create policy p_members_read on public.couple_members for select using (public.is_member(couple_id));

drop policy if exists p_friends_read on public.friendships;
create policy p_friends_read on public.friendships for select using (requester = auth.uid() or addressee = auth.uid());
drop policy if exists p_friends_update on public.friendships;
create policy p_friends_update on public.friendships for update using (addressee = auth.uid()) with check (addressee = auth.uid());
drop policy if exists p_friends_delete on public.friendships;
create policy p_friends_delete on public.friendships for delete using (requester = auth.uid() or addressee = auth.uid());

-- Diário: o dono vê tudo; par e amigos veem só o que não é "só pra mim"
drop policy if exists p_entries_read on public.entries;
create policy p_entries_read on public.entries for select using (user_id = auth.uid() or (not private and public.can_see(user_id)));
drop policy if exists p_entries_write on public.entries;
create policy p_entries_write on public.entries for all using (user_id = auth.uid()) with check (user_id = auth.uid());

do $$
declare t text;
begin
  foreach t in array array['shared_reviews','watchlist','decide_sessions'] loop
    execute format('drop policy if exists p_%1$s_all on public.%1$s', t);
    execute format('create policy p_%1$s_all on public.%1$s for all using (public.is_member(couple_id)) with check (public.is_member(couple_id))', t);
  end loop;
  foreach t in array array['watch_interest','decide_votes'] loop
    execute format('drop policy if exists p_%1$s_read on public.%1$s', t);
    execute format('create policy p_%1$s_read on public.%1$s for select using (public.is_member(couple_id))', t);
    execute format('drop policy if exists p_%1$s_write on public.%1$s', t);
    execute format('create policy p_%1$s_write on public.%1$s for all using (user_id = auth.uid() and public.is_member(couple_id)) with check (user_id = auth.uid() and public.is_member(couple_id))', t);
  end loop;
end $$;

drop policy if exists p_activity_read on public.activity;
create policy p_activity_read on public.activity for select using (public.is_member(couple_id));
drop policy if exists p_push_own on public.push_subscriptions;
create policy p_push_own on public.push_subscriptions for all using (user_id = auth.uid()) with check (user_id = auth.uid());

-- ---------- Tempo real ----------
do $$
declare t text;
begin
  foreach t in array array['entries','shared_reviews','watchlist','watch_interest','decide_sessions','decide_votes','profiles','activity','friendships','couple_members'] loop
    if not exists (select 1 from pg_publication_tables where pubname = 'supabase_realtime' and tablename = t) then
      execute format('alter publication supabase_realtime add table public.%I', t);
    end if;
  end loop;
end $$;

-- ---------- Permissões para quem está logado ----------
grant usage on schema public to authenticated;
grant select, insert, update, delete on all tables in schema public to authenticated;
grant execute on all functions in schema public to authenticated;
alter default privileges in schema public grant select, insert, update, delete on tables to authenticated;
alter default privileges in schema public grant execute on functions to authenticated;

-- ---------- Dados pessoais (só a própria pessoa vê) ----------
create table if not exists public.private_profiles (
  id uuid primary key references auth.users(id) on delete cascade,
  gender text check (gender in ('mulher','homem','nao-binario','outro','prefiro-nao-dizer')),
  birth_date date,
  marketing_opt_in boolean not null default false,
  consent_at timestamptz,
  updated_at timestamptz not null default now()
);
alter table public.private_profiles add column if not exists taste jsonb;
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

alter table public.entries alter column watched_on drop not null;
alter table public.shared_reviews alter column watched_on drop not null;
