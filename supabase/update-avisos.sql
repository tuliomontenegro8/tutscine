-- Tutscine: avisos com "dá a sua nota pra revelar" (rode uma vez no SQL Editor do Supabase)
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
