// Tutscine: envia notificação no celular quando aparece um aviso novo (tabela activity).
// Ligada por um "Database Webhook" do Supabase: INSERT em public.activity -> esta função.
// Segredos necessários (Project Settings > Edge Functions > Secrets):
//   VAPID_PUBLIC_KEY, VAPID_PRIVATE_KEY, VAPID_SUBJECT (ex.: mailto:seu-email)
import webpush from 'npm:web-push@3.6.7';
import { createClient } from 'npm:@supabase/supabase-js@2.120.0';

const db = createClient(Deno.env.get('SUPABASE_URL')!, Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!);
webpush.setVapidDetails(Deno.env.get('VAPID_SUBJECT')!, Deno.env.get('VAPID_PUBLIC_KEY')!, Deno.env.get('VAPID_PRIVATE_KEY')!);

const MODE: Record<string, string> = { kickinho: 'Modo Kickinho', cafezinho: 'Modo Cafezinho', pendulo: 'Modo Pêndulo' };
const text = (who: string, a: any) => {
  const t = a.payload?.title ?? '';
  switch (a.kind) {
    case 'entry': return { body: `${who} registrou ${t}`, url: './#/amigos' };
    case 'watch': return { body: `${who} pôs ${t} na lista`, url: './#/lista' };
    case 'round': return { body: `${who} começou uma rodada no ${MODE[a.payload?.mode] ?? 'O que ver?'}. Vem votar!`, url: './#/decidir' };
    case 'match': return { body: `Deu match: ${t}`, url: './#/decidir' };
    case 'shared': return { body: `${who} deu a nota do casal para ${t}`, url: './#/juntos' };
    default: return { body: `${who} mexeu no Tutscine`, url: './' };
  }
};

Deno.serve(async req => {
  const { record: a } = await req.json();
  if (!a?.couple_id) return new Response('ignorado');
  const { data: who } = await db.from('profiles').select('display_name').eq('id', a.actor).single();
  const { data: members } = await db.from('couple_members').select('user_id').eq('couple_id', a.couple_id).neq('user_id', a.actor);
  const ids = (members ?? []).map(m => m.user_id);
  if (!ids.length) return new Response('ninguém para avisar');
  const { data: subs } = await db.from('push_subscriptions').select('*').in('user_id', ids);
  const msg = JSON.stringify({ title: 'Tutscine', ...text((who?.display_name ?? 'Alguém').split(' ')[0], a) });
  await Promise.all((subs ?? []).map(s => webpush.sendNotification(s.subscription, msg).catch(async (e: any) => {
    if (e.statusCode === 404 || e.statusCode === 410) await db.from('push_subscriptions').delete().eq('endpoint', s.endpoint); // celular desinscrito
  })));
  return new Response('ok');
});
