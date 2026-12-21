-- Tutscine: recuperar a senha com um CÓDIGO DE RECUPERAÇÃO (sem e-mail).
-- Rode uma vez no SQL Editor do Supabase.
-- Como funciona:
--   * a pessoa recebe um código aleatório (ex.: TUTS-7K2M-9QXD-4HPA) e guarda;
--   * o banco guarda só o "hash" do código (nem quem tem acesso ao banco vê o código);
--   * no "Esqueci minha senha", e-mail + código + senha nova trocam a senha;
--   * depois de usado, o código deixa de valer e o app mostra um novo;
--   * 5 tentativas erradas bloqueiam aquele e-mail por 1 hora.
create extension if not exists pgcrypto with schema extensions;

create table if not exists public.recovery_codes (
  user_id uuid primary key references auth.users(id) on delete cascade,
  code_hash text not null,
  created_at timestamptz not null default now()
);
alter table public.recovery_codes enable row level security; -- sem políticas: ninguém lê direto, só as funções abaixo

create table if not exists public.recovery_attempts (
  email text not null,
  at timestamptz not null default now()
);
create index if not exists recovery_attempts_email on public.recovery_attempts (email, at);
alter table public.recovery_attempts enable row level security;

-- Gera (ou troca) o meu código. Devolve o código uma única vez.
create or replace function public.new_recovery_code() returns text
language plpgsql security definer set search_path = public, extensions as $$
declare
  alphabet text := 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789'; -- sem 0/O e 1/I para não confundir
  raw bytea := gen_random_bytes(12);
  code text := 'TUTS';
  i int;
begin
  if auth.uid() is null then raise exception 'not_signed_in'; end if;
  for i in 0..11 loop
    if i % 4 = 0 then code := code || '-'; end if;
    code := code || substr(alphabet, (get_byte(raw, i) % 32) + 1, 1);
  end loop;
  insert into recovery_codes (user_id, code_hash) values (auth.uid(), crypt(code, gen_salt('bf', 8)))
    on conflict (user_id) do update set code_hash = excluded.code_hash, created_at = now();
  return code;
end $$;

-- Já tenho código? (para o app lembrar quem ainda não criou)
create or replace function public.has_recovery_code() returns boolean
language sql stable security definer set search_path = public as $$
  select exists (select 1 from recovery_codes where user_id = auth.uid());
$$;

-- Troca a senha com e-mail + código. Resposta igual para e-mail inexistente e código errado.
create or replace function public.reset_password_with_code(p_email text, p_code text, p_password text) returns text
language plpgsql security definer set search_path = public, extensions as $$
declare
  em text := lower(trim(p_email));
  cd text := upper(regexp_replace(coalesce(p_code, ''), '[^A-Za-z0-9]', '', 'g'));
  uid uuid; h text; n int;
begin
  if length(coalesce(p_password, '')) < 6 then return 'weak_password'; end if;
  delete from recovery_attempts where at < now() - interval '1 day';
  select count(*) into n from recovery_attempts where email = em and at > now() - interval '1 hour';
  if n >= 5 then return 'locked'; end if;
  -- aceita o código com ou sem tracinhos
  if length(cd) = 16 then cd := substr(cd, 1, 4) || '-' || substr(cd, 5, 4) || '-' || substr(cd, 9, 4) || '-' || substr(cd, 13, 4); end if;
  select u.id, r.code_hash into uid, h from auth.users u join recovery_codes r on r.user_id = u.id where lower(u.email) = em;
  if uid is null or h is null or crypt(cd, h) <> h then
    insert into recovery_attempts (email) values (em);
    return 'invalid';
  end if;
  update auth.users set encrypted_password = crypt(p_password, gen_salt('bf')), updated_at = now() where id = uid;
  delete from recovery_codes where user_id = uid;       -- código usado não vale mais
  delete from recovery_attempts where email = em;
  return 'ok';
end $$;

revoke all on function public.reset_password_with_code(text, text, text) from public;
grant execute on function public.reset_password_with_code(text, text, text) to anon, authenticated;
grant execute on function public.new_recovery_code() to authenticated;
grant execute on function public.has_recovery_code() to authenticated;
