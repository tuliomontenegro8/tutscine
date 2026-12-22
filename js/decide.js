// "Vamos assistir o quê?": perguntas e escolha das opções da rodada.
// Regras que dão firmeza ao resultado:
//  * filme ou série é a primeira pergunta;
//  * o gênero escolhido é SEMPRE respeitado (para completar as opções, afrouxamos época,
//    exigência, duração e origem, nunca o gênero);
//  * o que você marcou como "não desce" no seu gosto nunca aparece;
//  * já visto não volta; cada opção mostra o motivo de ter aparecido.
import { state, movies } from './api.js';
import { GENRES, genre, genresOf, labelOf } from './genres.js';
import { ei } from './voice.js';

// fx = o que cada resposta muda na busca (as perguntas divertidas também mexem no resultado)
const Q = {
  kind: { title: 'Filme ou série?', options: [
    { v: 'movie', label: 'Filme', hint: 'começo, meio e fim hoje' },
    { v: 'tv', label: 'Série', hint: 'uns episódios' },
    { v: 'tanto', label: 'Tanto faz', hint: 'mistura os dois' },
  ]},
  genero: { get title() { return `${ei()} Qual é o gênero de hoje?`; }, multi: true, hint: 'Pode marcar mais de um.',
    opts: a => [...GENRES.filter(g => a.kind === 'tanto' || (g[a.kind] || []).length).map(g => ({ v: g.id, label: `${g.emoji} ${g.label}` })), { v: 'tanto', label: '🎲 Surpreenda', hint: 'qualquer gênero' }] },
  tempo: { title: 'Quanto tempo vocês têm?', when: a => a.kind !== 'tv', options: [
    { v: 'curto', label: 'Rapidinho', hint: 'até 1h40', fx: { max: 100 } },
    { v: 'normal', label: 'Um filme normal', hint: 'até 2h20', fx: { max: 140 } },
    { v: 'livre', label: 'A noite toda', hint: 'sem limite' },
  ]},
  energia: { title: 'Como tá a bateria hoje?', options: [
    { v: 'cheia', label: '🔋 100%, bora!', hint: 'pode ter correria e tensão', fx: { boost: ['acao', 'aventura', 'suspense'] } },
    { v: 'eco', label: '🪫 Modo economia', hint: 'algo leve e gostoso', fx: { weight: 'leve', max: 125, boost: ['comedia', 'romance', 'animacao'] } },
    { v: 'po', label: '😴 Só o pó da rabiola', hint: 'curtinho e sem esforço', fx: { weight: 'leve', max: 105, acclaim: 'pipoca', boost: ['comedia', 'animacao'] } },
  ]},
  choro: { title: 'Qual é o nível de choro permitido?', options: [
    { v: 'zero', label: '🙅 Zero lágrimas', hint: 'hoje não', fx: { weight: 'leve', avoid: ['drama', 'guerra'] } },
    { v: 'pouco', label: '🥲 Uma lagriminha vai', hint: '' },
    { v: 'pode', label: '😭 Pode vir, eu aguento', hint: 'drama liberado', fx: { weight: 'pesado', boost: ['drama', 'romance'] } },
  ]},
  cerebro: { title: 'Quanto de cérebro você quer gastar?', options: [
    { v: 'off', label: '🧠💤 Desligar o cérebro', hint: 'pipoca sem culpa', fx: { acclaim: 'pipoca', boost: ['acao', 'comedia'] } },
    { v: 'medio', label: '🤔 Pensar um pouquinho', hint: '', fx: { acclaim: 'bom' } },
    { v: 'frita', label: '🔥 Fritar os neurônios compartidos', hint: 'plot twist e roteiro esperto', fx: { acclaim: 'top', boost: ['misterio', 'ficcao', 'suspense'] } },
  ]},
  lanche: { title: 'Se o filme fosse um lanche, seria…', options: [
    { v: 'doce', label: '🍿 Pipoca doce', hint: 'fofo e divertido', fx: { weight: 'leve', boost: ['comedia', 'romance', 'animacao'] } },
    { v: 'bacon', label: '🥓 Pipoca salgada com bacon', hint: 'intenso', fx: { boost: ['acao', 'suspense', 'crime'] } },
    { v: 'cafe', label: '☕ Cafezinho passado na hora', hint: 'daqueles premiados', fx: { acclaim: 'top', boost: ['drama', 'historia'] } },
    { v: 'brigadeiro', label: '🍫 Brigadeiro de panela', hint: 'conforto puro', fx: { weight: 'leve', boost: ['romance', 'familia', 'comedia'] } },
  ]},
  celular: { title: 'Vai ter celular na mão durante o filme?', options: [
    { v: 'zap', label: '📱 Vou ficar no zap, confesso', hint: 'algo fácil de acompanhar', fx: { acclaim: 'pipoca', weight: 'leve', max: 120 } },
    { v: 'foco', label: '🙌 Celular longe, foco total', hint: 'pode ser mais denso', fx: { acclaim: 'top' } },
  ]},
  final: { title: 'Como você quer terminar a noite?', options: [
    { v: 'sorrindo', label: '😄 Sorrindo à toa', hint: 'leve, gostoso, sem peso', fx: { weight: 'leve', boost: ['comedia', 'animacao', 'romance', 'familia'], avoid: ['terror', 'guerra'] } },
    { v: 'pensando', label: '🤯 Pensando no filme até dormir', hint: 'roteiro esperto, final que mexe', fx: { acclaim: 'top', boost: ['misterio', 'ficcao', 'drama', 'suspense'] } },
    { v: 'arrepiado', label: '😱 Com o coração acelerado', hint: 'tensão do começo ao fim', fx: { boost: ['suspense', 'terror', 'crime', 'misterio'] } },
    { v: 'chorando', label: '🥲 Com o coração quentinho (ou chorando)', hint: 'história que emociona', fx: { weight: 'pesado', boost: ['drama', 'romance', 'historia'] } },
    { v: 'eletrico', label: '⚡ Elétrico de adrenalina', hint: 'correria, explosão, aventura', fx: { boost: ['acao', 'aventura', 'ficcao'] } },
  ]},
  atencao: { title: 'Quanta atenção você tem pra dar hoje?', options: [
    { v: 'toda', label: '🎯 Toda, celular longe', hint: 'pode ser denso e longo', fx: { acclaim: 'top' } },
    { v: 'meia', label: '🙂 Metade, de boa', hint: 'nada muito complicado', fx: { max: 130 } },
    { v: 'pouca', label: '📱 Pouca, vou dar umas olhadas no zap', hint: 'fácil de acompanhar', fx: { max: 115, acclaim: 'pipoca', weight: 'leve', avoid: ['misterio', 'ficcao', 'documentario'] } },
  ]},
  fama: { title: 'Famoso ou achado escondido?', options: [
    { v: 'famoso', label: '🌟 Famoso, daqueles que todo mundo viu', hint: 'sucesso garantido', fx: { fame: 'famoso' } },
    { v: 'achado', label: '💎 Achado escondido', hint: 'bem avaliado e pouco conhecido', fx: { fame: 'achado' } },
    { v: 'tanto', label: 'Tanto faz', hint: '' },
  ]},
  naoquero: { title: 'E o que você NÃO quer hoje de jeito nenhum?', multi: true, hint: 'A verdade tem que ser dita. Marque o que quiser evitar.',
    opts: () => [
      { v: 'medo', label: '👻 Nada de susto', fx: { nope: ['terror'] } },
      { v: 'choro', label: '😭 Nada de chorar', fx: { nope: ['guerra'], avoid: ['drama'], weight: 'leve' } },
      { v: 'meloso', label: '💔 Nada de romance meloso', fx: { nope: ['romance'] } },
      { v: 'desenho', label: '🎨 Nada de animação', fx: { nope: ['animacao'] } },
      { v: 'longo', label: '⏳ Nada muito longo', fx: { max: 120, maxHard: true } },
      { v: 'sangue', label: '🩸 Nada violento', fx: { nope: ['terror', 'guerra'], avoid: ['crime', 'acao'] } },
      { v: 'tanto', label: '🤷 Tô aberto a tudo' },
    ] },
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
  caso: { title: 'Qual é o caso de hoje?', options: [
    { v: 'crime', label: 'Crime e investigação', hint: 'quem fez e como fez', fx: { genres: ['crime', 'misterio'] } },
    { v: 'real', label: 'Baseado em fatos', hint: 'documentário, história real', fx: { genres: ['documentario', 'historia'] } },
    { v: 'drama', label: 'Drama de gente grande', hint: 'diálogo afiado, poder, tribunal', fx: { genres: ['drama'] } },
    { v: 'tanto', label: 'Me apresente as provas', hint: 'qualquer coisa séria e boa' },
  ]},
  vibe: { get title() { return `${ei()} Qual é a vibe?`; }, options: [
    { v: 'rir', label: '😂 Rir à toa', hint: 'comédia sem compromisso', fx: { genres: ['comedia'] } },
    { v: 'fofo', label: '🥰 Coisa fofinha', hint: 'animação, família, romance', fx: { genres: ['animacao', 'familia', 'romance'] } },
    { v: 'aventura', label: '🗺️ Aventura leve', hint: 'pipoca boa', fx: { genres: ['aventura'] } },
    { v: 'tanto', label: '😎 Tanto faz', hint: 'tô de buenas' },
  ]},
  source: { title: 'De onde vem a escolha?', options: [
    { v: 'lista', label: 'Da nossa lista', hint: 'o que já queríamos ver' },
    { v: 'mix', label: 'Misturar', hint: 'lista + novidades' },
    { v: 'novo', label: 'Algo novo', hint: 'descobrir' },
  ]},
};

const n = ids => ids.length;
export const MODES = [
  { id: 'kickinho', name: 'Modo Kickinho', tag: 'decisão rápida', ids: ['kind', 'genero', 'final', 'source'] },
  { id: 'cafezinho', name: 'Modo Cafezinho', tag: 'sem pressa', ids: ['kind', 'genero', 'final', 'atencao', 'naoquero', 'source'] },
  { id: 'pendulo', name: 'Modo Pêndulo', tag: 'escolha pensada', ids: ['kind', 'genero', 'tempo', 'final', 'atencao', 'fama', 'naoquero', 'lanche', 'era', 'source'] },
  { id: 'debuenas', name: 'Modo Tô de Buenas', tag: 'zero estresse', ids: ['kind', 'vibe', 'energia', 'source'], preset: { weight: 'leve', acclaim: 'bom' } },
  { id: 'advogada', name: 'Modo Advogada', tag: 'a verdade tem que ser dita: só coisa séria e bem avaliada', ids: ['kind', 'caso', 'fama', 'origin', 'era', 'source'], preset: { weight: 'pesado', acclaim: 'top' } },
].map(m => ({ ...m, hint: `${n(m.ids)} perguntas, ${m.tag}` }));
export const presetFor = mode => ({ ...(MODES.find(m => m.id === mode)?.preset || {}) });
export const questionsFor = mode => (MODES.find(m => m.id === mode) || MODES[0]).ids.map(id => ({ id, ...Q[id] }));
export const optionsOf = (q, a) => q.opts ? q.opts(a) : q.options;

export const key = t => `${t.media_type}:${t.tmdb_id}`;

// Junta as respostas num "plano de busca"
function plan(a, taste) {
  const R = { weight: a.weight || 'tanto', acclaim: a.acclaim || 'bom', max: null, boost: [], avoid: [], genres: [], hard: [], fame: null, era: a.era, origin: a.origin || 'tanto', source: a.source || 'mix' };
  const fxs = [];
  for (const [qid, v] of Object.entries(a)) {
    const q = Q[qid]; if (!q) continue;
    if (q.multi) { if (qid !== 'genero' && Array.isArray(v)) v.forEach(x => { const f = optionsOf(q, a)?.find(o => o.v === x)?.fx; if (f) fxs.push(f); }); continue; }
    const f = optionsOf(q, a)?.find(o => o.v === v)?.fx; if (f) fxs.push(f);
  }
  for (const fx of fxs) {
    if (fx.nope) R.hard.push(...fx.nope);
    if (fx.fame) R.fame = fx.fame;
    if (fx.maxHard) R.maxHard = true;
    if (fx.weight) R.weight = fx.weight;
    if (fx.acclaim) R.acclaim = fx.acclaim;
    if (fx.max) R.max = R.max ? Math.min(R.max, fx.max) : fx.max;
    if (fx.boost) R.boost.push(...fx.boost);
    if (fx.avoid) R.avoid.push(...fx.avoid);
    if (fx.genres) R.genres.push(...fx.genres);
  }
  if (Array.isArray(a.genero)) R.genres.push(...a.genero.filter(g => g !== 'tanto'));
  R.genres = [...new Set(R.genres)];
  R.nope = [...new Set([...(taste?.nope || []), ...R.hard])].filter(g => !R.genres.includes(g));
  // Quem quer suspense e não marcou terror não recebe terror (e vice-versa vale para o "não desce")
  if (R.genres.includes('suspense') && !R.genres.includes('terror')) R.nope.push('terror');
  R.likes = taste?.vibes || [];
  R.types = a.kind === 'tv' ? ['tv'] : a.kind === 'movie' ? ['movie'] : ['movie', 'tv'];
  return R;
}

const YEARS = { novo: [new Date().getFullYear() - 3, 9999], recente: [2010, 9999], classico: [0, 1999] };
const okYear = (t, R) => !YEARS[R.era] || !t.year || (t.year >= YEARS[R.era][0] && t.year <= YEARS[R.era][1]);
const isBR = t => t.original_language === 'pt' || (t.origin_country || []).includes('BR');
const okOrigin = (t, R) => R.origin === 'br' ? isBR(t) : R.origin === 'gringo' ? !isBR(t) : true;
const HEAVY = { movie: [27, 10752, 80, 53, 18], tv: [80, 10768, 18] };
const LIGHT = { movie: [35, 16, 10751, 10749, 12], tv: [35, 16, 10751] };
const MINV = { pipoca: 6, bom: 6.6, top: 7.4 };

function score(t, R, type) {
  const ids = t.genre_ids || [];
  const af = R.affinity?.get(key(t));
  const has = gs => genresOf(gs, type).some(g => ids.includes(g));
  let s = 0;
  R.genres.forEach(g => { if (has([g])) s += 3; });
  // Gênero principal vale mais: Whiplash tem "suspense" no TMDB, mas é um drama de música
  const main = genresOf(R.genres, type);
  if (main.length) s += main.includes(ids[0]) ? 3 : main.includes(ids[1]) ? 1 : -1;
  R.boost.forEach(g => { if (has([g])) s += 1.2; });
  R.avoid.forEach(g => { if (has([g])) s -= 2.5; });
  R.likes.forEach(g => { if (has([g])) s += 0.8; });
  if (R.weight === 'leve') s += ids.some(i => HEAVY[type].includes(i)) ? -2 : ids.some(i => LIGHT[type].includes(i)) ? 1 : 0;
  if (R.weight === 'pesado') s += ids.some(i => HEAVY[type].includes(i)) ? 1 : 0;
  s += (t.vote || 0) / 2.5;
  if (af) s += af.w; // parecido com o que vocês deram nota alta (ou baixa, que pesa contra)
  return s;
}
function why(t, R, type, from) {
  const ids = t.genre_ids || [];
  const gl = R.genres.filter(g => genresOf([g], type).some(x => ids.includes(x))).map(g => genre(g).label);
  const parts = [];
  if (from === 'lista') parts.push('da sua lista');
  if (R.fame === 'achado' && from !== 'lista') parts.push('achado escondido');
  if (gl.length) parts.push(gl.slice(0, 2).join(' + '));
  else { const l = ids.map(i => labelOf(i, type)).filter(Boolean)[0]; if (l) parts.push(l); }
  const af = R.affinity?.get(key(t));
  if (af && af.w > 0) parts.push(af.why);
  if (R.likes.some(g => genresOf([g], type).some(x => ids.includes(x))) && !gl.length) parts.push('combina com seu gosto');
  return parts.join(' · ');
}

// Sempre tenta fechar as opções, mas sem nunca largar o gênero escolhido
export async function buildCandidates(a, want = 8, taste = null, list = state.watch) {
  const R = plan(a, taste);
  R.affinity = await affinity(R.types);
  const seen = new Set(state.entries.filter(e => e.user_id === state.user.id || state.members.some(m => m.id === e.user_id)).map(key).concat(state.shared.map(key)));
  const inList = new Set([...state.watch, ...(state.myList || [])].map(key));
  const out = [];
  const has = t => out.some(o => key(o) === key(t));
  const per = Math.ceil(want / R.types.length);
  const add = (t, type, from, relaxed) => { if (out.length < want && !has(t)) out.push({ ...pickT(t), from, relaxed: !!relaxed, why: why(t, R, type, from), sc: score(t, R, type) + (from === 'lista' ? 1.5 : 0) - (relaxed ? 3 : 0) }); };

  for (const type of R.types) {
    const gids = genresOf(R.genres, type);
    const nope = genresOf(R.nope, type).filter(g => !gids.includes(g));
    const okGenre = t => (!gids.length || (t.genre_ids || []).some(g => gids.includes(g))) && !(t.genre_ids || []).some(g => nope.includes(g));
    const limit = out.length + per;
    const addT = (t, from, relaxed) => { if (out.length < Math.min(want, limit)) add(t, type, from, relaxed); };

    // 1) Da lista: mesmo tipo e mesmo gênero
    const fromList = strict => list.filter(w => w.media_type === type && okGenre(w))
      .filter(w => !strict || ((!R.max || !w.runtime || type === 'tv' || w.runtime <= R.max) && okYear(w, R) && okOrigin(w, R)))
      .map(w => ({ w, s: score(w, R, type) + (w.level ?? state.members.reduce((x, m) => x + (state.interest.find(i => i.watch_id === w.id && i.user_id === m.id)?.level ?? 2), 0)) + Math.random() }))
      .sort((x, y) => y.s - x.s).map(x => x.w);
    if (R.source !== 'novo') fromList(true).slice(0, R.source === 'lista' ? per : Math.ceil(per / 2)).forEach(t => addT(t, 'lista'));

    // 2) Parecidos com o que vocês deram nota alta, desde que sejam do gênero escolhido
    if (R.source !== 'lista' && !R.max) [...R.affinity.values()].filter(x => x.w > 0 && x.t.media_type === type).sort((x, y) => score(y.t, R, type) - score(x.t, R, type))
      .filter(x => !seen.has(key(x.t)) && !inList.has(key(x.t)) && okGenre(x.t) && okYear(x.t, R) && okOrigin(x.t, R) && (x.t.vote || 0) >= (MINV[R.acclaim] || 6.6) - .3)
      .slice(0, Math.ceil(per / 2)).forEach(x => addT(x.t, 'nota'));

    // 3) Novidades do TMDB
    const yr = YEARS[R.era], dk = type === 'movie' ? 'primary_release_date' : 'first_air_date';
    const base = { sort_by: 'popularity.desc', 'vote_average.gte': String(MINV[R.acclaim] || 6.6), 'vote_count.gte': R.origin === 'br' ? '30' : type === 'movie' ? '250' : '120' };
    if (gids.length) base.with_genres = gids.join('|');
    const without = [...nope, ...(R.weight === 'leve' ? HEAVY[type].filter(g => !gids.includes(g)).slice(0, 2) : [])];
    if (without.length) base.without_genres = [...new Set(without)].join(',');
    if (R.origin === 'br') base.with_origin_country = 'BR';
    if (yr) { if (yr[0]) base[dk + '.gte'] = yr[0] + '-01-01'; if (yr[1] < 9999) base[dk + '.lte'] = yr[1] + '-12-31'; }
    if (type === 'movie' && R.max) base['with_runtime.lte'] = String(R.max);
    // Famoso x achado escondido: muda quem aparece de verdade
    if (R.fame === 'famoso') base['vote_count.gte'] = type === 'movie' ? '4000' : '1200';
    if (R.fame === 'achado') { base['vote_count.gte'] = type === 'movie' ? '400' : '100'; base['vote_count.lte'] = type === 'movie' ? '3000' : '800'; base['vote_average.gte'] = String(Math.max(+base['vote_average.gte'], 7.2)); }
    const drop = (p, ...ks) => { const c = { ...p }; ks.forEach(k => delete c[k]); return c; };
    const steps = [
      { p: base, strict: true },
      { p: drop(base, dk + '.gte', dk + '.lte') },                                                       // esquece a época
      { p: { ...drop(base, dk + '.gte', dk + '.lte'), 'vote_average.gte': '6', 'vote_count.gte': '60' } }, // menos exigente
      { p: { ...drop(base, dk + '.gte', dk + '.lte', ...(R.maxHard ? [] : ['with_runtime.lte'])), 'vote_average.gte': '5.8', 'vote_count.gte': '40' } }, // mais longo
      { p: drop(base, dk + '.gte', dk + '.lte', ...(R.maxHard ? [] : ['with_runtime.lte']), 'vote_average.gte', 'with_origin_country', 'without_genres') }, // só o gênero
    ];
    const tooLong = t => R.maxHard && type === 'movie' && t.runtime && t.runtime > R.max;
    const fresh = (t, strict) => !seen.has(key(t)) && !inList.has(key(t)) && !has(t) && okGenre(t) && !tooLong(t) && (!strict || (okYear(t, R) && okOrigin(t, R)));
    if (R.source !== 'lista' || out.length < limit) {
      for (const [i, st] of steps.entries()) {
        if (out.length >= Math.min(want, limit)) break;
        for (const page of i === 0 ? [1 + Math.floor(Math.random() * 2), 1, 2] : [1, 2, 3]) {
          if (out.length >= Math.min(want, limit)) break;
          try {
            const res = await movies.discover(type, { ...st.p, page: String(page) });
            res.filter(t => fresh(t, i === 0))
              .map(t => ({ t, s: score(t, R, type) + Math.random() * 1.5 })).sort((x, y) => y.s - x.s)
              .forEach(({ t }) => addT(t, 'novo', i > 0));
            if (res.length < 20) break; // acabou a lista do TMDB, não adianta ir para a próxima página
          } catch (e) { console.warn(e); }
        }
      }
    }
    if (out.length < limit) fromList(false).filter(t => !tooLong(t)).forEach(t => addT(t, 'lista', true));
  }
  // As melhores primeiro: as 3 do topo viram "as apostas"
  return out.slice(0, want).sort((x, y) => y.sc - x.sc);
}

// Usa as notas de quem está decidindo: títulos parecidos com o que levou nota ≥ 8 ganham pontos,
// parecidos com o que levou nota ≤ 4 perdem. (Sem IA: recomendações públicas do TMDB.)
const fmt = r => String(Math.round(r * 10) / 10).replace('.', ',');
async function affinity(types) {
  const who = new Set([state.user.id, ...state.members.map(m => m.id)]);
  const rated = state.entries.filter(e => who.has(e.user_id) && e.rating != null && types.includes(e.media_type));
  const top = rated.filter(e => e.rating >= 8).sort((x, y) => y.rating - x.rating || String(y.watched_on).localeCompare(String(x.watched_on))).slice(0, 5);
  const low = rated.filter(e => e.rating <= 4).sort((x, y) => x.rating - y.rating).slice(0, 2);
  const map = new Map();
  await Promise.all([...top, ...low].map(async e => {
    try {
      (await movies.recommend(e.media_type, e.tmdb_id)).slice(0, 15).forEach((t, i) => {
        const w = (e.rating >= 8 ? (e.rating - 6) : -(6 - e.rating)) * (1 - i / 30);
        const cur = map.get(key(t));
        if (!cur) map.set(key(t), { t, w, why: `parecido com ${e.title} (nota ${fmt(e.rating)})` });
        else cur.w += w / 2;
      });
    } catch (err) { console.warn(err); }
  }));
  return map;
}

const pickT = t => ({ tmdb_id: t.tmdb_id, media_type: t.media_type, title: t.title, year: t.year, poster_path: t.poster_path, genre_ids: t.genre_ids || [], runtime: t.runtime || null, vote: t.vote || 0, overview: (t.overview || '').slice(0, 280) });

// Itens que todos aprovaram, na ordem das cartas
export function matches(session, votes, members) {
  if (!session || !members.length) return []; // sozinho: o que eu curti já vale
  return session.candidates.filter(c =>
    members.every(m => votes.some(v => v.user_id === m.id && v.item_key === key(c) && v.vote)));
}
