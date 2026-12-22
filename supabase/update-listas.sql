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
