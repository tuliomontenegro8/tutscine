// Tutscine: envia notificação no celular quando aparece um aviso novo (tabela activity).
// Ligada por um "Database Webhook" do Supabase: INSERT em public.activity -> esta função.
// O app também chama esta função com { test: true } (botão "Testar aviso"): manda um aviso
// só para os aparelhos de quem pediu e devolve o que cada serviço de push respondeu.
// Segredos necessários (Project Settings > Edge Functions > Secrets):
//   VAPID_PUBLIC_KEY, VAPID_PRIVATE_KEY, VAPID_SUBJECT (ex.: mailto:voce@gmail.com)
import webpush from 'npm:web-push@3.6.7';
import { createClient } from 'npm:@supabase/supabase-js@2.120.0';

const db = createClient(Deno.env.get('SUPABASE_URL')!, Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!);
const SUBJECT = (Deno.env.get('VAPID_SUBJECT') ?? '').trim();
let vapidError = '';
try { webpush.setVapidDetails(SUBJECT, (Deno.env.get('VAPID_PUBLIC_KEY') ?? '').trim(), (Deno.env.get('VAPID_PRIVATE_KEY') ?? '').trim()); }
catch (e) { vapidError = String((e as Error).message ?? e); console.error('VAPID inválido:', vapidError); }
// A Apple recusa (BadJwtToken) assunto que não seja mailto:alguem@dominio ou https://site
const subjectOk = /^mailto:[^\s()<>@]+@[^\s()<>@]+\.[^\s()<>@]+$/.test(SUBJECT) || /^https:\/\/[^\s]+$/.test(SUBJECT);
if (!subjectOk) console.error('VAPID_SUBJECT fora do formato (use mailto:seu-email@gmail.com, sem espaço nem parênteses)');

const cors = { 'Access-Control-Allow-Origin': '*', 'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type', 'Access-Control-Allow-Methods': 'POST, OPTIONS' };
const json = (o: unknown, status = 200) => new Response(JSON.stringify(o), { status, headers: { ...cors, 'Content-Type': 'application/json' } });

const MODE: Record<string, string> = { kickinho: 'Modo Kickinho', cafezinho: 'Modo Cafezinho', pendulo: 'Modo Pêndulo', debuenas: 'Modo Tô de Buenas', advogada: 'Modo Advogada' };
const text = (who: string, a: any, blind = false) => {
  const t = a.payload?.title ?? '';
  switch (a.kind) {
    case 'entry': return blind ? { body: `${who} deu nota para ${t}. Dá a sua pra revelar!`, url: './#/juntos' } : { body: `${who} registrou ${t}`, url: './#/amigos' };
    case 'watch': return { body: `${who} pôs ${t} na lista`, url: './#/juntos' };
    case 'round': return { body: `${who} começou uma rodada no ${MODE[a.payload?.mode] ?? 'O que ver?'}. Vem votar!`, url: './#/decidir' };
    case 'match': return { body: `Deu match: ${t}`, url: './#/decidir' };
    case 'stream': return { body: `🍿 ${t} chegou no streaming${a.payload?.providers?.length ? ': ' + a.payload.providers.slice(0, 3).join(', ') : ''}!`, url: './' };
    case 'shared': return { body: `${who} deu a nota do casal para ${t}`, url: './#/juntos' };
    case 'indica': return { body: `💌 ${who} te indicou ${t || 'um filme'}${a.payload?.note ? `: “${a.payload.note}”` : ''}`, url: './#/amigos' };
    case 'indica_resp': return { body: a.payload?.status === 'bora' ? `${who} topou sua indicação: ${t}. Bora ver!` : a.payload?.status === 'conoco' ? `${who} já tinha visto ${t}. ¡Conoco!` : `${who} sobre ${t}: “Tá doido?”`, url: './#/amigos' };
    case 'veredito': return { body: `O veredito de ${who} sobre ${t}: ${String(a.payload?.rating ?? '').replace('.', ',')}`, url: './#/amigos' };
    case 'reacao': return { body: `${who} reagiu ao seu registro de ${t}`, url: './' };
    case 'duelo': return { body: `⚔️ ${who} te desafiou pra um duelo de gosto`, url: './#/amigos' };
    case 'duelo_fim': return { body: `⚔️ Saiu o resultado do duelo com ${who}!`, url: './#/amigos' };
    case 'love': return a.payload?.q === 'ask' ? { body: `${who} quer saber: Você me ama? 💘`, url: './#/juntos' } : { body: `${who} respondeu: “${a.payload?.text ?? ''}”`, url: './#/juntos' };
    default: return { body: `${who} mexeu no Tutscine`, url: './' };
  }
};

const service = (endpoint: string) => { const h = new URL(endpoint).host; return h.includes('apple') ? 'Apple' : h.includes('google') ? 'Google' : h.includes('mozilla') ? 'Firefox' : h.includes('windows') ? 'Microsoft' : h; };

// Envia com fetch (mais confiável no Deno que o https do Node) e devolve o que o serviço respondeu
async function send(s: any, payload: object) {
  try {
    const d = webpush.generateRequestDetails(s.subscription, JSON.stringify(payload), { TTL: 86400, urgency: 'high' });
    const r = await fetch(d.endpoint, { method: d.method, headers: d.headers as Record<string, string>, body: d.body });
    const body = r.ok ? '' : (await r.text()).slice(0, 300);
    if (r.status === 404 || r.status === 410) await db.from('push_subscriptions').delete().eq('endpoint', s.endpoint); // aparelho desinscrito
    if (!r.ok) console.error('push recusado', service(s.endpoint), r.status, body);
    return { service: service(s.endpoint), status: r.status, ok: r.ok, reason: body };
  } catch (e) {
    console.error('push falhou', service(s.endpoint), e);
    return { service: service(s.endpoint), status: 0, ok: false, reason: String((e as Error).message ?? e).slice(0, 300) };
  }
}

Deno.serve(async req => {
  if (req.method === 'OPTIONS') return new Response('ok', { headers: cors });
  const body = await req.json().catch(() => ({}));

  // Teste pedido pelo próprio app: só para os aparelhos de quem está logado
  if (body?.test) {
    const token = (req.headers.get('Authorization') ?? '').replace(/^Bearer\s+/i, '');
    const { data: u } = await db.auth.getUser(token);
    if (!u?.user) return json({ error: 'login' }, 401);
    const { data: subs } = await db.from('push_subscriptions').select('*').eq('user_id', u.user.id);
    const config = { vapid: !vapidError, vapidError, subjectOk };
    if (vapidError) return json({ subs: subs?.length ?? 0, results: [], config });
    const results = await Promise.all((subs ?? []).map(s => send(s, { title: 'Tutscine', body: 'Eiii! Teste de aviso: se você está lendo isso, está tudo certo 🎬', url: './' })));
    return json({ subs: subs?.length ?? 0, results, config });
  }

  // Webhook: confere no banco que o aviso existe mesmo (ninguém consegue forjar um aviso chamando a função)
  const id = body?.record?.id;
  if (!id) return json({ skipped: 'sem aviso' });
  const { data: a } = await db.from('activity').select('*').eq('id', id).maybeSingle();
  if (!a?.couple_id) return json({ skipped: 'aviso não encontrado' });
  if (vapidError) return json({ error: 'VAPID inválido' }, 500);
  const { data: who } = await db.from('profiles').select('display_name').eq('id', a.actor).single();
  const { data: members } = await db.from('couple_members').select('user_id').eq('couple_id', a.couple_id).neq('user_id', a.actor);
  // Avisos pessoais (streaming, indicação, veredito...) vão só para quem é o destinatário
  const ids = a.payload?.for ? [a.payload.for] : a.kind === 'stream' ? [] : (members ?? []).map(m => m.user_id);
  if (!ids.length) return json({ skipped: 'ninguém para avisar' });
  const { data: subs } = await db.from('push_subscriptions').select('*').in('user_id', ids);
  const name = (who?.display_name ?? 'Alguém').split(' ')[0];
  // Nota às cegas: se quem recebe ainda não avaliou o mesmo título visto juntos, convida a revelar
  const p = a.payload ?? {};
  const pending = new Set<string>();
  if (a.kind === 'entry' && p.together && p.tmdb_id) {
    const { data: done } = await db.from('entries').select('user_id').in('user_id', ids).eq('tmdb_id', p.tmdb_id).eq('media_type', p.media_type);
    ids.filter(id => !(done ?? []).some(d => d.user_id === id)).forEach(id => pending.add(id));
  }
  const results = await Promise.all((subs ?? []).map(s => send(s, { title: 'Tutscine', ...text(name, a, pending.has(s.user_id)) })));
  return json({ to: ids.length, subs: subs?.length ?? 0, results });
});
