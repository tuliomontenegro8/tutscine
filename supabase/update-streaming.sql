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
