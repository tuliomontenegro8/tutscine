// Acesso a dados: Supabase (login, banco, tempo real) e TMDB (filmes e séries).
import { SUPABASE_URL, SUPABASE_ANON_KEY, TMDB_TOKEN, TMDB_LANG, TMDB_REGION } from './config.js';

export const configured = !SUPABASE_URL.startsWith('COLE') && !SUPABASE_ANON_KEY.startsWith('COLE');
// Sem chaves configuradas, o app roda em modo prévia, com dados de exemplo guardados só neste aparelho.
export const demo = !configured;
export const tmdbConfigured = !TMDB_TOKEN.startsWith('COLE');

export const sb = configured
  ? window.supabase.createClient(SUPABASE_URL, SUPABASE_ANON_KEY, { auth: { persistSession: true, autoRefreshToken: true } })
  : null;

const must = ({ data, error }) => { if (error) throw error; return data; };

/* ---------------- Login ---------------- */
export const auth = {
  session: async () => (await sb.auth.getSession()).data.session,
  // Gênero, nascimento e consentimento vão para private_profiles (só a própria pessoa vê)
  signUp: (name, email, password, extra = {}) => sb.auth.signUp({ email, password, options: { data: { display_name: name, ...extra } } }).then(must),
  forgot: email => sb.auth.resetPasswordForEmail(email, { redirectTo: location.origin + location.pathname }).then(must),
  newPassword: password => sb.auth.updateUser({ password }).then(must),
  // Código de recuperação (troca a senha sem e-mail). O banco guarda só o hash.
  recoveryCode: () => sb.rpc('new_recovery_code').then(must),
  hasRecovery: () => sb.rpc('has_recovery_code').then(must),
  resetWithCode: (email, code, password) => sb.rpc('reset_password_with_code', { p_email: email, p_code: code, p_password: password }).then(must),
  signIn: (email, password) => sb.auth.signInWithPassword({ email, password }).then(must),
  signOut: () => sb.auth.signOut(),
  onChange: fn => sb.auth.onAuthStateChange((e, s) => fn(s, e)),
};

/* ---------------- Estado do casal ---------------- */
export const state = {
  user: null,          // { id, email }
  couple: null,        // linha de couples
  members: [],         // perfis [{ id, display_name, color, friend_code }]
  friends: [],         // amigos de fora do casal [{ id, display_name, color, status, incoming }]
  activity: [],        // avisos do casal (sininho)
  indications: [], duels: [], reactions: [], social: false,
  myList: [], personalOK: false, listMatches: [], // lista pessoal e o que o par também quer
  entries: [],
  shared: [],
  watch: [],
  interest: [],
  session: null,       // rodada atual do "Vamos assistir o quê?"
  votes: [],
  alerts: [],          // "me avise quando chegar no streaming" (só os meus)
};

const listeners = new Set();
export const subscribe = fn => (listeners.add(fn), () => listeners.delete(fn));
export const emit = () => listeners.forEach(fn => fn(state));
export const hooks = { loadCouple: null, refresh: null };

export async function loadCouple() {
  if (hooks.loadCouple) return hooks.loadCouple();
  const mem = must(await sb.from('couple_members').select('couple_id, joined_at').eq('user_id', state.user.id).order('joined_at'));
  if (!mem.length) { state.couple = null; return null; }
  state.couple = must(await sb.from('couples').select('*').eq('id', mem[0].couple_id).single());
  await refresh();
  listen();
  return state.couple;
}

// Lê perfis; se o banco ainda não tem as colunas novas (figurinha, nome do cantinho), segue sem elas
let richProfiles = true;
async function profilesOf(ids, extra = '') {
  const base = 'id, display_name, color, created_at' + (extra ? ', ' + extra : '');
  if (richProfiles) {
    const r = await sb.from('profiles').select(base + ', avatar, space_name').in('id', ids);
    if (!r.error) return r.data;
    if (!/avatar|space_name|column/.test(r.error.message || '')) throw r.error;
    richProfiles = false;
  }
  return must(await sb.from('profiles').select(base).in('id', ids));
}

export async function refresh() {
  if (hooks.refresh) return hooks.refresh();
  const c = state.couple.id;
  const [members, entries, shared, watch, interest, sessions, fr, activity] = await Promise.all([
    sb.from('couple_members').select('user_id, joined_at').eq('couple_id', c).order('joined_at'),
    // O banco já devolve só o que posso ver: o meu, o do par e o dos amigos (menos o "só pra mim")
    sb.from('entries').select('*').order('watched_on', { ascending: false, nullsFirst: false }).order('created_at', { ascending: false }),
    sb.from('shared_reviews').select('*').eq('couple_id', c),
    sb.from('watchlist').select('*').eq('couple_id', c).order('created_at', { ascending: false }),
    sb.from('watch_interest').select('*').eq('couple_id', c),
    sb.from('decide_sessions').select('*').eq('couple_id', c).order('created_at', { ascending: false }).limit(1),
    sb.from('friendships').select('*'),
    sb.from('activity').select('*').eq('couple_id', c).order('created_at', { ascending: false }).limit(40),
  ]).then(rs => rs.map(must));
  const mp = await profilesOf(members.map(m => m.user_id), 'friend_code');
  state.members = members.map(m => mp.find(x => x.id === m.user_id) || { id: m.user_id, display_name: '', color: '#0abab5' });
  state.activity = activity;
  const other = f => f.requester === state.user.id ? f.addressee : f.requester;
  const ids = fr.map(other);
  const profs = ids.length ? await profilesOf(ids) : [];
  state.friends = fr.map(f => ({ ...(profs.find(p => p.id === other(f)) || { id: other(f), display_name: '', color: '#7c6cf0' }), status: f.status, incoming: f.addressee === state.user.id }))
    .filter(f => !state.members.some(m => m.id === f.id));
  Object.assign(state, { entries, shared, watch, interest });
  // Avisos de streaming: se o banco ainda não tem a tabela, segue sem
  { const r = await sb.from('stream_alerts').select('*').eq('user_id', state.user.id); state.alerts = r.error ? [] : r.data; }
  // Lista pessoal (aba Lista). Se o banco ainda não tem a tabela, a aba usa a lista antiga
  { const r = await sb.from('personal_list').select('*').eq('user_id', state.user.id).order('created_at', { ascending: false }); state.personalOK = !r.error; state.myList = r.error ? [] : r.data; }
  { const r = state.personalOK && state.members.length > 1 ? await sb.rpc('list_matches') : { data: [] }; state.listMatches = r.error ? [] : (r.data || []); }
  // Brincadeiras entre amigos (se o banco ainda não tem as tabelas, segue sem)
  await loadSocial();
  state.session = sessions[0] || null;
  state.votes = state.session
    ? must(await sb.from('decide_votes').select('*').eq('session_id', state.session.id))
    : [];
  emit();
}

let channel, timer;
function listen() {
  if (channel) sb.removeChannel(channel);
  const c = state.couple.id;
  const again = () => { clearTimeout(timer); timer = setTimeout(() => refresh().catch(console.error), 250); };
  channel = sb.channel('casal-' + c);
  for (const table of ['entries', 'friendships']) channel.on('postgres_changes', { event: '*', schema: 'public', table }, again);
  for (const table of ['shared_reviews', 'watchlist', 'watch_interest', 'decide_sessions', 'decide_votes', 'activity']) {
    channel.on('postgres_changes', { event: 'INSERT', schema: 'public', table, filter: `couple_id=eq.${c}` }, again);
    channel.on('postgres_changes', { event: 'UPDATE', schema: 'public', table, filter: `couple_id=eq.${c}` }, again);
    channel.on('postgres_changes', { event: 'DELETE', schema: 'public', table }, again);
  }
  channel.on('postgres_changes', { event: '*', schema: 'public', table: 'profiles' }, again);
  channel.on('postgres_changes', { event: 'INSERT', schema: 'public', table: 'couple_members' }, again);
  channel.on('postgres_changes', { event: 'INSERT', schema: 'public', table: 'activity', filter: `couple_id=eq.${c}` }, p => onActivity(p.new));
  channel.subscribe();
  // Ao voltar para o app (celular), atualiza tudo
  document.addEventListener('visibilitychange', () => { if (!document.hidden) again(); });
}

// Avisos em tempo real (o app mostra um balão quando o par faz algo)
export const activityHooks = new Set();
function onActivity(a) { if (a.actor !== state.user.id) activityHooks.forEach(fn => fn(a)); }
export const pushActivity = a => onActivity(a);

export const couples = {
  leave: () => sb.rpc('leave_couple').then(must),
  create: name => sb.rpc('create_couple', { couple_name: name }).then(must),
  join: code => sb.rpc('join_couple', { code }).then(must),
  love: p => sb.rpc('send_love', { p }).then(must), // "Você me ama?"
  rename: name => sb.from('couples').update({ name }).eq('id', state.couple.id).then(must),
  update: patch => sb.from('couples').update(patch).eq('id', state.couple.id).then(must).then(() => loadCouple()),
};

export const profile = {
  update: patch => sb.from('profiles').update(patch).eq('id', state.user.id).then(must).then(refresh),
};

const base = () => ({ couple_id: state.couple.id });
const pick = t => ({ tmdb_id: t.tmdb_id, media_type: t.media_type, title: t.title, poster_path: t.poster_path, year: t.year });

export const entries = {
  save: (t, f) => sb.from('entries').upsert(
    { user_id: state.user.id, ...pick(t), ...f, updated_at: new Date().toISOString() },
    { onConflict: 'user_id,media_type,tmdb_id' }).then(must).then(refresh),
  mine: () => sb.from('entries').select('*').eq('user_id', state.user.id).then(must),
  remove: id => sb.from('entries').delete().eq('id', id).then(must).then(refresh),
};

export const shared = {
  save: (t, f) => sb.from('shared_reviews').upsert(
    { ...base(), ...pick(t), ...f, updated_by: state.user.id, updated_at: new Date().toISOString() },
    { onConflict: 'couple_id,media_type,tmdb_id' }).then(must).then(refresh),
};

export const watch = {
  add: async (t, level = 2, note) => {
    const row = must(await sb.from('watchlist').upsert(
      { ...base(), ...pick(t), runtime: t.runtime || null, genre_ids: t.genre_ids || [], suggested_by: state.user.id, ...(note ? { note } : {}) },
      { onConflict: 'couple_id,media_type,tmdb_id', ignoreDuplicates: false }).select().single());
    await watch.interest(row.id, level);
    return row;
  },
  interest: (watch_id, level) => sb.from('watch_interest').upsert(
    { watch_id, ...base(), user_id: state.user.id, level }, { onConflict: 'watch_id,user_id' }).then(must).then(refresh),
  remove: id => sb.from('watchlist').delete().eq('id', id).then(must).then(refresh),
};

// Indicações, duelos e reações entre amigos
export async function loadSocial() {
  const [ind, du, re] = await Promise.all([
    sb.from('indications').select('*').order('created_at', { ascending: false }).limit(200),
    sb.from('my_duels').select('*').order('created_at', { ascending: false }).limit(30),
    sb.from('reactions').select('*'),
  ]);
  state.social = !ind.error;
  state.indications = ind.error ? [] : ind.data;
  state.duels = du.error ? [] : du.data;
  state.reactions = re.error ? [] : re.data;
}
const slim = t => ({ tmdb_id: t.tmdb_id, media_type: t.media_type, title: t.title, poster_path: t.poster_path || null, year: t.year || null });
export const social = {
  indicate: (to, t, note) => sb.from('indications').insert({ to_user: to, ...slim(t), note: note || null }).then(must).then(refresh),
  answer: (id, status) => sb.rpc('answer_indication', { p_id: id, p_status: status }).then(must).then(refresh),
  dismiss: id => sb.from('indications').delete().eq('id', id).then(must).then(refresh),
  react: (entry_id, sticker) => (sticker
    ? sb.from('reactions').upsert({ entry_id, user_id: state.user.id, sticker })
    : sb.from('reactions').delete().eq('entry_id', entry_id).eq('user_id', state.user.id)).then(must).then(refresh),
  duel: (b, items) => sb.from('duels').insert({ b, items: items.map(slim) }).then(must).then(refresh),
  duelRate: (id, ratings) => sb.rpc('duel_rate', { p_id: id, p_ratings: ratings }).then(must).then(refresh),
};

// Minha lista (pessoal, só eu vejo)
export const myList = {
  add: (t, level = 2, note) => sb.from('personal_list').upsert({ user_id: state.user.id, ...pick(t), runtime: t.runtime || null, genre_ids: t.genre_ids || [], level, ...(note ? { note } : {}) }, { onConflict: 'user_id,media_type,tmdb_id' }).then(must).then(refresh),
  level: (id, level) => sb.from('personal_list').update({ level }).eq('id', id).then(must).then(refresh),
  remove: id => sb.from('personal_list').delete().eq('id', id).then(must).then(refresh),
};

export const friends = {
  add: code => sb.rpc('add_friend', { code }).then(must).then(async p => { await refresh(); return p; }),
  accept: id => sb.from('friendships').update({ status: 'accepted' }).eq('requester', id).eq('addressee', state.user.id).then(must).then(refresh),
  remove: id => sb.from('friendships').delete().or(`and(requester.eq.${state.user.id},addressee.eq.${id}),and(requester.eq.${id},addressee.eq.${state.user.id})`).then(must).then(refresh),
};

// Notificações no celular (Web Push). Precisa da chave pública VAPID no config.js.
const b64key = v => Uint8Array.from(atob(v.replace(/-/g, '+').replace(/_/g, '/').padEnd(Math.ceil(v.length / 4) * 4, '=')), c => c.charCodeAt(0));
const sameKey = (sub, key) => { const k = sub?.options?.applicationServerKey; if (!k) return true; const a = new Uint8Array(k); return a.length === key.length && a.every((x, i) => x === key[i]); };
const saveSub = sub => { const json = sub.toJSON(); return sb.from('push_subscriptions').upsert({ endpoint: json.endpoint, user_id: state.user.id, subscription: json }).then(must); };
export const push = {
  supported: () => 'serviceWorker' in navigator && 'PushManager' in window && 'Notification' in window,
  // iPhone/iPad só recebem push com o app aberto pelo ícone da tela de início
  ios: () => /iP(hone|ad|od)/.test(navigator.userAgent) || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1),
  standalone: () => matchMedia('(display-mode: standalone)').matches || navigator.standalone === true,
  // 'on' (ligado neste aparelho), 'off', 'denied', 'unsupported'
  status: async () => {
    if (!push.supported()) return 'unsupported';
    if (Notification.permission === 'denied') return 'denied';
    const reg = await navigator.serviceWorker.ready;
    const sub = await reg.pushManager.getSubscription();
    return sub && Notification.permission === 'granted' ? 'on' : 'off';
  },
  enable: async vapid => {
    const perm = await Notification.requestPermission();
    if (perm !== 'granted') throw new Error('denied');
    const reg = await navigator.serviceWorker.ready;
    const key = b64key(vapid);
    let sub = await reg.pushManager.getSubscription();
    if (sub && !sameKey(sub, key)) { await sub.unsubscribe().catch(() => { }); sub = null; } // chave mudou: refaz
    sub = sub || await reg.pushManager.subscribe({ userVisibleOnly: true, applicationServerKey: key });
    await saveSub(sub);
  },
  // Ao abrir o app: se o aparelho já tem avisos ligados, garante que o banco conhece o endereço atual
  // (o iPhone às vezes troca o endereço, e um envio recusado apaga o antigo)
  sync: async vapid => {
    if (!push.supported() || Notification.permission !== 'granted' || !state.user) return;
    const reg = await navigator.serviceWorker.ready;
    let sub = await reg.pushManager.getSubscription();
    const key = b64key(vapid);
    if (sub && !sameKey(sub, key)) { await sub.unsubscribe().catch(() => { }); sub = null; }
    if (!sub) sub = await reg.pushManager.subscribe({ userVisibleOnly: true, applicationServerKey: key }).catch(() => null);
    if (sub) await saveSub(sub);
  },
  // Pede para a função mandar um aviso de teste só para os meus aparelhos
  test: async () => {
    const { data, error } = await sb.functions.invoke('notify', { body: { test: true } });
    if (error) { let msg = error.message; try { msg = await error.context?.text?.() || msg; } catch { } throw new Error(msg); }
    return data;
  },
};

export const decide = {
  start: (answers, candidates) => sb.from('decide_sessions').insert({ ...base(), answers, candidates, created_by: state.user.id }).select().single().then(must).then(async s => { await refresh(); return s; }),
  vote: (item_key, vote) => sb.from('decide_votes').upsert(
    { session_id: state.session.id, ...base(), user_id: state.user.id, item_key, vote },
    { onConflict: 'session_id,user_id,item_key' }).then(must).then(refresh),
  unvote: item_key => sb.from('decide_votes').delete().eq('session_id', state.session.id).eq('user_id', state.user.id).eq('item_key', item_key).then(must).then(refresh),
  finish: (status, chosen) => sb.from('decide_sessions').update({ status, chosen }).eq('id', state.session.id).then(must).then(refresh),
};

// "Me avise quando chegar no streaming"
export const alerts = {
  add: t => sb.from('stream_alerts').upsert({ user_id: state.user.id, tmdb_id: t.tmdb_id, media_type: t.media_type, title: t.title, poster_path: t.poster_path || null, notified_at: null, providers: null },
    { onConflict: 'user_id,media_type,tmdb_id' }).then(must).then(refresh),
  remove: t => sb.from('stream_alerts').delete().eq('user_id', state.user.id).eq('media_type', t.media_type).eq('tmdb_id', t.tmdb_id).then(must).then(refresh),
  arrived: (t, providers) => sb.from('stream_alerts').update({ notified_at: new Date().toISOString(), providers, checked_at: new Date().toISOString() })
    .eq('user_id', state.user.id).eq('media_type', t.media_type).eq('tmdb_id', t.tmdb_id).then(must).then(refresh),
  checked: t => sb.from('stream_alerts').update({ checked_at: new Date().toISOString() }).eq('user_id', state.user.id).eq('media_type', t.media_type).eq('tmdb_id', t.tmdb_id).then(must),
};

/* ---------------- TMDB ---------------- */
const TMDB = 'https://api.themoviedb.org/3';
export const img = (path, size = 'w342') => path && !demo ? `https://image.tmdb.org/t/p/${size}${path}` : '';

async function tmdb(path, params = {}) {
  // Aceita os dois tipos de chave do TMDB: a "API Key" curta (v3) ou o "Read Access Token" longo
  const v3 = /^[0-9a-f]{32}$/i.test(TMDB_TOKEN);
  const q = new URLSearchParams({ language: TMDB_LANG, ...params, ...(v3 ? { api_key: TMDB_TOKEN } : {}) });
  const r = await fetch(`${TMDB}${path}?${q}`, { headers: v3 ? { accept: 'application/json' } : { Authorization: `Bearer ${TMDB_TOKEN}`, accept: 'application/json' } });
  if (!r.ok) throw new Error('TMDB ' + r.status);
  return r.json();
}

const norm = (x, type = x.media_type) => ({
  tmdb_id: x.id,
  media_type: type,
  title: x.title || x.name || '',
  original: x.original_title || x.original_name || '',
  year: parseInt((x.release_date || x.first_air_date || '').slice(0, 4)) || null,
  poster_path: x.poster_path || null,
  backdrop_path: x.backdrop_path || null,
  overview: x.overview || '',
  genre_ids: x.genre_ids || (x.genres || []).map(g => g.id),
  vote: x.vote_average || 0,
  runtime: x.runtime || (x.episode_run_time || [])[0] || null,
  original_language: x.original_language || '',
  origin_country: x.origin_country || (x.production_countries || []).map(c => c.iso_3166_1),
});

const provCache = new Map();
export const movies = {
  search: async q => (await tmdb('/search/multi', { query: q, include_adult: 'false', region: TMDB_REGION }))
    .results.filter(x => x.media_type === 'movie' || x.media_type === 'tv').map(x => norm(x)),
  details: async (type, id) => {
    const d = await tmdb(`/${type}/${id}`, { append_to_response: 'watch/providers' });
    const t = norm(d, type);
    t.genres = (d.genres || []).map(g => g.name);
    t.seasons = d.number_of_seasons || null;
    t.season_list = (d.seasons || []).filter(x => x.season_number > 0).map(x => ({ n: x.season_number, eps: x.episode_count, year: parseInt((x.air_date || '').slice(0, 4)) || null }));
    const br = d['watch/providers']?.results?.[TMDB_REGION];
    t.providers = (br?.flatrate || []).map(p => p.provider_name);
    return t;
  },
  discover: async (type, params) => (await tmdb(`/discover/${type}`, { region: TMDB_REGION, include_adult: 'false', ...params }))
    .results.map(x => norm(x, type)),
  trending: async () => (await tmdb('/trending/all/week')).results.filter(x => x.media_type !== 'person').map(x => norm(x)),
  // Só "onde assistir" (mais leve que os detalhes). Guarda em memória para não repetir.
  providers: async (type, id) => {
    const k = type + ':' + id;
    if (!provCache.has(k)) provCache.set(k, tmdb(`/${type}/${id}/watch/providers`, {}).then(r => (r.results?.[TMDB_REGION]?.flatrate || []).map(p => p.provider_name)).catch(() => []));
    return provCache.get(k);
  },
  recommend: async (type, id) => (await tmdb(`/${type}/${id}/recommendations`, {})).results.map(x => norm(x, type)),
};

// Gosto da pessoa (cadastro de gosto). Fica em private_profiles (só ela vê) e numa cópia local.
const TKEY = () => 'tutscine-taste-' + state.user?.id;
export const taste = {
  local: () => { try { return JSON.parse(localStorage.getItem(TKEY())); } catch { return null; } },
  get: async () => {
    try { const r = await sb.from('private_profiles').select('taste, gender').eq('id', state.user.id).maybeSingle(); if (!r.error && r.data?.gender) state.user.gender = r.data.gender; if (!r.error && r.data?.taste) return r.data.taste; } catch {}
    return taste.local();
  },
  save: async t => {
    try { localStorage.setItem(TKEY(), JSON.stringify(t)); } catch {}
    try { await sb.from('private_profiles').upsert({ id: state.user.id, taste: t }); } catch (e) { console.warn(e); }
  },
};
