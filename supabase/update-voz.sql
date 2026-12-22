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
