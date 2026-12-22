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
