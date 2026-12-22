-- Tutscine: atualização única (22/12). Junta tudo o que faltava rodar. Pode rodar mais de uma vez.
-- Inclui: data opcional, aviso de streaming, "Você me ama?", brincadeiras entre amigos e a lista pessoal.

-- =================== update-data-opcional.sql ===================
-- Tutscine: a data em que assistiu passa a ser opcional ("não lembro"). Rode uma vez no SQL Editor.
alter table public.entries alter column watched_on drop not null;
alter table public.shared_reviews alter column watched_on drop not null;

-- =================== update-streaming.sql ===================
-- Tutscine: "Me avise quando chegar no streaming". Rode uma vez no SQL Editor do Supabase.
-- Uma vez por dia (9h de Brasília) o próprio banco pergunta ao TMDB se o título já está
-- em algum streaming no Brasil. Quando chega, cria um aviso no sininho e no celular.
-- A chave do TMDB abaixo é a mesma pública que já está no app (js/config.js).
create extension if not exists pg_net with schema extensions;
create extension if not exists pg_cron;

create table if not exists public.stream_alerts (
  user_id uuid not null references auth.users(id) on delete cascade default auth.uid(),
  tmdb_id bigint not null,
  media_type text not null check (media_type in ('movie','tv')),
  title text not null,
  poster_path text,
  created_at timestamptz not null default now(),
  checked_at timestamptz,
  req_id bigint,
  notified_at timestamptz,
  providers text[],
  primary key (user_id, media_type, tmdb_id)
);
alter table public.stream_alerts enable row level security;
drop policy if exists p_stream_own on public.stream_alerts;
create policy p_stream_own on public.stream_alerts for all using (user_id = auth.uid()) with check (user_id = auth.uid());
grant select, insert, update, delete on public.stream_alerts to authenticated;

-- 1) Pede ao TMDB (em lote) os streamings de cada título que ainda não chegou
create or replace function public.stream_alerts_ask() returns int
language plpgsql security definer set search_path = public, extensions as $$
declare a record; n int := 0;
begin
  for a in select * from stream_alerts where notified_at is null and (checked_at is null or checked_at < now() - interval '20 hours') order by checked_at nulls first limit 300 loop
    update stream_alerts set req_id = net.http_get(
        url := format('https://api.themoviedb.org/3/%s/%s/watch/providers', a.media_type, a.tmdb_id),
        params := jsonb_build_object('api_key', '63796a0a301c5020083a11a15c85d899')),
      checked_at = now()
    where user_id = a.user_id and media_type = a.media_type and tmdb_id = a.tmdb_id;
    n := n + 1;
  end loop;
  return n;
end $$;

-- 2) Lê as respostas; se já tem streaming no Brasil, avisa a pessoa
create or replace function public.stream_alerts_collect() returns int
language plpgsql security definer set search_path = public, extensions as $$
declare a record; body jsonb; prov text[]; c uuid; n int := 0;
begin
  for a in select s.*, r.status_code, r.content from stream_alerts s join net._http_response r on r.id = s.req_id where s.notified_at is null loop
    update stream_alerts set req_id = null where user_id = a.user_id and media_type = a.media_type and tmdb_id = a.tmdb_id;
    continue when a.status_code <> 200;
    body := a.content::jsonb;
    select array_agg(distinct p->>'provider_name') into prov from jsonb_array_elements(coalesce(body->'results'->'BR'->'flatrate', '[]')) p;
    continue when prov is null;
    update stream_alerts set notified_at = now(), providers = prov where user_id = a.user_id and media_type = a.media_type and tmdb_id = a.tmdb_id;
    select couple_id into c from couple_members where user_id = a.user_id limit 1;
    if c is not null then
      insert into activity (couple_id, actor, kind, payload)
      values (c, a.user_id, 'stream', jsonb_build_object('title', a.title, 'tmdb_id', a.tmdb_id, 'media_type', a.media_type, 'providers', to_jsonb(prov), 'for', a.user_id));
    end if;
    n := n + 1;
  end loop;
  return n;
end $$;
revoke all on function public.stream_alerts_ask() from public, anon, authenticated;
revoke all on function public.stream_alerts_collect() from public, anon, authenticated;

-- Agenda diária: pede às 12:00 UTC (9h de Brasília) e lê as respostas 10 minutos depois
select cron.unschedule(jobid) from cron.job where jobname in ('tutscine-streaming-pedir', 'tutscine-streaming-ler');
select cron.schedule('tutscine-streaming-pedir', '0 12 * * *', 'select public.stream_alerts_ask()');
select cron.schedule('tutscine-streaming-ler', '10 12 * * *', 'select public.stream_alerts_collect()');

-- =================== update-voz.sql ===================
-- Tutscine: "Você me ama?" na aba do casal. Pode rodar mais de uma vez.
-- Um toque manda a pergunta para o par, que responde com uma frase pronta. Vira aviso (e push) para o outro.
create or replace function public.send_love(p jsonb) returns void
language plpgsql security definer set search_path = public as $$
declare c uuid; q text := p->>'q'; t text := left(coalesce(p->>'text', ''), 80);
begin
  if auth.uid() is null then raise exception 'not_signed_in'; end if;
  if q not in ('ask', 'answer') then raise exception 'invalid'; end if;
  select couple_id into c from couple_members where user_id = auth.uid() limit 1;
  if c is null then raise exception 'no_couple'; end if;
  -- sem spam: no máximo 12 por hora
  if (select count(*) from activity where actor = auth.uid() and kind = 'love' and created_at > now() - interval '1 hour') >= 12 then
    raise exception 'too_many';
  end if;
  insert into activity (couple_id, actor, kind, payload)
    values (c, auth.uid(), 'love', case when q = 'ask' then jsonb_build_object('q', 'ask') else jsonb_build_object('q', 'answer', 'text', t) end);
end $$;
revoke all on function public.send_love(jsonb) from public, anon;
grant execute on function public.send_love(jsonb) to authenticated;

-- =================== update-amigos.sql ===================
-- Tutscine: brincadeiras entre amigos. Pode rodar mais de uma vez.
--   * "Confia em mim": indicar um filme a um amigo, com recadinho (Bora ver / Conoco / Tá doido?)
--   * O veredito: quem indicou fica sabendo a nota que o amigo deu
--   * Duelo de gosto: os dois dão nota para os mesmos 8 filmes, às cegas
--   * Reagir com figurinhas às notas dos amigos
-- Os avisos vão para a tabela activity com payload.for = quem deve receber (só essa pessoa vê).

-- Aviso pessoal: grava no espaço de quem recebe, endereçado só a ela
create or replace function public.notify_user(target uuid, k text, p jsonb) returns void
language plpgsql security definer set search_path = public as $$
declare c uuid;
begin
  select couple_id into c from couple_members where user_id = target limit 1;
  if c is null or target = auth.uid() then return; end if;
  insert into activity (couple_id, actor, kind, payload) values (c, auth.uid(), k, coalesce(p, '{}'::jsonb) || jsonb_build_object('for', target));
end $$;
revoke all on function public.notify_user(uuid, text, jsonb) from public, anon, authenticated;

-- Aviso com "for" só aparece para essa pessoa (nem o par vê)
drop policy if exists p_activity_read on public.activity;
create policy p_activity_read on public.activity for select
  using (public.is_member(couple_id) and (payload->>'for' is null or payload->>'for' = auth.uid()::text));

-- ---------- Indicações ----------
create table if not exists public.indications (
  id uuid primary key default gen_random_uuid(),
  from_user uuid not null references auth.users(id) on delete cascade default auth.uid(),
  to_user uuid not null references auth.users(id) on delete cascade,
  tmdb_id bigint not null,
  media_type text not null check (media_type in ('movie','tv')),
  title text not null,
  poster_path text,
  year int,
  note text check (char_length(note) <= 140),
  status text not null default 'nova' check (status in ('nova','bora','conoco','doido')),
  verdict numeric(3,1),
  created_at timestamptz not null default now(),
  answered_at timestamptz,
  verdict_at timestamptz,
  check (from_user <> to_user)
);
create index if not exists ind_to on public.indications (to_user, created_at desc);
create index if not exists ind_from on public.indications (from_user, created_at desc);
alter table public.indications enable row level security;
drop policy if exists p_ind_read on public.indications;
create policy p_ind_read on public.indications for select using (from_user = auth.uid() or to_user = auth.uid());
drop policy if exists p_ind_insert on public.indications;
create policy p_ind_insert on public.indications for insert
  with check (from_user = auth.uid() and to_user <> auth.uid() and public.can_see(to_user));
drop policy if exists p_ind_delete on public.indications;
create policy p_ind_delete on public.indications for delete using (from_user = auth.uid() or to_user = auth.uid());
grant select, insert, delete on public.indications to authenticated;

-- Ao indicar: avisa o amigo (no máximo 20 indicações por hora, sem spam)
create or replace function public.on_indication() returns trigger
language plpgsql security definer set search_path = public as $$
begin
  if (select count(*) from indications where from_user = new.from_user and created_at > now() - interval '1 hour') > 20 then
    raise exception 'too_many';
  end if;
  perform public.notify_user(new.to_user, 'indica', jsonb_build_object('title', new.title, 'note', new.note, 'id', new.id));
  return new;
end $$;
drop trigger if exists ind_new on public.indications;
create trigger ind_new after insert on public.indications for each row execute function public.on_indication();

-- Responder: bora (vai pra lista), conoco (já vi), doido (tá doido?)
create or replace function public.answer_indication(p_id uuid, p_status text) returns public.indications
language plpgsql security definer set search_path = public as $$
declare r indications; e record;
begin
  if p_status not in ('bora','conoco','doido') then raise exception 'invalid'; end if;
  update indications set status = p_status, answered_at = now() where id = p_id and to_user = auth.uid() returning * into r;
  if r.id is null then raise exception 'not_found'; end if;
  -- "Conoco" de quem já tinha dado nota: o veredito sai na hora
  if p_status = 'conoco' and r.verdict is null then
    select rating into e from entries where user_id = auth.uid() and tmdb_id = r.tmdb_id and media_type = r.media_type and rating is not null and not private limit 1;
    if found then update indications set verdict = e.rating, verdict_at = now() where id = r.id returning * into r; end if;
  end if;
  perform public.notify_user(r.from_user, 'indica_resp', jsonb_build_object('title', r.title, 'status', p_status, 'verdict', r.verdict));
  return r;
end $$;
revoke all on function public.answer_indication(uuid, text) from public, anon;
grant execute on function public.answer_indication(uuid, text) to authenticated;

-- O veredito: quando quem recebeu a indicação dá a nota, quem indicou fica sabendo
create or replace function public.on_entry_verdict() returns trigger
language plpgsql security definer set search_path = public as $$
declare r indications;
begin
  if new.rating is null or new.private then return new; end if;
  for r in update indications set verdict = new.rating, verdict_at = now(), status = case when status = 'nova' then 'bora' else status end
      where to_user = new.user_id and tmdb_id = new.tmdb_id and media_type = new.media_type and verdict is null and status <> 'doido'
      returning * loop
    perform public.notify_user(r.from_user, 'veredito', jsonb_build_object('title', r.title, 'rating', new.rating));
  end loop;
  return new;
end $$;
drop trigger if exists act_verdict on public.entries;
create trigger act_verdict after insert or update of rating, private on public.entries for each row execute function public.on_entry_verdict();

-- ---------- Reações com figurinhas ----------
create table if not exists public.reactions (
  entry_id uuid not null references public.entries(id) on delete cascade,
  user_id uuid not null references auth.users(id) on delete cascade default auth.uid(),
  sticker text not null check (char_length(sticker) <= 40),
  created_at timestamptz not null default now(),
  primary key (entry_id, user_id)
);
alter table public.reactions enable row level security;
drop policy if exists p_react_read on public.reactions;
create policy p_react_read on public.reactions for select using (exists (select 1 from entries e where e.id = entry_id));
drop policy if exists p_react_write on public.reactions;
create policy p_react_write on public.reactions for all
  using (user_id = auth.uid())
  with check (user_id = auth.uid() and exists (select 1 from entries e where e.id = entry_id));
grant select, insert, update, delete on public.reactions to authenticated;

create or replace function public.on_reaction() returns trigger
language plpgsql security definer set search_path = public as $$
declare e record;
begin
  select user_id, title into e from entries where id = new.entry_id;
  if e.user_id is not null then perform public.notify_user(e.user_id, 'reacao', jsonb_build_object('title', e.title, 'sticker', new.sticker)); end if;
  return new;
end $$;
drop trigger if exists react_new on public.reactions;
create trigger react_new after insert or update of sticker on public.reactions for each row execute function public.on_reaction();

-- ---------- Duelo de gosto ----------
create table if not exists public.duels (
  id uuid primary key default gen_random_uuid(),
  a uuid not null references auth.users(id) on delete cascade default auth.uid(),
  b uuid not null references auth.users(id) on delete cascade,
  items jsonb not null,             -- 8 títulos: [{tmdb_id, media_type, title, poster_path, year}]
  ra jsonb not null default '{}',   -- notas de a: {"movie:123": 8 | null (não vi)}
  rb jsonb not null default '{}',
  a_done boolean not null default false,
  b_done boolean not null default false,
  created_at timestamptz not null default now(),
  check (a <> b),
  check (jsonb_array_length(items) between 3 and 12)
);
alter table public.duels enable row level security;
drop policy if exists p_duel_read on public.duels;
create policy p_duel_read on public.duels for select using (a = auth.uid() or b = auth.uid());
drop policy if exists p_duel_insert on public.duels;
create policy p_duel_insert on public.duels for insert
  with check (a = auth.uid() and b <> auth.uid() and public.can_see(b) and ra = '{}' and rb = '{}' and not a_done and not b_done);
drop policy if exists p_duel_delete on public.duels;
-- Ninguém lê a tabela direto (as notas do outro ficariam visíveis): a leitura é pela view my_duels
revoke all on public.duels from anon, authenticated;
grant insert on public.duels to authenticated;

create or replace function public.on_duel() returns trigger
language plpgsql security definer set search_path = public as $$
begin
  perform public.notify_user(new.b, 'duelo', jsonb_build_object('id', new.id));
  return new;
end $$;
drop trigger if exists duel_new on public.duels;
create trigger duel_new after insert on public.duels for each row execute function public.on_duel();

-- Cada um manda as próprias notas; ninguém vê as do outro antes de terminar
create or replace function public.duel_rate(p_id uuid, p_ratings jsonb) returns void
language plpgsql security definer set search_path = public as $$
declare d duels;
begin
  select * into d from duels where id = p_id and (a = auth.uid() or b = auth.uid());
  if d.id is null then raise exception 'not_found'; end if;
  if jsonb_typeof(p_ratings) <> 'object' then raise exception 'invalid'; end if;
  if d.a = auth.uid() then update duels set ra = p_ratings, a_done = true where id = p_id returning * into d;
  else update duels set rb = p_ratings, b_done = true where id = p_id returning * into d; end if;
  if d.a_done and d.b_done then
    perform public.notify_user(case when d.a = auth.uid() then d.b else d.a end, 'duelo_fim', jsonb_build_object('id', d.id));
  end if;
end $$;
revoke all on function public.duel_rate(uuid, jsonb) from public, anon;
grant execute on function public.duel_rate(uuid, jsonb) to authenticated;

-- Notas do duelo escondidas até os dois terminarem
drop view if exists public.my_duels;
create view public.my_duels as
  select id, a, b, items, a_done, b_done, created_at,
    case when (a_done and b_done) or a = auth.uid() then ra else '{}'::jsonb end as ra,
    case when (a_done and b_done) or b = auth.uid() then rb else '{}'::jsonb end as rb
  from duels where a = auth.uid() or b = auth.uid();
revoke all on public.my_duels from anon;
grant select on public.my_duels to authenticated;

-- ---------- Tempo real ----------
do $$
declare t text;
begin
  foreach t in array array['indications','reactions','duels'] loop
    if not exists (select 1 from pg_publication_tables where pubname = 'supabase_realtime' and tablename = t) then
      execute format('alter publication supabase_realtime add table public.%I', t);
    end if;
  end loop;
end $$;

-- =================== update-listas.sql ===================
-- Tutscine: lista pessoal (aba Lista) separada da lista do casal (aba do casal). Pode rodar mais de uma vez.
create table if not exists public.personal_list (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade default auth.uid(),
  tmdb_id bigint not null,
  media_type text not null check (media_type in ('movie','tv')),
  title text not null,
  poster_path text,
  year int,
  runtime int,
  genre_ids int[] not null default '{}',
  note text check (char_length(note) <= 200),
  level int not null default 2 check (level between 1 and 3),
  created_at timestamptz not null default now(),
  unique (user_id, media_type, tmdb_id)
);
alter table public.personal_list enable row level security;
drop policy if exists p_plist_own on public.personal_list;
create policy p_plist_own on public.personal_list for all using (user_id = auth.uid()) with check (user_id = auth.uid());
grant select, insert, update, delete on public.personal_list to authenticated;

-- Quem ainda não tem par: a lista do espaço solo era, na prática, pessoal. Passa para a lista pessoal.
-- Listas de casais com duas pessoas continuam como estão (são de vocês dois).
insert into public.personal_list (user_id, tmdb_id, media_type, title, poster_path, year, runtime, genre_ids, note, level, created_at)
  select m.user_id, w.tmdb_id, w.media_type, w.title, w.poster_path, w.year, w.runtime, w.genre_ids, w.note, coalesce(i.level, 2), w.created_at
  from public.watchlist w
  join public.couple_members m on m.couple_id = w.couple_id
  left join public.watch_interest i on i.watch_id = w.id and i.user_id = m.user_id
  where (select count(*) from public.couple_members x where x.couple_id = w.couple_id) = 1
  on conflict (user_id, media_type, tmdb_id) do nothing;
delete from public.watchlist w
  where (select count(*) from public.couple_members x where x.couple_id = w.couple_id) = 1
    and exists (select 1 from public.couple_members m join public.personal_list p on p.user_id = m.user_id
                where m.couple_id = w.couple_id and p.tmdb_id = w.tmdb_id and p.media_type = w.media_type);

do $$ begin
  if not exists (select 1 from pg_publication_tables where pubname = 'supabase_realtime' and tablename = 'personal_list') then
    alter publication supabase_realtime add table public.personal_list;
  end if;
end $$;

-- Match das listas: títulos que eu E meu par salvamos, cada um na sua lista pessoal.
-- Só revela o que os dois têm em comum, nunca a lista inteira do outro.
create or replace function public.list_matches() returns setof public.personal_list
language sql stable security definer set search_path = public as $$
  select mine.* from personal_list mine
  where mine.user_id = auth.uid()
    and exists (select 1 from personal_list o
                where o.user_id <> auth.uid() and public.shares_couple(o.user_id)
                  and o.tmdb_id = mine.tmdb_id and o.media_type = mine.media_type);
$$;
revoke all on function public.list_matches() from public, anon;
grant execute on function public.list_matches() to authenticated;
