// Modo prévia: imita o Supabase e o TMDB com dados de exemplo, guardados só neste aparelho.
// Serve para ver o visual e o fluxo antes de criar as contas. Some sozinho quando o config.js é preenchido.
import { state, emit, hooks, auth, couples, profile, entries, shared, watch, decide, movies, friends, pushActivity, taste, alerts, social, myList } from './api.js';

const T = 'u-tulio', I = 'u-isadora', L = 'u-lucas', M = 'u-marina';
const KEY = 'tutscine-demo-v4';
const uid = () => Math.random().toString(36).slice(2, 10);
const today = (d = 0) => { const x = new Date(); x.setDate(x.getDate() - d); return `${x.getFullYear()}-${String(x.getMonth() + 1).padStart(2, '0')}-${String(x.getDate()).padStart(2, '0')}`; };

const SEASONS = { 21: 4, 22: 2, 23: 3, 24: 3, 25: 3, 26: 2, 27: 4, 28: 2, 29: 5, 30: 9, 31: 10, 32: 4, 33: 2 };
// Catálogo de exemplo (sinopses curtas escritas para a prévia)
const C = [
  [1, 'movie', 'Questão de Tempo', 2013, [10749, 18, 14], 123, 'Um rapaz descobre que pode voltar no tempo e usa isso para acertar no amor e na família.'],
  [2, 'movie', 'Parasita', 2019, [35, 53, 18], 133, 'Uma família pobre se infiltra, um a um, na casa de uma família rica.'],
  [3, 'movie', 'Divertida Mente 2', 2024, [16, 10751, 35], 96, 'As emoções de Riley ganham companhia nova quando a adolescência chega.'],
  [4, 'movie', 'Duna: Parte Dois', 2024, [878, 12], 166, 'Paul se une aos Fremen no deserto enquanto a guerra pelo planeta cresce.'],
  [5, 'movie', 'Tudo em Todo Lugar ao Mesmo Tempo', 2022, [28, 12, 878, 35], 139, 'Uma dona de lavanderia precisa salvar o multiverso no meio de uma auditoria.'],
  [6, 'movie', 'La La Land', 2016, [35, 18, 10749], 128, 'Uma atriz e um pianista se apaixonam enquanto perseguem seus sonhos em Los Angeles.'],
  [7, 'movie', 'Corra!', 2017, [9648, 53, 27], 104, 'Um fim de semana na casa dos pais da namorada fica cada vez mais estranho.'],
  [8, 'movie', 'Ainda Estou Aqui', 2024, [18], 137, 'Uma mãe reconstrói a família depois que o marido é levado pela ditadura.'],
  [9, 'movie', 'Barbie', 2023, [35, 12], 114, 'Barbie sai da Barbielândia e descobre o mundo real.'],
  [10, 'movie', 'Oppenheimer', 2023, [18, 36], 180, 'A história do físico por trás da bomba atômica.'],
  [11, 'movie', 'Interestelar', 2014, [12, 18, 878], 169, 'Exploradores atravessam um buraco de minhoca para salvar a humanidade.'],
  [12, 'movie', 'Vidas Passadas', 2023, [18, 10749], 106, 'Dois amigos de infância se reencontram depois de 20 anos.'],
  [13, 'movie', 'Bacurau', 2019, [878, 53, 28], 131, 'Um povoado do sertão some do mapa e passa a ser caçado.'],
  [14, 'movie', 'O Auto da Compadecida', 2000, [35, 12], 104, 'João Grilo e Chicó aprontam pelo sertão até o julgamento final.'],
  [15, 'movie', 'Pobres Criaturas', 2023, [878, 10749, 35], 141, 'Uma jovem trazida de volta à vida sai para descobrir o mundo.'],
  [16, 'movie', 'Entre Facas e Segredos', 2019, [35, 80, 9648], 130, 'Um detetive investiga a morte de um escritor rico e sua família suspeita.'],
  [17, 'movie', 'Meu Malvado Favorito 4', 2024, [16, 10751, 35], 94, 'Gru e família fogem de um novo vilão com a ajuda dos minions.'],
  [18, 'movie', 'Um Lugar Silencioso', 2018, [27, 18, 878], 90, 'Uma família sobrevive em silêncio total para não atrair criaturas.'],
  [19, 'movie', 'Como Eu Era Antes de Você', 2016, [18, 10749], 110, 'Uma cuidadora muda a vida de um homem que perdeu os movimentos.'],
  [20, 'movie', 'Top Gun: Maverick', 2022, [28, 18], 131, 'Maverick volta para treinar uma nova turma de pilotos.'],
  [21, 'tv', 'O Urso', 2022, [35, 18], 30, 'Um chef de alta gastronomia assume a lanchonete da família em Chicago.'],
  [22, 'tv', 'Round 6', 2021, [10759, 9648, 18], 55, 'Endividados disputam jogos infantis mortais por um prêmio enorme.'],
  [23, 'tv', 'Dark', 2017, [80, 18, 9648, 10765], 55, 'O sumiço de crianças revela segredos que atravessam gerações numa cidade alemã.'],
  [24, 'tv', 'Ted Lasso', 2020, [35, 18], 32, 'Um técnico de futebol americano vai treinar um time inglês de futebol.'],
  [25, 'tv', 'Bridgerton', 2020, [18], 60, 'Romances e fofocas na alta sociedade de Londres.'],
  [26, 'tv', 'Wandinha', 2022, [35, 80, 10765], 50, 'Wandinha Addams investiga mistérios na escola Nunca Mais.'],
  [27, 'tv', 'Stranger Things', 2016, [18, 10765, 9648], 50, 'Amigos de uma cidadezinha enfrentam criaturas de outra dimensão.'],
  [28, 'tv', 'Cidade Invisível', 2021, [10765, 18, 9648], 40, 'Um policial descobre criaturas do folclore brasileiro escondidas no Rio.'],
  [29, 'tv', 'Sintonia', 2019, [18, 80], 45, 'Três amigos da quebrada seguem caminhos diferentes em São Paulo.'],
  [30, 'tv', 'The Office', 2005, [35], 22, 'O dia a dia constrangedor de um escritório de papel.'],
  [31, 'tv', 'Friends', 1994, [35], 22, 'Seis amigos, um café e muita confusão em Nova York.'],
  [32, 'tv', 'Succession', 2018, [18], 60, 'Uma família bilionária briga pelo controle do império.'],
  [33, 'tv', 'Arcane', 2021, [16, 10765, 10759], 40, 'Duas irmãs em lados opostos de uma cidade em guerra.'],
].map(([id, type, title, year, g, rt, ov]) => ({
  tmdb_id: id, media_type: type, title, original: '', year, poster_path: null, backdrop_path: null,
  overview: ov, genre_ids: g, vote: 7.5, runtime: rt, original_language: [8, 13, 14, 28, 29].includes(id) ? 'pt' : 'en',
  ...(type === 'tv' ? { seasons: SEASONS[id], season_list: Array.from({ length: SEASONS[id] }, (_, n) => ({ n: n + 1, eps: [8, 10, 9, 10][n % 4], year: year + n })) } : {}),
}));
const byId = (type, id) => C.find(c => c.media_type === type && c.tmdb_id === id);
const ref = (id, type = 'movie') => { const c = byId(type, id); return { tmdb_id: c.tmdb_id, media_type: c.media_type, title: c.title, poster_path: null, year: c.year }; };

function seed(meName = 'Túlio', partnerName = 'Isadora', coupleName) {
  const E = (user, id, rating, comment, tags, together, d, type, extra = {}) => ({ id: uid(), user_id: user, ...ref(id, type), rating, comment, tags, together, private: false, season_ratings: {}, progress: null, watched_on: today(d), created_at: new Date().toISOString(), ...extra });
  return {
    couple: { id: 'c1', name: coupleName || `${meName} + ${partnerName}`, tagline: 'Neurônios compartidos, pipoca dividida.', color: '#0abab5', art: 'calangos', since: null, invite_code: 'T8TUTS', plan: 'free' },
    members: [{ id: T, display_name: meName, color: '#0abab5', created_at: new Date(Date.now() - 88 * 864e5).toISOString() }, { id: I, display_name: partnerName, color: '#e0913f', created_at: new Date(Date.now() - 80 * 864e5).toISOString() }],
    entries: [
      E(T, 1, 9.5, 'Chorei no final e não tenho vergonha. O pai e o filho na praia acabaram comigo.', ['chorei', 'romance bom'], true, 3),
      E(I, 1, 10, 'Meu filme favorito da vida. Assistiria toda semana.', ['obra-prima', 'chorei'], true, 3),
      E(T, 2, 9, 'Muda de gênero três vezes e funciona todas.', ['plot twist', 'tenso'], true, 12),
      E(I, 2, 8, 'Muito bom, mas fiquei nervosa o filme inteiro.', ['tenso'], true, 12),
      E(T, 8, 9, 'Fernanda Torres absurda. Saí do cinema calado.', ['brasileiro', 'pesado'], true, 30),
      E(I, 8, 9.5, 'Precisei de um café depois para me recuperar.', ['chorei', 'brasileiro'], true, 30),
      E(T, 4, 8.5, 'Som e imagem de outro planeta. Literalmente.', ['visual absurdo'], false, 20),
      E(T, 14, 10, 'Não sei, só sei que foi assim.', ['brasileiro', 'rever'], false, 60),
      E(I, 6, 7, 'A trilha é linda, o final me deixou com raiva.', ['trilha sonora'], false, 45),
      E(I, 3, 8.5, 'A Ansiedade sou eu.', ['fofo', 'neurônios compartidos'], false, 8),
      E(T, 21, 8.5, 'Episódio 7 da primeira temporada é cinema.', ['tenso', 'comida'], false, 15, 'tv', { season_ratings: { 1: 9, 2: 9.5, 3: 7 }, progress: { season: 3, episode: 6, status: 'watching' } }),
      E(I, 21, 8, 'A segunda temporada é a melhor coisa da TV.', ['comida'], false, 18, 'tv', { season_ratings: { 1: 7.5, 2: 9 }, progress: { season: 2, episode: 10, status: 'done' } }),
      E(I, 16, 8.5, 'Adivinhei o culpado. Mentira, não adivinhei.', ['plot twist'], true, 1),
      E(T, 13, 6, 'Esse eu vi sozinho, deixa quieto.', ['brasileiro'], false, 40, 'movie', { private: true }),
      E(L, 20, 9, 'Assisti três vezes no cinema.', ['adrenalina'], false, 5),
      E(L, 11, 10, 'Chorei com a estante.', ['chorei'], false, 50),
      E(L, 9, 7, 'Divertido, mas esperava mais.', [], false, 70),
      E(M, 25, 8, 'Guilty pleasure total.', ['romance bom'], false, 9, 'tv', { season_ratings: { 1: 8, 2: 7 }, progress: { season: 3, episode: 2, status: 'watching' } }),
    ],
    friends: [{ id: L, display_name: 'Lucas', color: '#7c6cf0', status: 'accepted', incoming: false }, { id: M, display_name: 'Marina', color: '#d9577a', status: 'pending', incoming: true }],
    activity: [
      { id: uid(), couple_id: 'c1', actor: I, kind: 'entry', payload: { title: 'Entre Facas e Segredos', rating: 8.5 }, created_at: new Date(Date.now() - 3600e3).toISOString() },
      { id: uid(), couple_id: 'c1', actor: I, kind: 'watch', payload: { title: 'Como Eu Era Antes de Você' }, created_at: new Date(Date.now() - 26 * 3600e3).toISOString() },
      { id: uid(), couple_id: 'c1', actor: I, kind: 'shared', payload: { title: 'Questão de Tempo', rating: 10 }, created_at: new Date(Date.now() - 3 * 864e5).toISOString() },
    ],
    shared: [
      { id: uid(), couple_id: 'c1', ...ref(1), rating: 10, comment: 'O nosso filme. Vamos rever todo ano.', tags: ['nosso filme', 'chorei'], watched_on: today(3) },
      { id: uid(), couple_id: 'c1', ...ref(2), rating: 8.5, comment: 'Discutimos por uma hora depois. Neurônios compartidos no talo.', tags: ['neurônios compartidos', 'plot twist'], watched_on: today(12) },
    ],
    watch: [
      [12, 'movie', T, 'Dizem que é lindo e triste.'], [5, 'movie', I, ''], [23, 'tv', T, 'Precisa de atenção total.'],
      [16, 'movie', I, ''], [7, 'movie', T, ''], [24, 'tv', I, 'Para dias tristes.'], [11, 'movie', T, 'Na maior tela possível.'], [19, 'movie', I, ''],
    ].map(([id, type, by, note], n) => { const c = byId(type, id); return { id: 'w' + id, couple_id: 'c1', ...ref(id, type), runtime: c.runtime, genre_ids: c.genre_ids, note, suggested_by: by, created_at: new Date(Date.now() - n * 864e5).toISOString() }; }),
    interest: [['w12', T, 2], ['w12', I, 3], ['w5', T, 3], ['w5', I, 2], ['w23', T, 3], ['w23', I, 1], ['w16', I, 3], ['w16', T, 2], ['w7', T, 3], ['w24', I, 3], ['w24', T, 2], ['w11', T, 3], ['w11', I, 2], ['w19', I, 3]]
      .map(([watch_id, user_id, level]) => ({ watch_id, couple_id: 'c1', user_id, level })),
    session: null, votes: [], me: T, onboarded: true, seen: 0,
  };
}

// Sozinho: só o meu diário, a minha lista e os amigos
function seedSolo(meName = 'Túlio', keep) {
  const d = seed(meName, 'Isadora');
  d.members = [d.members[0]];
  d.entries = d.entries.filter(e => e.user_id !== I).map(e => e.user_id === T ? { ...e, together: false } : e);
  if (keep) d.entries = d.entries.filter(e => e.user_id !== T).concat(keep);
  d.shared = []; d.activity = [];
  d.watch = d.watch.filter(w => w.suggested_by === T);
  d.interest = d.interest.filter(x => x.user_id === T && d.watch.some(w => w.id === x.watch_id));
  d.couple = { id: 'c1', name: meName, tagline: '', color: '#0abab5', art: 'rolos', since: null, invite_code: 'T8TUTS', plan: 'free' };
  d.myName = meName;
  return d;
}

let db;
function load() { try { db = JSON.parse(localStorage.getItem(KEY)); } catch { db = null; } if (!db) db = { onboarded: false, step: 'account' }; }
function save() { try { localStorage.setItem(KEY, JSON.stringify(db)); } catch { } }
// Na prévia, o Lucas já mandou uma indicação para você
function seedSocial() {
  if (db.indications || !db.me) return;
  db.indications = [{ id: 'ind-1', from_user: L, to_user: db.me, tmdb_id: 3, media_type: 'movie', title: 'Divertida Mente 2', poster_path: null, year: 2024, note: 'Se não chorar, devolvo teu dinheiro.', status: 'nova', verdict: null, created_at: new Date(Date.now() - 36e5).toISOString() }];
  db.reactions = []; db.duels = [];
}
const notifyMe = (actor, kind, payload) => { const a = { id: uid(), couple_id: 'c1', actor, kind, payload: { ...payload, for: db.me }, created_at: new Date().toISOString() }; db.activity.unshift(a); sync(); pushActivity(a); };
// Sem par, a lista do espaço solo é a lista pessoal (como no banco depois do update-listas)
function seedList() {
  if (!db.me || db.myList) return;
  const solo = (db.members || []).length < 2;
  db.myList = solo ? (db.watch || []).map(w => ({ ...w, user_id: db.me, level: (db.interest || []).find(x => x.watch_id === w.id && x.user_id === db.me)?.level || 2 })) : [];
  if (solo) { db.watch = []; db.interest = []; }
}
function sync() {
  seedList();
  seedSocial();
  save();
  state.user = { id: db.me, email: 'previa@tutscine', gender: db.gender || null };
  // Imita as regras do banco: vejo o meu, o do par e o dos amigos aceitos, menos o "só pra mim"
  const fr = (db.friends || []).filter(f => f.status === 'accepted').map(f => f.id);
  const visible = e => e.user_id === db.me || (!e.private && ((db.members || []).some(m => m.id === e.user_id) || fr.includes(e.user_id)));
  Object.assign(state, { couple: db.couple, members: db.members || [], friends: db.friends || [], activity: db.activity || [], entries: (db.entries || []).filter(visible).sort((a, b) => String(b.watched_on || '').localeCompare(String(a.watched_on || ''))), shared: db.shared || [], watch: db.watch || [], interest: db.interest || [], session: db.session, votes: db.votes || [], alerts: (db.alerts || []).filter(a => a.user_id === db.me),
    personalOK: true, myList: db.myList || [], listMatches: (db.members || []).length > 1 ? (db.myList || []).filter(x => x.tmdb_id % 3 === 0) : [],
    social: true, indications: (db.indications || []).filter(x => x.from_user === db.me || x.to_user === db.me), reactions: db.reactions || [],
    duels: (db.duels || []).filter(d => d.a === db.me || d.b === db.me).map(d => ({ ...d, ra: d.a_done && d.b_done || d.a === db.me ? d.ra : {}, rb: d.a_done && d.b_done || d.b === db.me ? d.rb : {} })) });
  emit();
}
const wait = (ms = 120) => new Promise(r => setTimeout(r, ms));
const partner = () => db.me === T ? I : T;

export function installDemo() {
  load();
  hooks.loadCouple = async () => { sync(); return db.couple; };
  hooks.refresh = async () => sync();

  auth.session = async () => ({ user: { id: db.me, email: 'previa@tutscine' } });
  auth.signOut = async () => { localStorage.removeItem(KEY); location.reload(); };
  auth.onChange = () => {};
  auth.hasRecovery = async () => !!db.recovery;
  auth.recoveryCode = async () => { db.recovery = true; save(); return 'TUTS-8K2M-9QXD-4HPA'; };
  auth.resetWithCode = async (e, c) => (c.replace(/[^a-z0-9]/gi, '').toUpperCase() === 'TUTS8K2M9QXD4HPA' ? 'ok' : 'invalid');

  couples.rename = async name => { db.couple.name = name; sync(); };
  couples.update = async p => { Object.assign(db.couple, p); sync(); };
  profile.update = async p => { Object.assign(db.members.find(m => m.id === db.me), p); sync(); };

  entries.save = async (t, f) => {
    await wait();
    const i = db.entries.findIndex(e => e.user_id === db.me && e.media_type === t.media_type && e.tmdb_id === t.tmdb_id);
    const row = { ...(db.entries[i] || { id: uid(), user_id: db.me, private: false, season_ratings: {}, progress: null, created_at: new Date().toISOString() }), tmdb_id: t.tmdb_id, media_type: t.media_type, title: t.title, poster_path: null, year: t.year, ...f };
    if (i >= 0) db.entries[i] = row; else db.entries.push(row);
    if (row.rating != null && !row.private) (db.indications || []).filter(x => x.to_user === db.me && x.tmdb_id === row.tmdb_id && x.media_type === row.media_type && x.verdict == null && x.status !== 'doido').forEach(x => { x.verdict = row.rating; if (x.status === 'nova') x.status = 'bora'; });
    sync();
  };
  entries.remove = async id => { db.entries = db.entries.filter(e => e.id !== id); sync(); };
  entries.mine = async () => db.entries.filter(e => e.user_id === db.me);

  friends.add = async code => {
    await wait(300);
    if (!code.trim()) throw new Error('invalid_code');
    const m = db.friends.find(f => f.incoming && f.status === 'pending' && code.toUpperCase().includes('MARI'));
    if (m) { m.status = 'accepted'; sync(); return m; }
    const f = { id: 'u-' + uid(), display_name: 'Rafa', color: '#3f9b5a', status: 'accepted', incoming: false };
    db.friends.push(f);
    db.entries.push({ id: uid(), user_id: f.id, ...ref(6), rating: 9, comment: 'Saí cantando.', tags: ['trilha sonora'], together: false, private: false, season_ratings: {}, progress: null, watched_on: today(4), created_at: new Date().toISOString() });
    sync(); return f;
  };
  friends.accept = async id => { const f = db.friends.find(x => x.id === id); if (f) f.status = 'accepted'; sync(); };
  friends.remove = async id => { db.friends = db.friends.filter(f => f.id !== id); sync(); };
  // "Você me ama?": na prévia, o par responde sozinho depois de uns segundos
  couples.love = async p => {
    const a = { id: uid(), couple_id: 'c1', actor: db.me, kind: 'love', payload: p, created_at: new Date().toISOString() };
    db.activity.unshift(a); sync();
    const other = db.members.find(m => m.id !== db.me);
    if (p.q === 'ask' && other) setTimeout(() => {
      const r = { id: uid(), couple_id: 'c1', actor: other.id, kind: 'love', payload: { q: 'answer', text: 'Mais que pipoca com manteiga' }, created_at: new Date().toISOString() };
      db.activity.unshift(r); sync(); pushActivity(r);
    }, 2500);
  };
  // Brincadeiras entre amigos: na prévia, o amigo responde sozinho
  myList.add = async (t, level = 2, note = '') => { db.myList = db.myList.filter(x => !(x.tmdb_id === t.tmdb_id && x.media_type === t.media_type)); db.myList.unshift({ id: uid(), user_id: db.me, tmdb_id: t.tmdb_id, media_type: t.media_type, title: t.title, poster_path: null, year: t.year, runtime: t.runtime || null, genre_ids: t.genre_ids || [], note, level, created_at: new Date().toISOString() }); sync(); };
  myList.level = async (id, level) => { const x = db.myList.find(i => i.id === id); if (x) x.level = level; sync(); };
  myList.remove = async id => { db.myList = db.myList.filter(i => i.id !== id); sync(); };
  social.indicate = async (to, t, note) => {
    const x = { id: uid(), from_user: db.me, to_user: to, tmdb_id: t.tmdb_id, media_type: t.media_type, title: t.title, poster_path: null, year: t.year, note, status: 'nova', verdict: null, created_at: new Date().toISOString() };
    db.indications.unshift(x); sync();
    setTimeout(() => { x.status = 'bora'; notifyMe(to, 'indica_resp', { title: x.title, status: 'bora' }); }, 2500);
    setTimeout(() => { x.verdict = 9; notifyMe(to, 'veredito', { title: x.title, rating: 9 }); }, 6000);
  };
  social.answer = async (id, status) => {
    const x = db.indications.find(i => i.id === id); if (!x) return;
    x.status = status;
    const e = db.entries.find(e => e.user_id === db.me && e.tmdb_id === x.tmdb_id && e.media_type === x.media_type && e.rating != null);
    if (status === 'conoco' && e) x.verdict = e.rating;
    sync();
  };
  social.dismiss = async id => { db.indications = db.indications.filter(i => i.id !== id); sync(); };
  social.react = async (entry_id, sticker) => { db.reactions = db.reactions.filter(r => !(r.entry_id === entry_id && r.user_id === db.me)); if (sticker) db.reactions.push({ entry_id, user_id: db.me, sticker, created_at: new Date().toISOString() }); sync(); };
  social.duel = async (b, items) => {
    const d = { id: uid(), a: db.me, b, items, ra: {}, rb: {}, a_done: false, b_done: false, created_at: new Date().toISOString() };
    db.duels.unshift(d); sync();
    setTimeout(() => { items.forEach((t, i) => d.rb[`${t.media_type}:${t.tmdb_id}`] = i % 4 === 3 ? null : [9, 7, 4, 8, 6, 10, 5][i % 7]); d.b_done = true; sync(); if (d.a_done) notifyMe(b, 'duelo_fim', { id: d.id }); }, 3000);
  };
  social.duelRate = async (id, ratings) => { const d = db.duels.find(x => x.id === id); if (!d) return; if (d.a === db.me) { d.ra = ratings; d.a_done = true; } else { d.rb = ratings; d.b_done = true; } sync(); };
  couples.leave = async () => {
    const name = db.members.find(m => m.id === db.me)?.display_name;
    const keep = db.entries.filter(e => e.user_id === db.me).map(e => ({ ...e, user_id: T, together: false }));
    db = seedSolo(name, keep); sync();
  };

  shared.save = async (t, f) => {
    await wait();
    const i = db.shared.findIndex(e => e.media_type === t.media_type && e.tmdb_id === t.tmdb_id);
    const row = { ...(db.shared[i] || { id: uid(), couple_id: 'c1' }), tmdb_id: t.tmdb_id, media_type: t.media_type, title: t.title, poster_path: null, year: t.year, ...f };
    if (i >= 0) db.shared[i] = row; else db.shared.push(row);
    sync();
  };

  watch.add = async (t, level = 2, note = '') => {
    let row = db.watch.find(w => w.media_type === t.media_type && w.tmdb_id === t.tmdb_id);
    if (!row) { row = { id: uid(), couple_id: 'c1', tmdb_id: t.tmdb_id, media_type: t.media_type, title: t.title, poster_path: null, year: t.year, runtime: t.runtime, genre_ids: t.genre_ids || [], note, suggested_by: db.me, created_at: new Date().toISOString() }; db.watch.unshift(row); }
    await watch.interest(row.id, level);
    return row;
  };
  watch.interest = async (watch_id, level) => {
    db.interest = db.interest.filter(x => !(x.watch_id === watch_id && x.user_id === db.me));
    db.interest.push({ watch_id, couple_id: 'c1', user_id: db.me, level });
    sync();
  };
  watch.remove = async id => { db.watch = db.watch.filter(w => w.id !== id); db.interest = db.interest.filter(x => x.watch_id !== id); sync(); };

  // Na prévia, a outra pessoa "vota" sozinha alguns segundos depois, para dar para ver o match
  decide.start = async (answers, candidates) => {
    db.session = { id: uid(), couple_id: 'c1', created_by: db.me, answers, candidates, status: 'open', chosen: null, created_at: new Date().toISOString() };
    db.votes = [];
    const p = partner(), s = db.session.id;
    if (p) candidates.forEach((c, n) => setTimeout(() => {
      if (!db.session || db.session.id !== s) return;
      db.votes.push({ session_id: s, couple_id: 'c1', user_id: p, item_key: `${c.media_type}:${c.tmdb_id}`, vote: n % 3 !== 1 });
      sync();
      if (n === candidates.length - 1) {
        const a = { id: uid(), couple_id: 'c1', actor: p, kind: 'voted', payload: {}, created_at: new Date().toISOString() };
        db.activity.unshift(a); sync(); pushActivity(a);
      }
    }, 1500 + n * 900));
    sync();
    return db.session;
  };
  decide.vote = async (item_key, vote) => {
    db.votes = db.votes.filter(v => !(v.user_id === db.me && v.item_key === item_key));
    db.votes.push({ session_id: db.session.id, couple_id: 'c1', user_id: db.me, item_key, vote });
    sync();
  };
  alerts.add = async t => { db.alerts = (db.alerts || []).filter(a => !(a.tmdb_id === t.tmdb_id && a.media_type === t.media_type)); db.alerts.push({ user_id: db.me, tmdb_id: t.tmdb_id, media_type: t.media_type, title: t.title, poster_path: null, created_at: new Date().toISOString(), notified_at: null, providers: null }); sync(); };
  alerts.remove = async t => { db.alerts = (db.alerts || []).filter(a => !(a.tmdb_id === t.tmdb_id && a.media_type === t.media_type)); sync(); };
  alerts.arrived = async (t, providers) => { const a = (db.alerts || []).find(a => a.tmdb_id === t.tmdb_id && a.media_type === t.media_type); if (a) Object.assign(a, { notified_at: new Date().toISOString(), providers }); sync(); };
  alerts.checked = async () => {};
  decide.unvote = async item_key => { db.votes = db.votes.filter(v => !(v.user_id === db.me && v.item_key === item_key)); sync(); };
  decide.finish = async (status, chosen) => { Object.assign(db.session, { status, chosen }); sync(); };

  movies.search = async q => { await wait(200); const s = q.toLowerCase(); return C.filter(c => c.title.toLowerCase().includes(s)); };
  movies.details = async (type, id) => ({ ...byId(type, id), genres: [], providers: id % 4 === 0 ? [] : ['Netflix', 'Prime Video', 'Max', 'Disney+'].filter((_, n) => (id + n) % 3 === 0) });
  movies.discover = async (type, p) => {
    await wait(300);
    const g = (p.with_genres || '').split('|').filter(Boolean).map(Number);
    const no = (p.without_genres || '').split(',').filter(Boolean).map(Number);
    if (p.with_origin_country === 'BR') return C.filter(c => c.media_type === type && c.original_language === 'pt');
    return C.filter(c => c.media_type === type && (!g.length || c.genre_ids.some(x => g.includes(x))) && !c.genre_ids.some(x => no.includes(x))
      && (!p['with_runtime.lte'] || c.runtime <= +p['with_runtime.lte']));
  };
  movies.trending = async () => C.slice(0, 12);
  movies.providers = async (type, id) => (await movies.details(type, id)).providers;
  movies.recommend = async (type, id) => { await wait(150); const it = byId(type, id); const g = it?.genre_ids || []; return C.filter(c => c.tmdb_id !== id && c.genre_ids.some(x => g.includes(x))); };
  taste.get = async () => taste.local();
  taste.save = async t => { try { localStorage.setItem('tutscine-taste-' + db.me, JSON.stringify(t)); } catch {} };

  // Só na prévia: criar conta e conectar o casal sem servidor
  return {
    stage: () => db.onboarded ? 'done' : db.step,
    signUp: (name, gender) => { db = seedSolo(name || 'Você'); db.gender = gender || null; save(); },
    createCouple: name => { db.coupleName = name; db.step = 'invite'; save(); return 'T8TUTS'; },
    partnerJoins: name => { const mine = db.entries.filter(e => e.user_id === T); const fr = db.friends; const w = db.watch, it = db.interest; const d = seed(db.myName, name || 'Isadora'); d.entries = d.entries.filter(e => e.user_id !== T || e.together).concat(mine.filter(e => !d.entries.some(x => x.user_id === T && x.tmdb_id === e.tmdb_id && x.media_type === e.media_type))); d.friends = fr; d.myName = db.myName; d.recovery = db.recovery; d.myList = db.myList; d.watch = w.concat(d.watch.filter(x => !w.some(y => y.tmdb_id === x.tmdb_id))); d.interest = it.concat(d.interest.filter(x => !it.some(y => y.watch_id === x.watch_id && y.user_id === x.user_id))); db = d; sync(); },
    joinCouple: function () { this.partnerJoins('Isadora'); },
    myCode: () => 'TUTS88',
    myName: () => db.myName,
    switchTo: () => { db.me = partner(); sync(); },
    reset: () => { localStorage.removeItem(KEY); location.reload(); },
  };
}
