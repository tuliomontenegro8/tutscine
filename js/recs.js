// Recomendações "Pra você": sem IA paga. Mistura o que a pessoa deu nota alta,
// o que ela marcou no cadastro de gosto e as recomendações públicas do TMDB.
import { state, movies } from './api.js';

const key = t => `${t.media_type}:${t.tmdb_id}`;

// Vibes do cadastro de gosto (cada uma com uma figurinha do Tutscine)
export const VIBES = [
  { id: 'pipoca', label: 'Ação e aventura', movie: [28, 12], tv: [10759] },
  { id: 'cafe', label: 'Comédia de conforto', movie: [35], tv: [35] },
  { id: 'coroa', label: 'Romance e contos de fada', movie: [10749, 14], tv: [10765] },
  { id: 'boina', label: 'Crime e gângster', movie: [80], tv: [80] },
  { id: 'balanca', label: 'Drama e história real', movie: [18, 36, 99], tv: [18, 99] },
  { id: 'pinscher-dourada', label: 'Suspense e terror', movie: [53, 27], tv: [9648] },
  { id: 'pinscher-pretinho', label: 'Animação e fofura', movie: [16, 10751], tv: [16, 10751] },
  { id: 'orquidea', label: 'Mistério e ficção', movie: [9648, 878], tv: [9648, 10765] },
  { id: 'bola', label: 'Esporte e superação', movie: [], tv: [], kw: '6075' },
];
const vibe = id => VIBES.find(v => v.id === id);
export const genresOf = (ids, type) => [...new Set((ids || []).flatMap(id => vibe(id)?.[type] || []))];

const HIDE = 'tutscine-recs-hidden';
const hidden = () => { try { return JSON.parse(localStorage.getItem(HIDE)) || []; } catch { return []; } };
export function hideRec(k) { try { localStorage.setItem(HIDE, JSON.stringify([...hidden(), k].slice(-300))); } catch {} cache = null; }

let cache = null, cacheSig = '';
const fmt = r => (Math.round(r * 10) / 10).toString().replace('.', ',');

export async function recommendations(taste, { fresh = false, limit = 12 } = {}) {
  const mine = state.entries.filter(e => e.user_id === state.user.id);
  const sig = JSON.stringify([mine.length, state.watch.length, taste]);
  if (!fresh && cache && cacheSig === sig) return cache;
  const t = taste || {};
  const types = t.kind === 'movie' ? ['movie'] : t.kind === 'tv' ? ['tv'] : ['movie', 'tv'];
  const skip = new Set([...mine.map(key), ...state.watch.map(key), ...(t.loved || []).map(key), ...hidden()]);
  const nope = new Set(types.flatMap(ty => genresOf(t.nope, ty)));
  const likeG = new Set(types.flatMap(ty => genresOf(t.vibes, ty)));
  const pool = new Map();
  const put = (x, s, why) => {
    if (!types.includes(x.media_type) || skip.has(key(x))) return;
    if ((x.genre_ids || []).some(g => nope.has(g))) return;
    const cur = pool.get(key(x));
    if (cur) { cur.s += s + 2; return; }
    let bonus = (x.genre_ids || []).filter(g => likeG.has(g)).length * 1.5 + (x.vote || 0) / 4;
    const br = x.original_language === 'pt' || (x.origin_country || []).includes('BR');
    if (t.origin === 'br') bonus += br ? 3 : 0; else if (t.origin === 'gringo') bonus += br ? -2 : 0;
    pool.set(key(x), { ...x, s: s + bonus, why });
  };

  // 1) A partir do que a pessoa amou
  const seeds = mine.filter(e => e.rating >= 8).sort((a, b) => b.rating - a.rating || String(b.watched_on).localeCompare(String(a.watched_on))).slice(0, 5)
    .map(e => ({ t: e, why: `Porque você deu ${fmt(e.rating)} para ${e.title}`, w: e.rating - 5 }))
    .concat((t.loved || []).slice(0, 5).map(x => ({ t: x, why: `Porque você ama ${x.title}`, w: 4 })));
  await Promise.all(seeds.map(async sd => {
    try { (await movies.recommend(sd.t.media_type, sd.t.tmdb_id)).slice(0, 12).forEach((x, i) => put(x, sd.w + (12 - i) / 4, sd.why)); } catch (e) { console.warn(e); }
  }));

  // 2) A partir das vibes escolhidas (ou do que está bombando, se não houver nada)
  if (pool.size < limit * 2) {
    const vs = (t.vibes || []).slice(0, 4);
    const jobs = vs.length ? vs.flatMap(id => types.map(ty => ({ ty, v: vibe(id) }))) : types.map(ty => ({ ty }));
    await Promise.all(jobs.map(async ({ ty, v }) => {
      const p = { sort_by: 'popularity.desc', 'vote_average.gte': '7', 'vote_count.gte': ty === 'movie' ? '400' : '200', page: String(1 + Math.floor(Math.random() * 2)) };
      if (v?.[ty]?.length) p.with_genres = v[ty].join('|');
      if (v?.kw) p.with_keywords = v.kw;
      if (nope.size) p.without_genres = [...nope].join(',');
      if (t.origin === 'br') p.with_origin_country = 'BR';
      try { (await movies.discover(ty, p)).forEach((x, i) => put(x, 2 + (20 - i) / 10, v ? `Combina com a sua vibe: ${v.label.toLowerCase()}` : 'Em alta, bem avaliado')); } catch (e) { console.warn(e); }
    }));
  }
  // Variedade: no máximo 3 sugestões pelo mesmo motivo, depois completa
  const sorted = [...pool.values()].sort((a, b) => b.s - a.s), per = {}, out = [];
  sorted.forEach(x => { if (out.length < limit && (per[x.why] = (per[x.why] || 0) + 1) <= 3) out.push(x); });
  sorted.forEach(x => { if (out.length < limit && !out.includes(x)) out.push(x); });
  cache = out;
  cacheSig = sig;
  return cache;
}
