// "Vamos assistir o quê?": perguntas e escolha das 8 opções da rodada.
import { state, movies } from './api.js';

export const QUESTIONS = [
  { id: 'mood', title: 'Qual é o clima de hoje?', options: [
    { v: 'rir', label: 'Dar risada', hint: 'comédia, coisa boba' },
    { v: 'emocionar', label: 'Se emocionar', hint: 'drama, romance' },
    { v: 'tensao', label: 'Ficar tenso', hint: 'suspense, terror, mistério' },
    { v: 'acao', label: 'Adrenalina', hint: 'ação, aventura, ficção' },
    { v: 'pensar', label: 'Pensar junto', hint: 'documentário, mistério, drama' },
    { v: 'tanto', label: 'Surpreenda a gente', hint: 'qualquer coisa boa' },
  ]},
  { id: 'time', title: 'Quanto tempo vocês têm?', options: [
    { v: 'curto', label: 'Pouco', hint: 'até 1h40' },
    { v: 'normal', label: 'Um filme normal', hint: 'até 2h20' },
    { v: 'livre', label: 'A noite toda', hint: 'sem limite' },
    { v: 'serie', label: 'Uns episódios', hint: 'série' },
  ]},
  { id: 'weight', title: 'Leve ou pesado?', options: [
    { v: 'leve', label: 'Bem leve', hint: 'nada de sofrer hoje' },
    { v: 'tanto', label: 'Tanto faz', hint: '' },
    { v: 'pesado', label: 'Pode vir pesado', hint: 'aguentamos' },
  ]},
  { id: 'source', title: 'De onde vem a escolha?', options: [
    { v: 'lista', label: 'Da nossa lista', hint: 'o que já queríamos ver' },
    { v: 'mix', label: 'Misturar', hint: 'lista + novidades' },
    { v: 'novo', label: 'Algo novo', hint: 'descobrir juntos' },
  ]},
];

// Gêneros do TMDB (filmes e séries têm ids diferentes em alguns casos)
const G = {
  movie: { rir: [35], emocionar: [18, 10749], tensao: [53, 27, 9648], acao: [28, 12, 878], pensar: [99, 9648, 18], tanto: [] },
  tv: { rir: [35], emocionar: [18], tensao: [9648, 80], acao: [10759, 10765], pensar: [99, 9648], tanto: [] },
};
const HEAVY = [27, 10752, 80, 53];
const LIGHT = [35, 16, 10751, 10749, 12];
const MAX = { curto: 100, normal: 140, livre: 999, serie: 999 };

export const key = t => `${t.media_type}:${t.tmdb_id}`;

function score(t, a, type) {
  const g = G[type]?.[a.mood] || [];
  const ids = t.genre_ids || [];
  let s = 0;
  if (!g.length || ids.some(i => g.includes(i))) s += 3; else s -= 2;
  if (a.weight === 'leve') s += ids.some(i => HEAVY.includes(i)) ? -3 : ids.some(i => LIGHT.includes(i)) ? 1 : 0;
  if (a.weight === 'pesado') s += ids.some(i => HEAVY.includes(i) || i === 18) ? 1 : 0;
  return s;
}

export async function buildCandidates(a) {
  const type = a.time === 'serie' ? 'tv' : 'movie';
  const seen = new Set(state.entries.map(key).concat(state.shared.map(key)));
  const out = [];

  // 1) Da lista: interesse dos dois + combinação com as respostas
  if (a.source !== 'novo') {
    const list = state.watch
      .filter(w => (a.time === 'serie' ? w.media_type === 'tv' : w.media_type === 'movie' || a.time === 'livre'))
      .filter(w => !w.runtime || w.media_type === 'tv' || w.runtime <= MAX[a.time])
      .map(w => {
        const lv = state.members.map(m => state.interest.find(i => i.watch_id === w.id && i.user_id === m.id)?.level ?? 2);
        return { t: w, s: score(w, a, w.media_type) + lv.reduce((x, y) => x + y, 0) + Math.random() };
      })
      .sort((x, y) => y.s - x.s);
    const take = a.source === 'lista' ? 8 : 4;
    list.slice(0, take).forEach(({ t }) => out.push({ ...pickT(t), from: 'lista' }));
  }

  // 2) Novidades do TMDB, sem repetir o que já viram ou já está na lista
  if (a.source !== 'lista' || out.length < 3) {
    const g = G[type][a.mood];
    const params = {
      sort_by: 'popularity.desc',
      'vote_average.gte': '6.8',
      'vote_count.gte': type === 'movie' ? '400' : '200',
      page: String(1 + Math.floor(Math.random() * 4)),
    };
    if (g.length) params.with_genres = g.join('|');
    if (a.weight === 'leve') params.without_genres = HEAVY.join(',');
    if (type === 'movie' && a.time !== 'livre') params['with_runtime.lte'] = String(MAX[a.time]);
    const inList = new Set(state.watch.map(key));
    const fill = async p => {
      const res = (await movies.discover(type, p))
        .filter(t => !seen.has(key(t)) && !inList.has(key(t)) && !out.some(o => key(o) === key(t)))
        .sort(() => Math.random() - 0.5);
      for (const t of res) { if (out.length >= 8) break; out.push({ ...pickT(t), from: 'novo' }); }
    };
    try {
      await fill(params);
      // Poucas opções? Afrouxa o filtro de gênero e tenta de novo
      if (out.length < 8 && params.with_genres) { const { with_genres, ...rest } = params; await fill({ ...rest, page: '1' }); }
    } catch (e) { console.warn(e); }
  }
  return out.slice(0, 8);
}

const pickT = t => ({ tmdb_id: t.tmdb_id, media_type: t.media_type, title: t.title, year: t.year, poster_path: t.poster_path, genre_ids: t.genre_ids || [], runtime: t.runtime || null, overview: (t.overview || '').slice(0, 280) });

// Itens que os dois aprovaram, na ordem das cartas
export function matches(session, votes, members) {
  if (!session || members.length < 2) return [];
  return session.candidates.filter(c =>
    members.every(m => votes.some(v => v.user_id === m.id && v.item_key === key(c) && v.vote)));
}
