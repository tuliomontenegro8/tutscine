// Tutscine: envia notificação no celular quando aparece um aviso novo (tabela activity).
// Ligada por um "Database Webhook" do Supabase: INSERT em public.activity -> esta função.
// Segredos necessários (Project Settings > Edge Functions > Secrets):
//   VAPID_PUBLIC_KEY, VAPID_PRIVATE_KEY, VAPID_SUBJECT (ex.: mailto:seu-email)
import webpush from 'npm:web-push@3.6.7';
import { createClient } from 'npm:@supabase/supabase-js@2.120.0';

const db = createClient(Deno.env.get('SUPABASE_URL')!, Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!);
webpush.setVapidDetails(Deno.env.get('VAPID_SUBJECT')!, Deno.env.get('VAPID_PUBLIC_KEY')!, Deno.env.get('VAPID_PRIVATE_KEY')!);

const MODE: Record<string, string> = { kickinho: 'Modo Kickinho', cafezinho: 'Modo Cafezinho', pendulo: 'Modo Pêndulo', debuenas: 'Modo Tô de Buenas', advogada: 'Modo Advogada' };
const text = (who: string, a: any, blind = false) => {
  const t = a.payload?.title ?? '';
  switch (a.kind) {
    case 'entry': return blind ? { body: `${who} deu nota para ${t}. Dá a sua pra revelar!`, url: './#/juntos' } : { body: `${who} registrou ${t}`, url: './#/amigos' };
    case 'watch': return { body: `${who} pôs ${t} na lista`, url: './#/lista' };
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

Deno.serve(async req => {
  const { record: a } = await req.json();
  if (!a?.couple_id) return new Response('ignorado');
  const { data: who } = await db.from('profiles').select('display_name').eq('id', a.actor).single();
  const { data: members } = await db.from('couple_members').select('user_id').eq('couple_id', a.couple_id).neq('user_id', a.actor);
  // Aviso de streaming é pessoal: vai só para quem pediu
  const ids = a.payload?.for ? [a.payload.for] : a.kind === 'stream' ? [] : (members ?? []).map(m => m.user_id);
  if (!ids.length) return new Response('ninguém para avisar');
  const { data: subs } = await db.from('push_subscriptions').select('*').in('user_id', ids);
  const name = (who?.display_name ?? 'Alguém').split(' ')[0];
  // Nota às cegas: se quem recebe ainda não avaliou o mesmo título visto juntos, convida a revelar
  const p = a.payload ?? {};
  const pending = new Set<string>();
  if (a.kind === 'entry' && p.together && p.tmdb_id) {
    const { data: done } = await db.from('entries').select('user_id').in('user_id', ids).eq('tmdb_id', p.tmdb_id).eq('media_type', p.media_type);
    ids.filter(id => !(done ?? []).some(d => d.user_id === id)).forEach(id => pending.add(id));
  }
  await Promise.all((subs ?? []).map(s => webpush.sendNotification(s.subscription, JSON.stringify({ title: 'Tutscine', ...text(name, a, pending.has(s.user_id)) })).catch(async (e: any) => {
    if (e.statusCode === 404 || e.statusCode === 410) await db.from('push_subscriptions').delete().eq('endpoint', s.endpoint); // celular desinscrito
  })));
  return new Response('ok');
});
