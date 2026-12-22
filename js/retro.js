// Retrospectiva do Tutscine: telas no estilo "stories" com os números do ano.
// Funciona a dois (casal) e sozinho. Só usa o que a pessoa pode ver (respeita nota às cegas e "só pra mim").
import { state } from './api.js';
import { diasNaoSaoHoras, diasJuntos } from './voice.js';
const daysSince = iso => iso ? Math.floor((Date.now() - new Date(iso)) / 864e5) : null;

const MESES = ['janeiro', 'fevereiro', 'março', 'abril', 'maio', 'junho', 'julho', 'agosto', 'setembro', 'outubro', 'novembro', 'dezembro'];
const key = t => `${t.media_type}:${t.tmdb_id}`;
const fmt = r => r == null ? '–' : (Math.round(r * 10) / 10).toString().replace('.', ',');
const avg = xs => xs.length ? xs.reduce((a, b) => a + b, 0) / xs.length : null;
const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const firstName = p => (p?.display_name || 'Alguém').split(' ')[0];
const inYear = (d, y) => y === 'tudo' || String(d || '').startsWith(String(y));
const plural = (n, a, b) => `${n} ${n === 1 ? a : b}`;
const mix = (f, s) => [f ? plural(f, 'filme', 'filmes') : '', s ? plural(s, 'série', 'séries') : ''].filter(Boolean).join(' e ');
const topOf = obj => Object.entries(obj).sort((a, b) => b[1] - a[1])[0];

export function computeRetro({ year, couple, blind }) {
  const me = state.members.find(m => m.id === state.user.id) || { id: state.user.id, display_name: '' };
  const pa = couple ? state.members.find(m => m.id !== state.user.id) : null;
  const ent = state.entries.filter(e => inYear(e.watched_on || String(e.created_at || '').slice(0, 10), year) && (e.user_id === me.id || (pa && e.user_id === pa.id && !blind(e))));
  const mine = ent.filter(e => e.user_id === me.id);
  const theirs = pa ? ent.filter(e => e.user_id === pa.id) : [];
  const S = [];
  const label = year === 'tudo' ? 'desde o começo' : `em ${year}`;

  if (couple && pa) {
    const shared = state.shared.filter(s => inYear(s.watched_on, year));
    const together = new Map();
    ent.filter(e => e.together).forEach(e => { const k = key(e); const it = together.get(k) || { title: e.title, poster_path: e.poster_path, media_type: e.media_type, tmdb_id: e.tmdb_id, when: e.watched_on || String(e.created_at || '').slice(0, 10) }; it[e.user_id === me.id ? 'a' : 'b'] = e; together.set(k, it); });
    shared.forEach(s => { const k = key(s); const it = together.get(k) || { title: s.title, poster_path: s.poster_path, media_type: s.media_type, tmdb_id: s.tmdb_id, when: s.watched_on }; it.s = s; together.set(k, it); });
    const tg = [...together.values()];
    const films = tg.filter(t => t.media_type === 'movie').length, series = tg.length - films;
    S.push({ kind: 'intro', title: `Retrospectiva ${esc(state.couple.name)}`, sub: year === 'tudo' ? 'Desde a primeira sessão' : String(year) });
    if (!tg.length) { S.push({ kind: 'big', big: '0', title: 'sessões juntos ' + label, sub: 'Bora mudar isso? Marquem “vimos juntos” quando registrarem um filme.' }); return S; }
    S.push({ kind: 'big', big: String(tg.length), title: `sessões juntos ${label}`, sub: `${mix(films, series)}. Neurônios compartidos no talo.` });
    const byMonth = {}; tg.forEach(t => { const m = +String(t.when || '').slice(5, 7); if (m) byMonth[m] = (byMonth[m] || 0) + 1; });
    const bm = topOf(byMonth);
    if (bm && bm[1] > 1) S.push({ kind: 'big', big: MESES[bm[0] - 1], title: 'foi o mês mais cinéfilo', sub: `${bm[1]} sessões. Alguém tava de buenas.` });
    const best = tg.map(t => ({ t, r: t.s?.rating ?? avg([t.a?.rating, t.b?.rating].filter(x => x != null)) })).filter(x => x.r != null).sort((x, y) => y.r - x.r)[0];
    if (best) S.push({ kind: 'poster', t: best.t, eyebrow: 'O filme do casal', title: esc(best.t.title), sub: `Nota ${fmt(best.r)}. ${best.t.s?.comment ? '“' + esc(best.t.s.comment) + '”' : 'Esse ficou na história de vocês.'}` });
    const both = tg.filter(t => t.a?.rating != null && t.b?.rating != null);
    const fight = both.map(t => ({ t, d: Math.abs(t.a.rating - t.b.rating) })).sort((x, y) => y.d - x.d)[0];
    if (fight && fight.d >= 2) S.push({ kind: 'versus', t: fight.t, eyebrow: 'A maior briga de notas', title: esc(fight.t.title), a: [firstName(me), fight.t.a.rating], b: [firstName(pa), fight.t.b.rating], sub: 'A verdade tem que ser dita.' });
    if (both.length) {
      const same = both.filter(t => Math.abs(t.a.rating - t.b.rating) <= 1).length;
      const pct = Math.round(same / both.length * 100);
      S.push({ kind: 'big', big: pct + '%', title: 'de sintonia', sub: `Em ${same} de ${both.length} títulos as notas de vocês ficaram a 1 ponto ou menos de distância.` });
    }
    const am = avg(mine.map(e => e.rating).filter(r => r != null)), bmv = avg(theirs.map(e => e.rating).filter(r => r != null));
    if (am != null && bmv != null && Math.abs(am - bmv) >= .3) {
      const hard = am < bmv ? me : pa;
      S.push({ kind: 'versus', eyebrow: 'Quem é mais exigente?', title: `${esc(firstName(hard))}, modo advogada`, a: [firstName(me), am], b: [firstName(pa), bmv], sub: 'Nota média de cada um no período.' });
    }
    const sleep = {}; ent.filter(e => e.tags.includes('dormi')).forEach(e => sleep[e.user_id] = (sleep[e.user_id] || 0) + 1);
    const sl = topOf(sleep);
    if (sl) S.push({ kind: 'big', big: '💤 ' + sl[1], title: `${esc(firstName(sl[0] === me.id ? me : pa))} é quem mais dorme no filme`, sub: 'Segundo a tag “dormi”. Os fatos não mentem.' });
    const cry = ent.filter(e => e.tags.includes('chorei'));
    const cryT = [...new Set(cry.map(e => e.title))];
    if (cry.length) S.push({ kind: 'big', big: '🥲 ' + cry.length, title: cry.length === 1 ? 'vez que alguém chorou' : 'vezes que alguém chorou', sub: cryT.slice(0, 3).map(esc).join(', ') });
    const dj = state.couple?.since ? Math.floor((Date.now() - new Date(state.couple.since + 'T12:00')) / 864e5) : null, djl = diasJuntos(dj);
    if (djl) S.push({ kind: 'big', big: dj.toLocaleString('pt-BR'), title: 'dias juntos', sub: `E ${esc(djl)}` });
    S.push({ kind: 'outro', title: 'Que venham mais sessões', sub: `${esc(firstName(me))} + ${esc(firstName(pa))}. Pipoca no colo, celular de lado.` });
  } else {
    S.push({ kind: 'intro', title: 'Minha retrospectiva', sub: year === 'tudo' ? 'Desde a primeira sessão' : String(year) });
    if (!mine.length) { S.push({ kind: 'big', big: '0', title: 'filmes ' + label, sub: 'Registre o que você assistir e volte aqui depois.' }); return S; }
    const films = mine.filter(e => e.media_type === 'movie').length;
    S.push({ kind: 'big', big: String(mine.length), title: `títulos ${label}`, sub: `${mix(films, mine.length - films)}.${mine.length >= 10 ? ` Isso é: ${esc(firstName(me))}!` : ''}` });
    const byMonth = {}; mine.forEach(e => { const m = +String(e.watched_on || e.created_at || '').slice(5, 7); if (m) byMonth[m] = (byMonth[m] || 0) + 1; });
    const bm = topOf(byMonth);
    if (bm && bm[1] > 1) S.push({ kind: 'big', big: MESES[bm[0] - 1], title: 'foi o seu mês mais cinéfilo', sub: `${bm[1]} títulos.` });
    const rated = mine.filter(e => e.rating != null).sort((a, b) => b.rating - a.rating);
    if (rated[0]) S.push({ kind: 'poster', t: rated[0], eyebrow: 'Seu favorito', title: esc(rated[0].title), sub: `Nota ${fmt(rated[0].rating)}. ${rated[0].comment ? '“' + esc(rated[0].comment) + '”' : ''}` });
    const worst = rated[rated.length - 1];
    if (worst && rated.length > 2 && worst.rating < 6) S.push({ kind: 'poster', t: worst, eyebrow: 'Não desceu', title: esc(worst.title), sub: `Nota ${fmt(worst.rating)}. A verdade tem que ser dita.` });
    const tags = {}; mine.flatMap(e => e.tags).forEach(t => tags[t] = (tags[t] || 0) + 1);
    const tt = topOf(tags);
    if (tt) S.push({ kind: 'big', big: '#' + esc(tt[0]), title: 'foi a sua tag mais usada', sub: `${tt[1]} vez${tt[1] === 1 ? '' : 'es'}.` });
    const a = avg(rated.map(e => e.rating));
    if (a != null) S.push({ kind: 'big', big: fmt(a), title: 'é a sua nota média', sub: a >= 8 ? 'Coração mole pro cinema.' : a < 6.5 ? 'Crítica braba, tipo pinscher.' : 'Justa e equilibrada.' });
    const tens = rated.filter(e => e.rating === 10);
    if (tens.length > 1) S.push({ kind: 'big', big: '🔥 ' + tens.length, title: 'notas 10', sub: `Aí é loucura! ${tens.slice(0, 3).map(e => esc(e.title)).join(', ')}.` });
    const dIn = daysSince(me.created_at), dl = diasNaoSaoHoras(dIn);
    if (dl) S.push({ kind: 'big', big: dIn.toLocaleString('pt-BR'), title: 'dias de Tutscine', sub: `E ${esc(dl)}` });
    S.push({ kind: 'outro', title: 'Que venham mais sessões', sub: state.members.length < 2 ? 'E fica melhor a dois: conecte seu par na aba Par.' : '' });
  }
  return S;
}

export function shareText(slides) {
  return slides.filter(s => s.kind !== 'intro' && s.kind !== 'outro').map(s => {
    const plain = x => String(x ?? '').replace(/&[^;]+;/g, '').replace(/<[^>]+>/g, '');
    if (s.kind === 'versus') return `${plain(s.eyebrow)}: ${plain(s.title)} (${s.a[0]} ${fmt(s.a[1])} x ${s.b[0]} ${fmt(s.b[1])})`;
    if (s.kind === 'poster') return `${plain(s.eyebrow)}: ${plain(s.title)}`;
    return `${plain(s.big)} ${plain(s.title)}`;
  }).join('\n');
}
