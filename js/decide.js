// "Vamos assistir o quê?": perguntas e escolha das 8 opções da rodada.
import { state, movies } from './api.js';

const Q = {
  mood: { title: 'Qual é o clima de hoje?', options: [
    { v: 'rir', label: 'Dar risada', hint: 'comédia, coisa boba' },
    { v: 'emocionar', label: 'Se emocionar', hint: 'drama, romance' },
    { v: 'tensao', label: 'Ficar tenso', hint: 'suspense, terror, mistério' },
    { v: 'acao', label: 'Adrenalina', hint: 'ação, aventura, ficção' },
    { v: 'pensar', label: 'Pensar junto', hint: 'documentário, mistério, drama' },
    { v: 'tanto', label: 'Surpreenda a gente', hint: 'qualquer coisa boa' },
  ]},
  time: { title: 'Quanto tempo vocês têm?', options: [
    { v: 'curto', label: 'Pouco', hint: 'até 1h40' },
    { v: 'normal', label: 'Um filme normal', hint: 'até 2h20' },
    { v: 'livre', label: 'A noite toda', hint: 'sem limite' },
    { v: 'serie', label: 'Uns episódios', hint: 'série' },
  ]},
  weight: { title: 'Leve ou pesado?', options: [
    { v: 'leve', label: 'Bem leve', hint: 'nada de sofrer hoje' },
    { v: 'tanto', label: 'Tanto faz', hint: '' },
    { v: 'pesado', label: 'Pode vir pesado', hint: 'aguentamos' },
  ]},
  era: { title: 'De que época?', options: [
    { v: 'novo', label: 'Lançamentos', hint: 'dos últimos 3 anos' },
    { v: 'recente', label: 'Recente', hint: 'de 2010 para cá' },
    { v: 'classico', label: 'Clássico', hint: 'antes de 2000' },
    { v: 'tanto', label: 'Tanto faz', hint: '' },
  ]},
  origin: { title: 'Nacional ou gringo?', options: [
    { v: 'br', label: 'Nacional', hint: 'feito no Brasil' },
    { v: 'gringo', label: 'Gringo', hint: 'feito lá fora' },
    { v: 'tanto', label: 'Tanto faz', hint: '' },
  ]},
  acclaim: { title: 'Quão exigentes vocês estão?', options: [
    { v: 'top', label: 'Só aclamados', hint: 'nota alta da crítica e do público' },
    { v: 'bom', label: 'Bom já serve', hint: '' },
    { v: 'pipoca', label: 'Pipoca sem culpa', hint: 'pode ser bobinho' },
  ]},
  romance: { title: 'E o romance?', options: [
    { v: 'sim', label: 'Quero romance', hint: 'clima a dois' },
    { v: 'tanto', label: 'Tanto faz', hint: '' },
    { v: 'nao', label: 'Nada de romance', hint: 'hoje não' },
  ]},
  animation: { title: 'Animação vale?', options: [
    { v: 'sim', label: 'Vale', hint: 'desenho também é cinema' },
    { v: 'nao', label: 'Hoje não', hint: 'só live-action' },
  ]},
  caso: { title: 'Qual é o caso de hoje?', options: [
    { v: 'crime', label: 'Crime e investigação', hint: 'quem fez e como fez' },
    { v: 'real', label: 'Baseado em fatos', hint: 'documentário, história real' },
    { v: 'drama', label: 'Drama de gente grande', hint: 'diálogo afiado, poder, tribunal' },
    { v: 'tanto', label: 'Me apresente as provas', hint: 'qualquer coisa séria e boa' },
  ]},
  vibe: { title: 'Qual é a vibe?', options: [
    { v: 'rir', label: 'Rir à toa', hint: 'comédia sem compromisso' },
    { v: 'fofo', label: 'Coisa fofinha', hint: 'animação, família, romance' },
    { v: 'acao', label: 'Aventura leve', hint: 'pipoca boa' },
    { v: 'tanto', label: 'Tanto faz', hint: 'tô de buenas' },
  ]},
  source: { title: 'De onde vem a escolha?', options: [
    { v: 'lista', label: 'Da nossa lista', hint: 'o que já queríamos ver' },
    { v: 'mix', label: 'Misturar', hint: 'lista + novidades' },
    { v: 'novo', label: 'Algo novo', hint: 'descobrir juntos' },
  ]},
};

// Modos do "Vamos assistir o quê?"
export const MODES = [
  { id: 'kickinho', name: 'Modo Kickinho', hint: '4 perguntas, decisão rápida', ids: ['mood', 'time', 'weight', 'source'] },
  { id: 'cafezinho', name: 'Modo Cafezinho', hint: '6 perguntas, sem pressa', ids: ['mood', 'time', 'weight', 'era', 'origin', 'source'] },
  { id: 'pendulo', name: 'Modo Pêndulo', hint: '9 perguntas, escolha pensada', ids: ['mood', 'time', 'weight', 'era', 'origin', 'acclaim', 'romance', 'animation', 'source'] },
  { id: 'debuenas', name: 'Modo Tô de Buenas', hint: '3 perguntas, zero estresse', ids: ['vibe', 'time', 'source'], preset: { weight: 'leve', acclaim: 'bom' } },
  { id: 'advogada', name: 'Modo Advogada', hint: 'A verdade tem que ser dita. Só coisa séria e bem avaliada', ids: ['caso', 'time', 'origin', 'era', 'source'], preset: { weight: 'pesado', acclaim: 'top' } },
];
export const presetFor = mode => ({ ...(MODES.find(m => m.id === mode)?.preset || {}) });
export const questionsFor = mode => (MODES.find(m => m.id === mode) || MODES[0]).ids.map(id => ({ id, ...Q[id] }));

// Gêneros do TMDB (filmes e séries têm ids diferentes em alguns casos)
const G = {
  movie: { rir: [35], emocionar: [18, 10749], tensao: [53, 27, 9648], acao: [28, 12, 878], pensar: [99, 9648, 18], tanto: [], crime: [80, 9648], real: [99, 36], drama: [18], fofo: [16, 10751, 10749] },
  tv: { rir: [35], emocionar: [18], tensao: [9648, 80], acao: [10759, 10765], pensar: [99, 9648], tanto: [], crime: [80, 9648], real: [99], drama: [18], fofo: [16, 10751] },
};
const HEAVY = [27, 10752, 80, 53];
const LIGHT = [35, 16, 10751, 10749, 12];
const MAX = { curto: 100, normal: 140, livre: 999, serie: 999 };

export const key = t => `${t.media_type}:${t.tmdb_id}`;

const YEARS = { novo: [new Date().getFullYear() - 3, 9999], recente: [2010, 9999], classico: [0, 1999] };
const okYear = (t, a) => !YEARS[a.era] || !t.year || (t.year >= YEARS[a.era][0] && t.year <= YEARS[a.era][1]);
function score(t, a, type) {
  const g = G[type]?.[a.mood] || [];
  const ids = t.genre_ids || [];
  let s = 0;
  if (a.romance === 'sim' && ids.includes(10749)) s += 2;
  if (a.romance === 'nao' && ids.includes(10749)) s -= 4;
  if (a.animation === 'nao' && ids.includes(16)) s -= 5;
  if (!g.length || ids.some(i => g.includes(i))) s += 3; else s -= 2;
  if (a.weight === 'leve') s += ids.some(i => HEAVY.includes(i)) ? -3 : ids.some(i => LIGHT.includes(i)) ? 1 : 0;
  if (a.weight === 'pesado') s += ids.some(i => HEAVY.includes(i) || i === 18) ? 1 : 0;
  return s;
}

const isBR = t => t.original_language === 'pt' || (t.origin_country || []).includes('BR');
const okOrigin = (t, a) => a.origin === 'br' ? isBR(t) : a.origin === 'gringo' ? !isBR(t) : true;

// Sempre fecha 8 opções: começa respeitando todas as respostas e, se faltar,
// vai afrouxando um filtro de cada vez (do menos ao mais importante).
export async function buildCandidates(a, want = 8) {
  if (a.caso) a = { ...a, mood: a.caso };
  if (a.vibe) a = { ...a, mood: a.vibe };
  const type = a.time === 'serie' ? 'tv' : 'movie';
  const seen = new Set(state.entries.filter(e => e.user_id === state.user.id || state.members.some(m => m.id === e.user_id)).map(key).concat(state.shared.map(key)));
  const inList = new Set(state.watch.map(key));
  const out = [];
  const has = t => out.some(o => key(o) === key(t));
  const add = (t, from, relaxed) => { if (out.length < want && !has(t)) out.push({ ...pickT(t), from, relaxed: !!relaxed }); };

  // 1) Da lista: interesse dos dois + combinação com as respostas
  const listFor = strict => state.watch
    .filter(w => (a.time === 'serie' ? w.media_type === 'tv' : w.media_type === 'movie' || a.time === 'livre'))
    .filter(w => !strict || ((!w.runtime || w.media_type === 'tv' || w.runtime <= MAX[a.time]) && okYear(w, a) && okOrigin(w, a)))
    .map(w => {
      const lv = state.members.map(m => state.interest.find(i => i.watch_id === w.id && i.user_id === m.id)?.level ?? 2);
      return { t: w, s: score(w, a, w.media_type) + lv.reduce((x, y) => x + y, 0) + Math.random() };
    })
    .sort((x, y) => y.s - x.s).map(x => x.t);
  if (a.source !== 'novo') listFor(true).slice(0, a.source === 'lista' ? want : Math.ceil(want / 2)).forEach(t => add(t, 'lista'));

  // 2) Novidades do TMDB, sem repetir o que já viram ou já está na lista
  const g = G[type][a.mood];
  const without = [...(a.weight === 'leve' ? HEAVY : []), ...(a.animation === 'nao' ? [16] : []), ...(a.romance === 'nao' && type === 'movie' ? [10749] : [])];
  const yr = YEARS[a.era], dk = type === 'movie' ? 'primary_release_date' : 'first_air_date';
  const base = { sort_by: 'popularity.desc', 'vote_average.gte': a.acclaim === 'top' ? '7.6' : a.acclaim === 'pipoca' ? '5.8' : '6.8', 'vote_count.gte': a.origin === 'br' ? '30' : type === 'movie' ? '300' : '150' };
  if (g.length) base.with_genres = g.join('|');
  if (without.length) base.without_genres = without.join(',');
  if (a.origin === 'br') base.with_origin_country = 'BR';
  if (yr) { if (yr[0]) base[dk + '.gte'] = yr[0] + '-01-01'; if (yr[1] < 9999) base[dk + '.lte'] = yr[1] + '-12-31'; }
  if (type === 'movie' && a.time !== 'livre') base['with_runtime.lte'] = String(MAX[a.time]);

  const drop = (p, ...ks) => { const c = { ...p }; ks.forEach(k => delete c[k]); return c; };
  const steps = [
    { p: base, strict: true },
    { p: drop(base, dk + '.gte', dk + '.lte'), strict: false },                                   // esquece a época
    { p: { ...drop(base, dk + '.gte', dk + '.lte'), 'vote_average.gte': '6', 'vote_count.gte': '50' } }, // menos exigente
    { p: drop(base, dk + '.gte', dk + '.lte', 'with_genres', 'vote_average.gte') },                 // outro gênero
    { p: drop(base, dk + '.gte', dk + '.lte', 'with_genres', 'vote_average.gte', 'with_runtime.lte') }, // mais longo
    { p: { sort_by: 'popularity.desc', 'vote_count.gte': '100' } },                                // o que está em alta
  ];
  const fresh = (t, strict) => !seen.has(key(t)) && !inList.has(key(t)) && !has(t) && (!strict || (okYear(t, a) && okOrigin(t, a)));
  if (a.source !== 'lista' || out.length < want) {
    for (const [i, st] of steps.entries()) {
      if (out.length >= want) break;
      for (const page of i === 0 ? [1 + Math.floor(Math.random() * 3), 1] : [1, 2]) {
        if (out.length >= want) break;
        try {
          const res = (await movies.discover(type, { ...st.p, page: String(page) }))
            .filter(t => fresh(t, i === 0))
            .map(t => ({ t, s: score(t, a, type) + Math.random() * 2 })).sort((x, y) => y.s - x.s).map(x => x.t);
          res.forEach(t => add(t, 'novo', i > 0));
        } catch (e) { console.warn(e); }
      }
    }
  }
  // 3) Último recurso: itens da lista que não batem com tudo e o que está em alta
  if (out.length < want) listFor(false).forEach(t => add(t, 'lista', true));
  if (out.length < want) { try { (await movies.trending()).filter(t => t.media_type === type && !seen.has(key(t))).forEach(t => add(t, 'novo', true)); } catch (e) { console.warn(e); } }
  return out.slice(0, want);
}

const pickT = t => ({ tmdb_id: t.tmdb_id, media_type: t.media_type, title: t.title, year: t.year, poster_path: t.poster_path, genre_ids: t.genre_ids || [], runtime: t.runtime || null, vote: t.vote || 0, overview: (t.overview || '').slice(0, 280) });

// Itens que os dois aprovaram, na ordem das cartas
export function matches(session, votes, members) {
  if (!session || !members.length) return []; // sozinho: o primeiro sim já é o escolhido
  return session.candidates.filter(c =>
    members.every(m => votes.some(v => v.user_id === m.id && v.item_key === key(c) && v.vote)));
}
