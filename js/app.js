// Tutscine: interface
import { alerts } from './api.js';
import { sb, demo, configured, tmdbConfigured, auth, state, subscribe, loadCouple, refresh, couples, profile, entries, shared, watch, decide, movies, img, friends, push, activityHooks , taste, social, myList } from './api.js';
import { VAPID_PUBLIC_KEY } from './config.js';
import { MODES, questionsFor, presetFor, optionsOf, buildCandidates, matches, key } from './decide.js';
import { installDemo } from './demo.js';
import { ARTS, coupleArt } from './art.js';
import { STICKERS, sticker, hasSticker } from './stickers.js';
import { recommendations, hideRec } from './recs.js';
import { GENRES, genresOf, migrateTaste } from './genres.js';
import { computeRetro, shareText } from './retro.js';
import { festaHoje, FESTAS, startFesta, stopFesta } from './festa.js';
import { diasJuntos, ei, setWho, eiJogador, loadingLine, afterRating, revealVerdict, diasNaoSaoHoras, LOVE_ASK, LOVE_ANSWERS, pauseLine, backLine } from './voice.js';

const $ = (s, el = document) => el.querySelector(s);
const $$ = (s, el = document) => [...el.querySelectorAll(s)];
const esc = v => String(v ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const view = $('#view');
const demoCtl = demo ? installDemo() : null;

/* ---------------- Pequenas peças ---------------- */
const me = () => state.members.find(m => m.id === state.user?.id) || { id: state.user?.id, display_name: 'Você', color: '#0abab5' };
const partner = () => state.members.find(m => m.id !== state.user?.id);
const solo = () => state.members.length < 2;
const person = id => state.members.find(m => m.id === id) || state.friends.find(f => f.id === id);
const myEntry = it => state.entries.find(e => e.user_id === state.user.id && key(e) === key(it));
// Nota às cegas: a nota do par num título visto juntos fica escondida até eu dar a minha
const blind = e => e && e.user_id !== state.user.id && e.together && state.members.some(m => m.id === e.user_id) && !myEntry(e);
const STATUS = { watching: 'Assistindo', done: 'Terminei', dropped: 'Larguei' };
const progressText = pr => !pr ? '' : pr.status === 'done' ? 'Terminou' : pr.status === 'dropped' ? `Largou na T${pr.season}` : `T${pr.season || 1} · E${pr.episode || 1}`;
const seasonKeys = e => Object.keys(e?.season_ratings || {}).map(Number).sort((a, b) => a - b);
const LOCK = '<svg viewBox="0 0 24 24" width="14" height="14" aria-hidden="true"><rect x="5" y="11" width="14" height="10" rx="2" fill="currentColor"/><path d="M8 11V8a4 4 0 0 1 8 0v3" fill="none" stroke="currentColor" stroke-width="2.2"/></svg>';
function miniEvo(e) {
  const ks = seasonKeys(e); if (ks.length < 2) return '';
  return `<span class="mini-evo" aria-label="Notas por temporada">${ks.map(k => `<i style="height:${Math.max(8, e.season_ratings[k] * 10)}%" title="T${k}: ${fmt(e.season_ratings[k])}"></i>`).join('')}</span>`;
}
function evolution(t, seasonList = []) {
  const ppl = [me(), partner()].filter(Boolean);
  const rows = ppl.map(p => ({ p, e: state.entries.find(e => e.user_id === p.id && key(e) === key(t)) })).filter(x => x.e && !blind(x.e) && seasonKeys(x.e).length);
  if (!rows.length) return '';
  const ns = [...new Set(rows.flatMap(x => seasonKeys(x.e)).concat(seasonList.map(x => x.n)))].sort((a, b) => a - b);
  return `<div class="evo"><p class="evo-title">Evolução da série</p>
    <div class="evo-grid">${ns.map(n => `<div class="evo-col"><div class="evo-bars">${rows.map(({ p, e }) => { const r = e.season_ratings[n]; return `<span class="evo-bar" style="--h:${r == null ? 0 : r * 10}%;--c:${esc(p.color)}"><em>${r == null ? '' : fmt(r)}</em></span>`; }).join('')}</div><small>T${n}</small></div>`).join('')}</div>
    <div class="evo-who">${rows.map(({ p, e }) => `<span><i style="background:${esc(p.color)}"></i>${esc(first(p))}${e.progress ? ' · ' + esc(progressText(e.progress)) : ''}</span>`).join('')}</div></div>`;
}
const first = p => (p?.display_name || 'Alguém').split(' ')[0];
const initial = p => first(p).slice(0, 1).toUpperCase();
// Figurinha da pessoa (ou a inicial, se ela não escolheu)
const spaceName = p => (p?.space_name || '').trim() || 'Cine ' + first(p);
const face = p => hasSticker(p?.avatar) ? sticker(p.avatar) : esc(initial(p));

/* ---------------- Preferências deste aparelho ---------------- */
const PREF_KEY = 'tutscine-prefs';
const prefs = (() => { try { return JSON.parse(localStorage.getItem(PREF_KEY)) || {}; } catch { return {}; } })();
const setPref = (k, v) => { prefs[k] = v; try { localStorage.setItem(PREF_KEY, JSON.stringify(prefs)); } catch {} applyPrefs(); };
const THEMES = [
  { id: 'tiffany', label: 'Tiffany e café', c: ['#0abab5', '#2a1a12'] },
  { id: 'rubronegro', label: 'Rubro-negro', c: ['#ff4655', '#141010'] },
  { id: 'rose', label: 'Rosé gold', c: ['#e8a59c', '#4a2b2a'] },
  { id: 'navalha', label: 'Navalha anos 20', c: ['#d1aa6c', '#1d2125'] },
  { id: 'orquidea', label: 'Orquídea', c: ['#b88ef0', '#33204a'] },
];
const DECOS = [['claquete', 'Claquete'], ['figurinha', 'Minha figurinha'], ['pipoca', 'Pipoca'], ['rolos', 'Rolos em 8'], ['nada', 'Nada']];
function applyPrefs() {
  const r = document.documentElement;
  r.dataset.theme = prefs.theme || 'tiffany';
  r.classList.toggle('foco', !!prefs.foco);
}
applyPrefs();
// Enfeite do topo das telas (escolhido pela pessoa)
function heroArt() {
  const d = prefs.deco || 'claquete';
  if (d === 'nada') return '';
  if (d === 'rolos') return reelArt();
  const id = d === 'figurinha' ? (hasSticker(me()?.avatar) ? me().avatar : 'claquete') : d;
  return sticker(id, 'reel deco');
}

// Lembretes gentis (modo foco): sem cobrança, só um empurrãozinho
const CARINHO = [
  'Tudo bem pausar no meio. O filme espera você.',
  'Uma nota rapidinha já vale. Comentário é bônus.',
  'Não lembra o nome? Busca pela capa, a gente acha.',
  'Hoje é dia de quê? Se não souber, o Modo Tô de Buenas decide em 3 perguntas.',
  'Esqueceu de registrar? Sem culpa. A data dá pra mudar depois.',
  'Você não precisa terminar tudo que começa. Largar também é opinião.',
  'Respira. Pipoca. Play.',
  'A verdade tem que ser dita: você merece uma sessão hoje.',
];
function nudges() {
  const out = [];
  const mine = state.entries.filter(e => e.user_id === state.user.id);
  mine.filter(e => e.media_type === 'tv' && e.progress?.status === 'watching').slice(0, 2)
    .forEach(e => out.push({ t: `Você parou em ${progressText(e.progress)} de ${e.title}.`, a: `<button class="btn ghost" data-entry="${esc(e.id)}">Atualizar</button>` }));
  const ds = dS(); const ch = ds?.status === 'matched' && ds.chosen && ds.candidates?.find(c => key(c) === key(ds.chosen));
  if (ch && !mine.some(e => key(e) === key(ch))) out.push({ t: `${ch.title} foi o escolhido. Já viu? Dá uma nota rapidinho.`, a: `<button class="btn ghost" data-act="log-chosen">Dar nota</button>` });
  const wantMine = state.myList.filter(w => w.level >= 3);
  const want = state.watch.filter(w => (state.interest.find(x => x.watch_id === w.id && x.user_id === state.user.id)?.level || 0) >= 3);
  if (wantMine[0]) out.push({ t: `${wantMine[0].title} está na sua lista como "quero muito".`, a: `<button class="btn ghost" data-mine-item="${esc(wantMine[0].id)}">Ver</button>` });
  else if (want[0]) out.push({ t: `${want[0].title} está na lista ${solo() ? 'sua' : 'de vocês'} como "quero muito".`, a: `<button class="btn ghost" data-watch="${esc(want[0].id)}">Ver</button>` });
  return out.slice(0, 3);
}
function nudgeBox() {
  if (!prefs.foco) return '';
  const day = Math.floor(Date.now() / 864e5);
  const items = nudges();
  return `<section class="nudges"><p class="carinho">${esc(CARINHO[day % CARINHO.length])}</p>
    ${items.map(n => `<div class="nudge"><span>${esc(n.t)}</span>${n.a}</div>`).join('')}</section>`;
}
// Meus streamings (opcional): quem não marcar nada continua vendo tudo igual
const SERVICES = [
  ['netflix', 'Netflix', /netflix/i], ['prime', 'Prime Video', /amazon prime|prime video/i], ['disney', 'Disney+', /disney/i],
  ['max', 'Max', /^max\b|hbo/i], ['globoplay', 'Globoplay', /globoplay/i], ['apple', 'Apple TV+', /apple tv/i],
  ['paramount', 'Paramount+', /paramount/i], ['crunchyroll', 'Crunchyroll', /crunchyroll/i], ['mubi', 'MUBI', /mubi/i],
  ['telecine', 'Telecine', /telecine/i], ['claro', 'Claro TV+', /claro/i], ['pluto', 'Pluto TV (grátis)', /pluto/i],
];
const myServices = () => myTaste?.services || [];
const ownedIn = provs => (provs || []).filter(p => SERVICES.some(([id, , re]) => myServices().includes(id) && re.test(p)));
async function withProviders(list) {
  if (!myServices().length) return list;
  const out = await Promise.all(list.map(async x => ({ ...x, prov: x.prov || await movies.providers(x.media_type, x.tmdb_id).catch(() => []) })));
  // Prioriza o que está nos meus streamings, sem esconder o resto (ordem estável)
  return out.map((x, i) => ({ x, i, m: ownedIn(x.prov).length ? 0 : 1 })).sort((a, b) => a.m - b.m || a.i - b.i).map(o => o.x);
}
const onMine = x => { const o = ownedIn(x.prov); return o.length ? `<span class="on-mine">▶ ${esc(o[0])}</span>` : ''; };
const pub = v => `<b class="pub-n">★ ${(Math.round(v * 10) / 10).toFixed(1).replace('.', ',')}</b>`;
const fmt = r => r == null ? '–' : (Math.round(r * 10) / 10).toString().replace('.', ',');
const avg = xs => xs.length ? xs.reduce((a, b) => a + b, 0) / xs.length : null;
const kind = t => t.media_type === 'tv' ? 'Série' : 'Filme';
const dateBR = d => { if (!d) return ''; const [y, m, dd] = d.split('-').map(Number); return new Date(y, m - 1, dd).toLocaleDateString('pt-BR', { day: 'numeric', month: 'short' }).replace('.', ''); };
const localToday = () => { const x = new Date(); return `${x.getFullYear()}-${String(x.getMonth() + 1).padStart(2, '0')}-${String(x.getDate()).padStart(2, '0')}`; };

const WORDS = [[2, 'Nem a pau'], [4, 'Fraquinho'], [6, 'Ok'], [7.5, 'Bom'], [8.5, 'Muito bom'], [9.5, 'Incrível'], [10, 'Obra-prima']];
const word = r => WORDS.find(([max]) => r <= max)?.[1] || '';
const PRESET_TAGS = ['chorei', 'ri muito', 'neurônios compartidos', 'plot twist', 'dormi', 'rever', 'obra-prima', 'tenso', 'trilha sonora', 'conforto', 'de buenas', 'a verdade tem que ser dita'];
const COLORS = ['#0abab5', '#e0913f', '#d9577a', '#7c6cf0', '#3f9b5a', '#2a1a12'];

function hue(n) { return (Number(String(n).replace(/\D/g, '').slice(-6)) * 47) % 360; }
function poster(t, size) {
  const src = img(t.poster_path, size);
  if (src) return `<div class="poster"><img src="${esc(src)}" alt="" loading="lazy"></div>`;
  const h = hue(t.tmdb_id);
  return `<div class="poster"><div class="ph" style="background:linear-gradient(160deg,hsl(${h} 62% 62%),hsl(${(h + 40) % 360} 55% 38%));color:#fff">${esc(t.title)}</div></div>`;
}
const score = (r, label = '') => r == null ? `<span class="score none">sem nota</span>` : `<span class="score">${fmt(r)}<small>${label || '/10'}</small></span>`;

const reelArt = (cls = 'reel') => `<svg class="${cls}" viewBox="0 0 120 200" aria-hidden="true"><g fill="none" stroke="currentColor" stroke-width="8"><circle cx="60" cy="52" r="44"/><circle cx="60" cy="148" r="44"/></g><g fill="currentColor"><circle cx="60" cy="52" r="8"/><circle cx="60" cy="24" r="9"/><circle cx="60" cy="80" r="9"/><circle cx="32" cy="52" r="9"/><circle cx="88" cy="52" r="9"/><circle cx="60" cy="148" r="8"/><circle cx="60" cy="120" r="9"/><circle cx="60" cy="176" r="9"/><circle cx="32" cy="148" r="9"/><circle cx="88" cy="148" r="9"/></g></svg>`;

const MODE_ART = {
  debuenas: `<svg viewBox="0 0 120 64" aria-hidden="true"><path d="M14 6v54M106 6v54" stroke="var(--ink)" stroke-width="4" stroke-linecap="round"/><path d="M14 20c20 26 72 26 92 0" fill="none" stroke="var(--ink)" stroke-width="1.6"/><path d="M14 20c22 34 70 34 92 0-20 18-72 18-92 0z" fill="currentColor"/><circle cx="96" cy="10" r="6" fill="var(--caramel)"/><path d="M48 30c2-3 8-3 10 0" fill="none" stroke="var(--ink)" stroke-width="2" stroke-linecap="round"/><text x="70" y="22" font-size="11" font-weight="800" fill="var(--ink)" font-family="system-ui">z z</text></svg>`,
  advogada: `<svg viewBox="0 0 120 64" aria-hidden="true"><rect x="58" y="8" width="4" height="46" rx="2" fill="var(--ink)"/><rect x="42" y="54" width="36" height="6" rx="3" fill="var(--ink)"/><path d="M30 14h60" stroke="var(--ink)" stroke-width="4" stroke-linecap="round"/><circle cx="60" cy="8" r="4" fill="var(--caramel)"/><path d="M32 14l-8 20M32 14l8 20M88 14l-8 20M88 14l8 20" stroke="var(--ink)" stroke-width="1.4"/><path d="M22 34h20c0 6-4 9-10 9s-10-3-10-9zM78 34h20c0 6-4 9-10 9s-10-3-10-9z" fill="currentColor"/></svg>`,
  kickinho: `<svg viewBox="0 0 120 64" aria-hidden="true"><path d="M8 44c0-7 3-11 10-12l14-3 14-12c3-2 6-3 10-3h26c5 0 9 2 12 6l8 10 8 2c4 1 6 4 6 8v6c0 2-1 3-3 3H11c-2 0-3-1-3-3z" fill="currentColor"/><path d="M50 19h14v12H38zM68 19h16c3 0 5 1 7 3l6 9H68z" fill="var(--bg)" opacity=".85"/><rect x="104" y="36" width="8" height="4" rx="2" fill="var(--caramel)"/><circle cx="32" cy="50" r="10" fill="var(--ink)"/><circle cx="32" cy="50" r="4" fill="var(--bg)"/><circle cx="92" cy="50" r="10" fill="var(--ink)"/><circle cx="92" cy="50" r="4" fill="var(--bg)"/><path d="M0 30h10M2 38h8M4 22h8" stroke="var(--caramel)" stroke-width="3" stroke-linecap="round"/></svg>`,
  cafezinho: `<svg viewBox="0 0 120 64" aria-hidden="true"><path d="M30 24h52v14c0 12-10 22-22 22h-8c-12 0-22-10-22-22z" fill="currentColor"/><path d="M82 28h6a9 9 0 0 1 0 18h-8" fill="none" stroke="currentColor" stroke-width="6"/><rect x="22" y="58" width="68" height="5" rx="2.5" fill="var(--ink)"/><path d="M46 4c-4 5 4 8 0 14M58 2c-4 6 4 9 0 16M70 4c-4 5 4 8 0 14" fill="none" stroke="var(--caramel)" stroke-width="3.4" stroke-linecap="round"/></svg>`,
  pendulo: `<svg viewBox="0 0 120 64" aria-hidden="true"><rect x="14" y="2" width="92" height="5" rx="2.5" fill="var(--ink)"/><g stroke="var(--ink)" stroke-width="1.6"><path d="M12 6 22 44"/><path d="M38 6v38M52 6v38M66 6v38M80 6v38"/></g><circle cx="22" cy="46" r="7" fill="var(--caramel)"/><circle cx="38" cy="50" r="7" fill="currentColor"/><circle cx="52" cy="50" r="7" fill="currentColor"/><circle cx="66" cy="50" r="7" fill="currentColor"/><circle cx="80" cy="50" r="7" fill="currentColor"/><rect x="10" y="60" width="100" height="4" rx="2" fill="var(--ink)"/></svg>`,
};

let toastT;
function toast(msg) { const t = $('#toast'); t.textContent = msg; t.classList.add('on'); clearTimeout(toastT); toastT = setTimeout(() => t.classList.remove('on'), 2400); }
const fail = e => { console.error(e); toast(e?.message?.includes('TMDB') ? 'Não consegui falar com a base de filmes.' : 'Algo deu errado. Tenta de novo?'); };

/* ---------------- Painel (sheet) ---------------- */
const wrap = $('#sheet-wrap'), sheet = $('#sheet');
let onSheetClose = null;
function openSheet(html, mount) {
  sheet.innerHTML = html;
  wrap.hidden = false; wrap.classList.remove('closing');
  document.body.style.overflow = 'hidden';
  mount?.(sheet);
  setTimeout(() => (sheet.querySelector('[autofocus]') || sheet).focus?.(), 60);
}
function closeSheet() {
  if (wrap.hidden) return;
  wrap.classList.add('closing');
  setTimeout(() => { wrap.hidden = true; sheet.innerHTML = ''; document.body.style.overflow = ''; onSheetClose?.(); onSheetClose = null; }, 230);
}
wrap.addEventListener('click', e => { if (e.target.closest('[data-close]')) closeSheet(); });
addEventListener('keydown', e => { if (e.key === 'Escape') closeSheet(); });
const head = title => `<div class="sheet-head"><h2>${esc(title)}</h2><button class="close" data-close aria-label="Fechar">×</button></div>`;

/* ---------------- Busca ---------------- */
function searchSheet() {
  openSheet(`${head('Buscar')}
    <input type="search" id="q" placeholder="Filme ou série" autocomplete="off" autofocus enterkeyhint="search">
    ${!demo && !tmdbConfigured ? '<p class="err" style="margin-top:10px">Falta a chave do TMDB no config.js.</p>' : ''}
    <p class="muted small" id="q-hint" style="margin-top:10px">Em alta esta semana</p>
    <div class="results" id="res"></div>`, s => {
    const res = $('#res', s), hint = $('#q-hint', s);
    const show = list => { res.innerHTML = list.slice(0, 20).map((t, i) => `<button class="result" style="--i:${i}" data-i="${i}">${poster(t, 'w92')}<div><h3>${esc(t.title)}</h3><span class="kind">${kind(t)}${t.year ? ' · ' + t.year : ''}</span></div>${status(t)}</button>`).join('') || `<p class="muted">${Math.random() < .35 ? '<b>No conoco.</b> ' : ''}Nada encontrado. Tenta outro nome?</p>`; res.onclick = e => { const b = e.target.closest('.result'); if (b) titleSheet(list[+b.dataset.i]); }; };
    movies.trending().then(show).catch(() => { hint.textContent = 'Digite o nome de um filme ou série.'; });
    let t;
    $('#q', s).addEventListener('input', e => {
      clearTimeout(t); const q = e.target.value.trim();
      t = setTimeout(() => { if (q.length < 2) return; hint.textContent = 'Resultados'; movies.search(q).then(show).catch(fail); }, 300);
    });
  });
}
function status(t) {
  const k = key(t);
  if (state.entries.some(e => e.user_id === state.user.id && key(e) === k)) return '<span class="tag">vi</span>';
  if (state.watch.some(w => key(w) === k) || state.myList.some(w => key(w) === k)) return '<span class="tag">na lista</span>';
  return '';
}

/* ---------------- Detalhe de um título ---------------- */
async function titleSheet(t) {
  const k = key(t);
  const mine = () => state.entries.find(e => e.user_id === state.user.id && key(e) === k);
  const render = d => {
    const w = state.watch.find(x => key(x) === k);
    const others = state.entries.filter(e => key(e) === k);
    return `${head(kind(d))}
    <div class="detail">${poster(d, 'w342')}
      <div class="meta"><h2>${esc(d.title)}</h2>
        <p class="muted">${[d.year, d.runtime ? d.runtime + ' min' : '', d.seasons ? d.seasons + ' temporadas' : ''].filter(Boolean).map(esc).join(' · ')}</p>
        ${d.genres?.length ? `<p class="small muted">${d.genres.map(esc).join(', ')}</p>` : ''}
        ${d.vote ? `<p class="pub" title="Média de quem avaliou no TMDB, o público geral">${pub(d.vote)}<span>nota do público</span></p>` : ''}
        ${others.map(e => `<div class="who-rated"><div class="row" style="display:flex;gap:8px;align-items:center">${blind(e) ? '<span class="score none">?</span>' : score(e.rating)}<span class="small"><b>${e.user_id === state.user.id ? 'Você' : esc(first(person(e.user_id)))}</b>${blind(e) ? ' · às cegas' : e.progress ? ' · ' + esc(progressText(e.progress)) : ''}${e.watched_on ? ' · ' + dateBR(e.watched_on) : ''}</span></div>${!blind(e) && e.comment ? `<p class="small muted">“${esc(e.comment)}”</p>` : ''}</div>`).join('')}
      </div>
      ${d.media_type === 'tv' ? `<div class="overview">${evolution(d, d.season_list)}</div>` : ''}
      ${d.overview ? `<p class="overview">${esc(d.overview)}</p>` : ''}
      ${d.providers?.length ? `<div class="overview"><p class="small muted" style="margin-bottom:6px">Onde ver no Brasil</p><div class="providers">${d.providers.map(p => `<span class="${ownedIn([p]).length ? 'mine' : ''}">${ownedIn([p]).length ? '✓ ' : ''}${esc(p)}</span>`).join('')}</div>${ownedIn(d.providers).length ? '<p class="small ok" style="margin-top:6px">Está num streaming que você tem!</p>' : ''}</div>`
        : Array.isArray(d.providers) ? (() => { const al = myAlert(d); return `<div class="overview stream-box"><p class="small muted">Ainda não está em nenhum streaming no Brasil${d.year && d.year >= new Date().getFullYear() - 1 ? ' (talvez ainda esteja no cinema)' : ''}.</p>
          <button class="btn ${al ? 'ghost' : 'dark'} block" id="b-alert">${al ? '🔔 Aviso ligado · toque para desligar' : '🔔 Me avise quando chegar no streaming'}</button></div>`; })() : ''}
    </div>
    <div class="btns">
      <button class="btn" id="b-log">${mine() ? 'Editar minha nota' : 'Já vi'}</button>
      ${!personal() ? (w ? '<button class="btn ghost" id="b-list">Na lista ✓</button>' : '<button class="btn dark" id="b-want">Quero ver</button>')
        : myItem(d) ? `<button class="btn ghost" id="b-mylist">${solo() ? 'Na lista ✓' : 'Na minha lista ✓'}</button>` : `<button class="btn dark" id="b-mywant">${solo() ? 'Quero ver' : 'Minha lista'}</button>`}
    </div>
    ${personal() && !solo() ? `<div class="btns" style="margin-top:8px">${w ? `<button class="btn ghost" id="b-list">Na lista de vocês ✓</button>` : `<button class="btn ghost" id="b-want">💞 Lista de vocês</button>`}</div>` : ''}
    ${targets().length ? '<button class="btn ghost block" id="b-ind" style="margin-top:8px">💌 Indicar pra um amigo</button>' : ''}`;
  };
  let d = t;
  const others = () => state.entries.filter(e => key(e) === k);
  const mount = s => {
    $('#b-log', s).onclick = () => logSheet(d, mine(), others().some(e => e.together && e.user_id !== state.user.id) ? 'together' : undefined);
    const want = $('#b-want', s); if (want) want.onclick = async () => { want.disabled = true; try { await watch.add(d, 2); toast(solo() ? 'Foi para a sua lista' : 'Foi para a lista de vocês 💞'); closeSheet(); } catch (e) { fail(e); want.disabled = false; } };
    const list = $('#b-list', s); if (list) list.onclick = () => watchSheet(state.watch.find(x => key(x) === k));
    const ib = $('#b-ind', s); if (ib) ib.onclick = () => indicateSheet(d);
    const mw = $('#b-mywant', s); if (mw) mw.onclick = async () => { mw.disabled = true; try { await myList.add(d, 2); toast('Foi para a sua lista'); closeSheet(); setTimeout(listMatchCheck, 600, d); } catch (e) { fail(e); mw.disabled = false; } };
    const ml = $('#b-mylist', s); if (ml) ml.onclick = () => mySheet(myItem(d));
    const ab = $('#b-alert', s); if (ab) ab.onclick = async () => {
      ab.disabled = true;
      try {
        if (myAlert(d)) { await alerts.remove(d); toast('Aviso desligado'); }
        else { await alerts.add(d); toast('Combinado! Eu te aviso quando chegar.'); }
        if (!wrap.hidden) { sheet.innerHTML = render(d); mount(sheet); }
      } catch (e) { toast(/stream_alerts|relation|schema/i.test(e.message || '') ? 'Essa função ainda não foi ligada no banco.' : 'Não deu certo. Tenta de novo?'); ab.disabled = false; }
    };
  };
  openSheet(render(d), mount);
  try { d = { ...t, ...(await movies.details(t.media_type, t.tmdb_id)) }; if (!wrap.hidden) { sheet.innerHTML = render(d); mount(sheet); } } catch (e) { console.warn(e); }
}

/* ---------------- Registrar o que vi ---------------- */
function tagEditor(root, initial) {
  let tags = [...initial];
  const box = $('.tag-input', root), inp = $('input', box), sug = $('.suggest', root);
  const mine = [...new Set(state.entries.filter(e => e.user_id === state.user.id).flatMap(e => e.tags).concat(PRESET_TAGS))];
  const draw = () => {
    $$('.tag', box).forEach(x => x.remove());
    inp.insertAdjacentHTML('beforebegin', tags.map((t, i) => `<span class="tag">${esc(t)}<button type="button" data-x="${i}" aria-label="Tirar ${esc(t)}">×</button></span>`).join(''));
    sug.innerHTML = mine.filter(t => !tags.includes(t)).slice(0, 10).map(t => `<button type="button" data-add="${esc(t)}">+ ${esc(t)}</button>`).join('');
  };
  const add = v => { v = v.trim().toLowerCase().slice(0, 30); if (v && !tags.includes(v)) tags.push(v); inp.value = ''; draw(); };
  box.onclick = e => { const x = e.target.closest('[data-x]'); if (x) { tags.splice(+x.dataset.x, 1); draw(); } else inp.focus(); };
  sug.onclick = e => { const a = e.target.closest('[data-add]'); if (a) add(a.dataset.add); };
  inp.onkeydown = e => { if (e.key === 'Enter' || e.key === ',') { e.preventDefault(); add(inp.value); } else if (e.key === 'Backspace' && !inp.value && tags.length) { tags.pop(); draw(); } };
  draw();
  return () => (inp.value.trim() && add(inp.value), tags);
}
function rateSlider(root, value) {
  const r = $('input[type=range]', root), n = $('.rate-num', root), w = $('.rate-word', root);
  const upd = () => { const v = +r.value; n.textContent = fmt(v); w.textContent = word(v); r.style.setProperty('--p', v * 10 + '%'); };
  r.value = value ?? 7; r.oninput = upd; upd();
  return () => +r.value;
}
const rateHTML = `<div class="rate"><div class="rate-top"><span class="rate-num">7</span><span class="rate-word"></span></div>
  <input type="range" id="rating" min="0" max="10" step="0.5" aria-label="Nota de 0 a 10"></div>`;
const tagsHTML = `<div class="f" style="display:grid;gap:6px"><span style="font-weight:600;font-size:15px">Tags</span>
  <div class="tag-input"><input type="text" id="tag-new" placeholder="Escreva e aperte Enter" enterkeyhint="done" autocomplete="off"></div><div class="suggest"></div></div>`;

function logSheet(t, entry, after) {
  const k = key(t);
  const w = state.watch.find(x => key(x) === k);
  const tv = t.media_type === 'tv';
  const p = partner();
  const pr = entry?.progress || { season: 1, episode: 1, status: 'watching' };
  openSheet(`${head(entry ? 'Minha opinião' : 'Já vi')}
    <p class="muted" style="margin:-6px 0 14px">${esc(t.title)}${t.year ? ' · ' + t.year : ''}</p>
    <form class="form" id="f-log">
      ${tv ? `<div class="f" style="display:grid;gap:8px"><span style="font-weight:600;font-size:15px">Onde você está</span>
        <div class="seg" style="grid-template-columns:repeat(3,1fr)" id="pr-st">${Object.entries(STATUS).map(([v, l]) => `<button type="button" data-st="${v}" aria-pressed="${pr.status === v}">${l}</button>`).join('')}</div>
        <div class="pr-row"><label>Temporada<select id="pr-s"></select></label><label>Episódio<input type="number" id="pr-e" min="1" max="99" inputmode="numeric" value="${esc(pr.episode || 1)}"></label></div></div>
        <div class="f" style="display:grid;gap:6px"><span style="font-weight:600;font-size:15px">Nota por temporada</span><div id="seasons" class="seasons"><p class="muted small">Carregando temporadas…</p></div></div>` : ''}
      ${tv ? '<p style="font-weight:600;font-size:15px;margin-bottom:-8px">Nota geral da série</p>' : ''}
      ${rateHTML}
      <label class="f">Comentário<textarea id="comment" placeholder="${esc(['O que você achou? Sem filtro.', 'A verdade tem que ser dita…', 'Valeu a pipoca?', 'Conta tudo. Ninguém vai julgar (muito).'][Math.floor(Math.random() * 4)])}">${esc(entry?.comment || '')}</textarea></label>
      ${tagsHTML}
      <label class="switch"><span>Vimos juntos</span><input type="checkbox" id="together" ${entry?.together || after === 'together' ? 'checked' : ''}></label>
      <label class="switch"><span>Só pra mim<small>${p ? esc(first(p)) + ' e seus amigos não veem' : 'seus amigos não veem'}</small></span><input type="checkbox" id="private" ${entry?.private ? 'checked' : ''}></label>
      <div class="f"><span style="font-weight:600;font-size:15px">Quando você assistiu?</span>
        <input type="date" id="watched" value="${esc(entry ? entry.watched_on || '' : localToday())}" ${entry && !entry.watched_on ? 'disabled' : ''}>
        <label class="check"><input type="checkbox" id="nodate" ${entry && !entry.watched_on ? 'checked' : ''}><span>Não lembro a data</span></label></div>
      <button class="btn block" id="save">Salvar</button>
      ${entry ? '<button type="button" class="btn danger" id="del">Apagar meu registro</button>' : ''}
    </form>`, s => {
    const rate = rateSlider(s, entry?.rating), tags = tagEditor(s, entry?.tags || []);
    $('#nodate', s).onchange = e => { const w = $('#watched', s); w.disabled = e.target.checked; if (!e.target.checked && !w.value) w.value = localToday(); };
    let overallTouched = entry?.rating != null;
    $('#rating', s).addEventListener('input', () => { overallTouched = true; });
    const sr = { ...(entry?.season_ratings || {}) };
    let status = pr.status;
    if (tv) {
      $('#pr-st', s).onclick = e => { const b = e.target.closest('[data-st]'); if (!b) return; status = b.dataset.st; $$('#pr-st button', s).forEach(x => x.setAttribute('aria-pressed', x === b)); };
      const fill = list => {
        const n = Math.max(list.length, ...seasonKeys(entry), 1);
        $('#pr-s', s).innerHTML = Array.from({ length: n }, (_, i) => `<option value="${i + 1}" ${i + 1 === (pr.season || 1) ? 'selected' : ''}>${i + 1}</option>`).join('');
        $('#seasons', s).innerHTML = Array.from({ length: n }, (_, i) => i + 1).map(n => `<div class="srow"><span>T${n}${list[n - 1]?.year ? `<small>${list[n - 1].year}</small>` : ''}</span>
          <input type="range" min="0" max="10" step="0.5" data-s="${n}" value="${sr[n] ?? 7}" class="${sr[n] == null ? 'unset' : ''}" aria-label="Nota da temporada ${n}">
          <b>${sr[n] == null ? '–' : fmt(sr[n])}</b><button type="button" class="sx" data-x="${n}" aria-label="Tirar nota da temporada ${n}">×</button></div>`).join('');
      };
      const syncOverall = () => { const v = Object.values(sr); if (!overallTouched && v.length) { const r = $('#rating', s); r.value = Math.round(avg(v) * 2) / 2; r.dispatchEvent(new Event('input')); overallTouched = false; } };
      $('#seasons', s).addEventListener('input', e => { const r = e.target.closest('[data-s]'); if (!r) return; sr[r.dataset.s] = +r.value; r.classList.remove('unset'); r.nextElementSibling.textContent = fmt(+r.value); r.style.setProperty('--p', r.value * 10 + '%'); syncOverall(); });
      $('#seasons', s).addEventListener('click', e => { const x = e.target.closest('[data-x]'); if (!x) return; delete sr[x.dataset.x]; const r = x.parentElement.querySelector('input'); r.classList.add('unset'); x.previousElementSibling.textContent = '–'; syncOverall(); });
      (t.season_list ? Promise.resolve(t) : movies.details('tv', t.tmdb_id)).then(d => fill(d.season_list || [])).catch(() => fill([]));
    }
    $('#f-log', s).onsubmit = async e => {
      e.preventDefault(); const b = $('#save', s); b.disabled = true;
      const together = $('#together', s).checked;
      const partnerEntry = state.entries.find(x => p && x.user_id === p.id && key(x) === k);
      const wasBlind = !entry && together && partnerEntry && !partnerEntry.private;
      const f = { rating: rate(), comment: $('#comment', s).value.trim(), tags: tags(), together, private: $('#private', s).checked, watched_on: $('#nodate', s).checked ? null : ($('#watched', s).value || null) };
      if (tv) Object.assign(f, { season_ratings: sr, progress: { season: +$('#pr-s', s).value || 1, episode: +$('#pr-e', s).value || 1, status } });
      try {
        await entries.save(t, f);
        if (w && together && (!tv || status === 'done')) await watch.remove(w.id);
        { const mi = myItem(t); if (mi && (!tv || status === 'done')) await myList.remove(mi.id).catch(console.warn); }
        if (wasBlind) return revealSheet(t);
        const fun = !entry && afterRating(f.rating, first(me()), state.entries.filter(x => x.user_id === state.user.id).length);
        toast(fun || (f.private ? 'Salvo só pra você.' : together ? 'Salvo. Já aparece na aba de vocês.' : 'Salvo no seu diário.'));
        if (fun && f.rating === 10) confetti();
        closeSheet();
      } catch (err) { fail(err); b.disabled = false; }
    };
    const del = $('#del', s); if (del) del.onclick = async () => { if (del.dataset.sure) { await entries.remove(entry.id).catch(fail); toast('Apagado'); closeSheet(); } else { del.dataset.sure = 1; del.textContent = 'Toque de novo para apagar'; } };
  });
}

/* ---------------- Revelar notas às cegas ---------------- */
function revealSheet(t) {
  const a = myEntry(t), p = partner(), b = state.entries.find(e => e.user_id === p?.id && key(e) === key(t));
  if (!a || !b) return closeSheet();
  const d = Math.abs((a.rating ?? 0) - (b.rating ?? 0));
  const verdict = revealVerdict(a.rating, b.rating, [first(me()), first(p)]);
  openSheet(`${head('Revelado!')}
    <div class="reveal">${[[me(), a], [p, b]].map(([m, e], i) => `<div class="rcard" style="--i:${i};--c:${esc(m.color)}"><small>${esc(first(m))}</small><b>${fmt(e.rating)}</b><p>${esc(e.comment || 'sem comentário')}</p></div>`).join('')}</div>
    <h2 style="text-align:center;margin:18px 0 6px">${verdict}</h2>
    <p class="muted" style="text-align:center;margin-bottom:16px">${esc(t.title)}</p>
    <div class="btns"><button class="btn" id="rv-c">Dar a nota do casal</button><button class="btn ghost" data-close>Depois</button></div>`, s => {
    if (d <= 1) setTimeout(confetti, 500);
    $('#rv-c', s).onclick = () => coupleSheet(t);
  });
}

/* ---------------- Opinião do casal ---------------- */
function coupleSheet(item) {
  if (!myEntry(item) && state.entries.some(e => blind(e) && key(e) === key(item))) {
    const p = partner();
    return openSheet(`${head('Nota às cegas')}
      <div class="empty-state" style="box-shadow:none"><span class="blind-q">?</span><h2>${esc(first(p))} já deu nota</h2>
      <p>A nota fica escondida até você dar a sua, para um não influenciar o outro. Depois vocês revelam juntos.</p>
      <button class="btn block" id="bl-go">Dar minha nota</button></div>`, s => { $('#bl-go', s).onclick = () => logSheet(item, null, 'together'); });
  }
  const sr = state.shared.find(x => key(x) === key(item));
  const ents = state.members.map(m => ({ m, e: state.entries.find(e => e.user_id === m.id && key(e) === key(item)) }));
  openSheet(`${head('Opinião do casal')}
    <p class="muted" style="margin:-6px 0 14px">${esc(item.title)}</p>
    <div class="duo" style="grid-template-columns:1fr;box-shadow:none;padding:0;background:none;animation:none"><div class="people">
      ${ents.map(({ m, e }) => `<div class="person"><small>${esc(first(m))}</small><b>${e ? fmt(e.rating) : '–'}</b><small>${esc(e?.comment || (e ? 'sem comentário' : 'ainda não deu nota'))}</small></div>`).join('')}
    </div></div>
    <form class="form" id="f-c" style="margin-top:16px">
      ${rateHTML}
      <label class="f">O que vocês dois acharam<textarea id="ccomment" placeholder="A opinião de vocês, juntos.">${esc(sr?.comment || '')}</textarea></label>
      ${tagsHTML}
      <button class="btn block" id="csave">Salvar opinião do casal</button>
    </form>`, s => {
    const both = ents.map(x => x.e?.rating).filter(x => x != null);
    const rate = rateSlider(s, sr?.rating ?? (both.length ? Math.round(avg(both) * 2) / 2 : 8));
    const tags = tagEditor(s, sr?.tags || [...new Set(ents.flatMap(x => x.e?.tags || []))].slice(0, 3));
    $('#f-c', s).onsubmit = async e => {
      e.preventDefault(); $('#csave', s).disabled = true;
      try { await shared.save(item, { rating: rate(), comment: $('#ccomment', s).value.trim(), tags: tags(), watched_on: sr?.watched_on || ents.find(x => x.e)?.e.watched_on || localToday() }); toast('Opinião do casal salva'); closeSheet(); }
      catch (err) { fail(err); $('#csave', s).disabled = false; }
    };
  });
}

/* ---------------- Item da lista ---------------- */
const LEVELS = ['Tanto faz', 'Quero', 'Quero muito'];
// Lista pessoal (aba Lista) x lista do casal (aba do casal)
const personal = () => state.personalOK;
const myItem = t => state.myList.find(x => key(x) === key(t));
const ourItem = t => state.watch.find(x => key(x) === key(t));
function mySheet(w) {
  if (!w) return;
  openSheet(`${head('Minha lista')}
    <div class="detail">${poster(w, 'w342')}<div class="meta"><h2>${esc(w.title)}</h2>
      <p class="muted">${kind(w)}${w.year ? ' · ' + w.year : ''}${w.runtime ? ' · ' + w.runtime + ' min' : ''}</p>
      ${w.note ? `<p class="small">“${esc(w.note)}”</p>` : ''}
    </div></div>
    <p style="font-weight:600;margin-bottom:8px">Quanto você quer ver?</p>
    <div class="seg" style="grid-template-columns:repeat(3,1fr);margin-bottom:16px" id="lv">
      ${LEVELS.map((l, i) => `<button type="button" aria-pressed="${w.level === i + 1}" data-l="${i + 1}">${l}</button>`).join('')}
    </div>
    <div class="btns"><button class="btn" id="seen">Já vi!</button><button class="btn ghost" id="info">Detalhes</button></div>
    ${!solo() ? `<button class="btn ghost block" id="to-ours" style="margin-top:6px">${ourItem(w) ? 'Já está na lista de vocês ✓' : '💞 Passar pra lista de vocês'}</button>` : ''}
    <button class="btn danger block" id="out" style="margin-top:6px">Tirar da minha lista</button>`, s => {
    $('#lv', s).onclick = async e => { const b = e.target.closest('[data-l]'); if (!b) return; $$('#lv button', s).forEach(x => x.setAttribute('aria-pressed', x === b)); await myList.level(w.id, +b.dataset.l).catch(fail); };
    $('#seen', s).onclick = () => logSheet(w, state.entries.find(e => e.user_id === state.user.id && key(e) === key(w)));
    $('#info', s).onclick = () => titleSheet(w);
    const to = $('#to-ours', s); if (to) to.onclick = async () => { if (ourItem(w)) return; to.disabled = true; try { await watch.add(w, w.level || 2, w.note || null); await myList.remove(w.id); toast('Foi pra lista de vocês 💞'); closeSheet(); } catch (e) { fail(e); to.disabled = false; } };
    $('#out', s).onclick = async e => { const b = e.currentTarget; if (!b.dataset.sure) { b.dataset.sure = 1; b.textContent = 'Toque de novo para tirar'; return; } await myList.remove(w.id).catch(fail); toast('Saiu da sua lista'); closeSheet(); };
  });
}
function watchSheet(w) {
  if (!w) return;
  const lv = id => state.interest.find(i => i.watch_id === w.id && i.user_id === id)?.level;
  const p = partner();
  openSheet(`${head(solo() ? 'Quero ver' : 'Queremos ver')}
    <div class="detail">${poster(w, 'w342')}<div class="meta"><h2>${esc(w.title)}</h2>
      <p class="muted">${kind(w)}${w.year ? ' · ' + w.year : ''}${w.runtime ? ' · ' + w.runtime + ' min' : ''}</p>
      <p class="small muted">Sugerido por ${esc(first(person(w.suggested_by)))}</p>
      ${w.note ? `<p class="small">“${esc(w.note)}”</p>` : ''}
      ${p ? `<p class="small"><b>${esc(first(p))}:</b> ${lv(p.id) ? LEVELS[lv(p.id) - 1] : 'ainda não disse'}</p>` : ''}
    </div></div>
    <p style="font-weight:600;margin-bottom:8px">Quanto você quer ver?</p>
    <div class="seg" style="grid-template-columns:repeat(3,1fr);margin-bottom:16px" id="lv">
      ${LEVELS.map((l, i) => `<button type="button" aria-pressed="${lv(state.user.id) === i + 1}" data-l="${i + 1}">${l}</button>`).join('')}
    </div>
    <div class="btns"><button class="btn" id="seen">${solo() ? 'Já vi!' : 'Assistimos!'}</button><button class="btn ghost" id="info">Detalhes</button></div>
    <button class="btn danger block" id="rm" style="margin-top:6px">Tirar da lista</button>`, s => {
    $('#lv', s).onclick = async e => { const b = e.target.closest('[data-l]'); if (!b) return; $$('#lv button', s).forEach(x => x.setAttribute('aria-pressed', x === b)); await watch.interest(w.id, +b.dataset.l).catch(fail); };
    $('#seen', s).onclick = () => logSheet(w, state.entries.find(e => e.user_id === state.user.id && key(e) === key(w)), solo() ? undefined : 'together');
    $('#info', s).onclick = () => titleSheet(w);
    $('#rm', s).onclick = async e => { const b = e.currentTarget; if (!b.dataset.sure) { b.dataset.sure = 1; b.textContent = 'Toque de novo para tirar'; return; } await watch.remove(w.id).catch(fail); toast('Saiu da lista'); closeSheet(); };
  });
}

/* ---------------- Personalizar o casal ---------------- */
const COUPLE_COLORS = ['#0abab5', '#e0913f', '#d9577a', '#7c6cf0', '#6b4430', '#3f9b5a'];
function customSheet() {
  const c = state.couple;
  openSheet(`${head('Personalizar')}
    <form class="form" id="f-cp">
      <label class="f">Nome do casal<input type="text" id="cp-name" value="${esc(c.name)}" maxlength="40"></label>
      <label class="f">Frase de vocês<input type="text" id="cp-tag" value="${esc(c.tagline || '')}" maxlength="80" placeholder="Ex.: neurônios compartidos, pipoca dividida"></label>
      <label class="f">Juntos desde<input type="date" id="cp-since" value="${esc(c.since || '')}"></label>
      <div class="f" style="display:grid;gap:6px"><span style="font-weight:600;font-size:15px">Cor da aba</span>
        <div style="display:flex;gap:10px;flex-wrap:wrap" id="cp-colors">${COUPLE_COLORS.map(x => `<button type="button" data-c="${x}" aria-label="Cor ${x}" aria-pressed="${x === (c.color || '#0abab5')}" class="swatch" style="background:${x}"></button>`).join('')}</div></div>
      <div class="f" style="display:grid;gap:6px"><span style="font-weight:600;font-size:15px">Arte da aba</span>
        <div class="art-pick" id="cp-art">${ARTS.map(a => `<button type="button" data-art="${a.id}" aria-pressed="${a.id === (c.art || 'rolos')}" style="--cc:${esc(c.color || '#0abab5')}">${coupleArt(a.id)}<span>${esc(a.label)}</span></button>`).join('')}</div></div>
      <button class="btn block">Salvar</button>
    </form>`, s => {
    let color = c.color || '#0abab5', art = c.art || 'rolos';
    $('#cp-art', s).onclick = e => { const b = e.target.closest('[data-art]'); if (!b) return; art = b.dataset.art; $$('#cp-art button', s).forEach(x => x.setAttribute('aria-pressed', x === b)); };
    $('#cp-colors', s).onclick = e => { const b = e.target.closest('[data-c]'); if (!b) return; color = b.dataset.c; $$('#cp-colors button', s).forEach(x => x.setAttribute('aria-pressed', x === b)); $$('#cp-art button', s).forEach(x => x.style.setProperty('--cc', color)); };
    $('#f-cp', s).onsubmit = async e => {
      e.preventDefault();
      try { await couples.update({ name: $('#cp-name', s).value.trim() || c.name, tagline: $('#cp-tag', s).value.trim(), since: $('#cp-since', s).value || null, color, art }); toast('Aba do casal atualizada'); closeSheet(); } catch (err) { fail(err); }
    };
  });
}

/* ---------------- Perfil e casal ---------------- */
function meSheet() {
  const m = me();
  const theme = prefs.theme || 'tiffany', deco = prefs.deco || 'claquete';
  const dIn = m.created_at ? Math.floor((Date.now() - new Date(m.created_at)) / 864e5) : null;
  openSheet(`${head('Você')}
    ${diasNaoSaoHoras(dIn) ? `<p class="muted small days-line">No Tutscine há ${dIn.toLocaleString('pt-BR')} dias. E ${esc(diasNaoSaoHoras(dIn))}</p>` : ''}
    ${festaHoje() ? `<label class="switch-row" style="margin:0 0 12px"><span><b>Enfeites de ${esc(FESTAS[festaHoje()]?.nome || 'datas')}</b><small class="muted">Decoração leve nas datas comemorativas.</small></span><input type="checkbox" id="festa-on" ${prefs.festaOff ? '' : 'checked'}></label>` : ''}
    <label class="switch-row foco-row" style="margin:0 0 16px"><span><b>Modo foco</b><small class="muted">Lembretes gentis no seu diário, recadinhos carinhosos, menos animação, letra maior e só 5 opções no O que ver? Bom pra quem se distrai fácil, ou pra qualquer um.</small></span><input type="checkbox" id="foco" ${prefs.foco ? 'checked' : ''}></label>
    <div class="me-actions"><button class="btn ghost" id="me-push">🔔 Avisos no celular</button><button class="btn ghost" id="me-code">🔑 Código de recuperação</button><button class="btn ghost" id="me-pw">🔒 Mudar senha</button><button class="btn ghost" id="me-svc">📺 Meus streamings</button><button class="btn ghost" id="me-taste">🎬 ${myTaste?.done ? 'Atualizar meu gosto' : 'Contar meu gosto'}</button></div>
    <form class="form" id="f-me">
      <label class="f">Seu nome<input type="text" id="me-name" value="${esc(m.display_name)}" autocomplete="nickname"></label>
      <label class="f">Nome do seu cantinho<input type="text" id="me-space" value="${esc(m.space_name || '')}" placeholder="${esc('Cine ' + first(m))}" maxlength="40"><small class="muted">É o título do seu diário. Seus amigos e seu par também veem.</small></label>
      <div class="f pick"><span class="lbl">Sua figurinha</span>
        <div class="stk-pick" id="stk">${STICKERS.map(x => `<button type="button" data-stk="${x.id}" aria-pressed="${x.id === (m.avatar || 'letra')}" aria-label="${esc(x.label)}" title="${esc(x.label)}" style="background:${esc(m.color)}">${x.id === 'letra' ? esc(initial(m)) : sticker(x.id)}</button>`).join('')}</div>
        <small class="muted" id="stk-name">${esc(STICKERS.find(x => x.id === (m.avatar || 'letra'))?.label || '')}</small></div>
      <div class="f pick"><span class="lbl">Sua cor</span>
        <div style="display:flex;gap:10px;flex-wrap:wrap" id="colors">${COLORS.map(c => `<button type="button" data-c="${c}" aria-label="Cor ${c}" aria-pressed="${c === m.color}" class="swatch" style="background:${c}"></button>`).join('')}</div></div>
      <button class="btn block" id="me-save">Salvar</button>
    </form>
    <h3 class="sec-s">Neste aparelho</h3>
    <div class="f pick"><span class="lbl">Tema do app</span>
      <div class="theme-pick" id="themes">${THEMES.map(t => `<button type="button" data-theme="${t.id}" aria-pressed="${t.id === theme}"><i style="background:linear-gradient(135deg,${t.c[0]} 50%,${t.c[1]} 50%)"></i>${esc(t.label)}</button>`).join('')}</div></div>
    <div class="f pick"><span class="lbl">Enfeite do topo</span>
      <div class="seg wrap" id="decos">${DECOS.map(([v, l]) => `<button type="button" data-deco="${v}" aria-pressed="${v === deco}">${l}</button>`).join('')}</div></div>
    ${demo ? `<div style="margin-top:20px;display:grid;gap:10px"><p class="muted small">Prévia com dados de exemplo, salvos só neste aparelho.</p>
      ${partner() ? `<button class="btn dark block" id="switch">Ver como ${esc(first(partner()))}</button>` : ''}<button class="btn ghost block" id="reset">Recomeçar a prévia</button></div>`
    : '<button class="btn danger block" id="out" style="margin-top:14px">Sair da conta</button>'}
    ${state.members.length > 1 ? '<button class="btn danger block" id="leave" style="margin-top:4px">Desconectar do casal</button>' : ''}`, s => {
    $('#festa-on', s)?.addEventListener('change', e => { setPref('festaOff', !e.target.checked); applyFesta(); });
    $('#me-push', s).onclick = () => { closeSheet(); setTimeout(activitySheet, 250); };
    $('#me-svc', s).onclick = () => { closeSheet(); setTimeout(servicesSheet, 250); };
    $('#me-taste', s).onclick = () => { closeSheet(); setTimeout(tasteSheet, 250); };
    $('#me-pw', s).onclick = () => { closeSheet(); setTimeout(passwordSheet, 250); };
    $('#me-code', s).onclick = async () => {
      const b = $('#me-code', s);
      if (!b.dataset.sure) { b.dataset.sure = 1; b.textContent = 'Gerar um novo? O antigo para de valer. Toque de novo'; return; }
      try { const c = await auth.recoveryCode(); closeSheet(); setTimeout(() => codeSheet(c), 250); } catch (e) { fail(e); }
    };
    $('#leave', s)?.addEventListener('click', leaveSheet);
    let color = m.color, avatar = m.avatar || 'letra';
    $('#colors', s).onclick = e => { const b = e.target.closest('[data-c]'); if (!b) return; color = b.dataset.c; $$('#colors button', s).forEach(x => x.setAttribute('aria-pressed', x === b)); $$('#stk button', s).forEach(x => x.style.background = color); };
    $('#stk', s).onclick = e => { const b = e.target.closest('[data-stk]'); if (!b) return; avatar = b.dataset.stk; $$('#stk button', s).forEach(x => x.setAttribute('aria-pressed', x === b)); $('#stk-name', s).textContent = b.title; };
    $('#themes', s).onclick = e => { const b = e.target.closest('[data-theme]'); if (!b) return; setPref('theme', b.dataset.theme); $$('#themes button', s).forEach(x => x.setAttribute('aria-pressed', x === b)); };
    $('#decos', s).onclick = e => { const b = e.target.closest('[data-deco]'); if (!b) return; setPref('deco', b.dataset.deco); $$('#decos button', s).forEach(x => x.setAttribute('aria-pressed', x === b)); lastRoute = ''; render(); };
    $('#foco', s).onchange = e => { setPref('foco', e.target.checked); applyFesta(); lastRoute = ''; render(); toast(e.target.checked ? 'Modo foco ligado. Com carinho.' : 'Modo foco desligado'); };
    $('#f-me', s).onsubmit = async e => {
      e.preventDefault();
      try { await profile.update({ display_name: $('#me-name', s).value.trim() || m.display_name, space_name: $('#me-space', s).value.trim() || null, color, avatar: avatar === 'letra' ? null : avatar }); await refresh(); lastRoute = ''; render(); toast('Salvo'); closeSheet(); } catch (err) { fail(err); }
    };
    if (demo) { $('#switch', s) && ($('#switch', s).onclick = () => { demoCtl.switchTo(); closeSheet(); go('#/u/' + state.user.id); toast('Agora você é ' + first(me())); }); $('#reset', s).onclick = demoCtl.reset; }
    else $('#out', s).onclick = () => auth.signOut().then(() => location.reload());
  });
}

/* ---------------- Aba "Pra você": indicações sem perguntas ---------------- */
let recKind = 'tudo';
function listPriority() {
  const mineLv = w => state.interest.find(x => x.watch_id === w.id && x.user_id === state.user.id)?.level ?? 0;
  const allLv = w => state.members.reduce((n, m) => n + (state.interest.find(x => x.watch_id === w.id && x.user_id === m.id)?.level ?? 0), 0);
  const mine = state.myList.filter(w => recKind === 'tudo' || w.media_type === recKind).map(w => ({ w: { ...w, mineItem: true }, s: w.level * 3 + (w.vote || 0) / 3 }));
  return state.watch.filter(w => recKind === 'tudo' || w.media_type === recKind)
    .map(w => ({ w, s: allLv(w) * 2 + mineLv(w) + (w.vote || 0) / 3 })).concat(mine.filter(x => !state.watch.some(y => key(y) === key(x.w))))
    .sort((a, b) => b.s - a.s).slice(0, 6)
    .map(({ w }) => ({ ...w, why: state.members.length > 1 && state.members.every(m => (state.interest.find(x => x.watch_id === w.id && x.user_id === m.id)?.level ?? 0) >= 2) ? 'Os dois querem ver' : (w.mineItem ? w.level : mineLv(w)) >= 3 ? 'Você quer muito' : w.mineItem || solo() ? 'Está na sua lista' : 'Está na lista de vocês' }));
}
function recsView() {
  const top = listPriority();
  return `<section class="hero tiffany">${heroArt()}<p class="eyebrow">Sem perguntas</p><h1>Pra você</h1>
      <p>Indicações pelo que você deu nota alta, pela sua lista e pelo seu gosto. Quanto mais você avalia, melhor fica.</p></section>
    <div class="chips" data-reckind>${[['tudo', 'Tudo'], ['movie', 'Filmes'], ['tv', 'Séries']].map(([v, l]) => `<button class="chip" data-rk="${v}" aria-pressed="${recKind === v}">${l}</button>`).join('')}</div>
    ${top.length ? `<h2 class="sec">Da sua lista, comece por estes</h2>
      <div class="rec-grid">${top.map((w, i) => `<button class="rec-card" style="--i:${i}" ${w.mineItem ? 'data-mine-item' : 'data-watch'}="${esc(w.id)}">${poster(w, 'w342')}<b>${esc(w.title)}</b><small>${esc(w.why)}</small></button>`).join('')}</div>` : ''}
    <div class="recs-head" style="margin-top:22px"><h2 class="sec" style="margin:0">Novidades pra você</h2><button class="btn ghost" data-act="recs-more">Outras</button></div>
    <div id="recs" class="rec-grid"><p class="muted small">Separando umas ideias…</p></div>
    <button class="link" data-act="taste">${myTaste?.done ? 'Ajustar meu gosto' : 'Conte do que você gosta (1 minuto) e as indicações melhoram'}</button>`;
}
view.addEventListener('click', e => { const b = e.target.closest('[data-rk]'); if (b) { e.stopImmediatePropagation(); recKind = b.dataset.rk; recList = []; render(); } }, true);

/* ---------------- Gosto e "Pra você" ---------------- */
let myTaste = null;
let recList = [];
async function fillRecs(fresh = false) {
  const box = $('#recs'); if (!box) return;
  if (fresh) box.innerHTML = '<p class="muted small">Buscando outras…</p>';
  try {
    const tk = recKind === 'tudo' ? myTaste : { ...(myTaste || {}), kind: recKind };
    let list = await withProviders(await recommendations(tk, { fresh, limit: 18 }));
    if (fresh && recList.length) { const old = new Set(recList.map(key)); const novos = list.filter(x => !old.has(key(x))); if (novos.length >= 4) list = novos; }
    recList = list;
    const b = $('#recs'); if (!b) return;
    b.innerHTML = list.length ? list.map((x, i) => `<div class="rec" style="--i:${i}"><button class="rec-open" data-rec="${i}">${poster(x, 'w342')}${onMine(x)}<b>${esc(x.title)}</b><small>${x.vote ? pub(x.vote) + ' · ' : ''}${esc(x.why)}</small></button><button class="rec-x" data-act="rec-hide" data-k="${esc(key(x))}" aria-label="Não me interessa">×</button></div>`).join('')
      : '<p class="muted small">Dê nota para alguns filmes ou conte seu gosto que eu começo a sugerir.</p>';
  } catch (e) { console.warn(e); const b2 = $('#recs'); if (b2) b2.innerHTML = '<p class="muted small">Não consegui buscar sugestões agora.</p>'; }
}
view.addEventListener('click', e => { const r = e.target.closest('[data-rec]'); if (r) titleSheet(recList[+r.dataset.rec]); });

// Cadastro de gosto: curto, divertido e opcional
const TASTE_V = 2; // 2 = gêneros separados (suspense ≠ terror)
// Quem já tinha conta (respondeu na versão antiga ou pulou) recebe UM convite para refazer
function tasteUpdateInvite() {
  openSheet(`${head(ei())}
    <p>O cadastro de gosto ficou mais detalhado: agora cada gênero é separado. Dá pra amar suspense e fugir de terror, curtir aventura sem tanta ação.</p>
    <p class="muted small">${myTaste?.done ? 'O que você já tinha marcado vem preenchido. É só ajustar.' : 'Leva 1 minuto e as indicações ficam bem mais certeiras.'}</p>
    <div class="btns"><button class="btn" id="tu-go">Atualizar agora</button><button class="btn ghost" data-close>Depois</button></div>
    <p class="muted small" style="text-align:center;margin-top:10px">Dá pra fazer quando quiser em Você › Atualizar meu gosto.</p>`, s => {
    $('#tu-go', s).onclick = () => { closeSheet(); setTimeout(tasteSheet, 250); };
  });
}
function tasteSheet() {
  const t = { vibes: [], nope: [], kind: 'both', origin: 'tanto', loved: [], ...(migrateTaste(myTaste) || {}) };
  let step = 0;
  const picks = { movie: null, tv: null };
  const lovedTypes = () => t.kind === 'movie' ? ['movie'] : t.kind === 'tv' ? ['tv'] : ['movie', 'tv'];
  const total = () => 3 + lovedTypes().length;
  const ofN = n => `<p class="eyebrow">${n} de ${total()}</p>`;
  const chips = (sel, avoid = []) => `<div class="vibes">${GENRES.filter(v => !avoid.includes(v.id)).map(v => `<button type="button" class="vibe" data-v="${v.id}" aria-pressed="${sel.includes(v.id)}"><span class="ge">${v.emoji}</span><span>${esc(v.label)}</span></button>`).join('')}</div>`;
  const seg = (id, val, opts) => `<div class="seg wrap" data-seg="${id}">${opts.map(([v, l]) => `<button type="button" data-v="${v}" aria-pressed="${val === v}">${l}</button>`).join('')}</div>`;
  const steps = [
    () => `<p class="taste-lead">Marca o que você curte, e o Tutscine acerta mais nas dicas.</p>${ofN(1)}<h2>Do que você gosta?</h2><p class="muted">Um gênero por vez: dá pra amar suspense e fugir de terror. Marque quantos quiser.</p>${chips(t.vibes)}`,
    () => `${ofN(2)}<h2>E o que não desce de jeito nenhum?</h2><p class="muted">A verdade tem que ser dita. Isso nunca vai aparecer nas suas sugestões. Se curte de tudo, é só seguir.</p>${chips(t.nope, t.vibes)}`,
    () => `${ofN(3)}<h2>Seu jeito de assistir</h2><p class="lbl">Filmes ou séries?</p>${seg('kind', t.kind, [['movie', 'Filmes'], ['tv', 'Séries'], ['both', 'Os dois']])}
      <p class="lbl">Nacional ou gringo?</p>${seg('origin', t.origin, [['br', 'Nacional'], ['gringo', 'Gringo'], ['tanto', 'Tanto faz']])}
      <p class="lbl">Quais streamings você tem? <span class="muted small">(opcional)</span></p>${svcChips(t.services || [])}
      <label class="switch-row foco-row"><span><b>Ligar o Modo foco?</b><small class="muted">Pra quem se distrai fácil ou tem TDAH: lembretes gentis, recadinhos carinhosos, menos animação, letra maior e menos opções por vez. Dá pra mudar quando quiser.</small></span><input type="checkbox" id="t-foco" ${prefs.foco ? 'checked' : ''}></label>`,
  ];
  // "Já vi e amei": uma página para filmes e outra para séries (só as que a pessoa assiste)
  const lovedPage = ty => {
    const n = 4 + lovedTypes().indexOf(ty), list = picks[ty];
    return `${ofN(n)}<h2>${ty === 'movie' ? 'Filmes que você já viu e amou' : 'Séries que você já viu e amou'}</h2><p class="muted">Toque nos que você ama. Eles viram ponto de partida das suas indicações. Se nenhum for, é só seguir.</p>
      <div class="loved" id="loved">${list ? list.map((x, i) => `<button type="button" data-i="${i}" aria-pressed="${t.loved.some(l => key(l) === key(x))}">${poster(x, 'w185')}<span>${esc(x.title)}</span></button>`).join('') : '<p class="muted small">Carregando…</p>'}</div>`;
  };
  const curType = () => step >= 3 ? lovedTypes()[step - 3] : null;
  const draw = s => {
    const ty = curType();
    $('#tb', s).innerHTML = ty ? lovedPage(ty) : steps[step]();
    $('#t-next', s).textContent = step === total() - 1 ? 'Pronto!' : 'Continuar';
    $('#t-back', s).hidden = step === 0;
    if (ty && !picks[ty]) loadPicks(s, ty);
  };
  async function loadPicks(s, ty) {
    const seen = new Set();
    // o que já estava marcado aparece primeiro, para dar pra desmarcar
    const all = t.loved.filter(l => l.media_type === ty).map(l => ({ ...l, poster_path: l.poster_path || null }));
    const g = genresOf(t.vibes, ty);
    const p = { sort_by: 'vote_count.desc', 'vote_average.gte': '7' };
    if (g.length) p.with_genres = g.join('|');
    if (t.origin === 'br') p.with_origin_country = 'BR';
    let found = [];
    try { found = await movies.discover(ty, p); } catch (e) { console.warn(e); }
    if (found.length < 6) try { found.push(...(await movies.trending()).filter(x => x.media_type === ty)); } catch {}
    all.push(...found.sort(() => Math.random() - .5));
    picks[ty] = all.filter(x => !seen.has(key(x)) && seen.add(key(x))).slice(0, 15);
    if (curType() === ty && $('#tb', s)) draw(s);
  }
  openSheet(`${head(`${ei()} Queremos te conhecer`)}<div id="tb" class="taste"></div>
    <div class="taste-nav"><button class="btn ghost" id="t-back">Voltar</button><button class="btn" id="t-next">Continuar</button></div>
    <button class="link" id="t-skip" style="justify-self:center">Pular por agora</button>`, s => {
    draw(s);
    $('#tb', s).onclick = e => {
      const v = e.target.closest('.vibe');
      if (v) { const arr = step === 0 ? t.vibes : t.nope; const id = v.dataset.v; const k = arr.indexOf(id); k < 0 ? arr.push(id) : arr.splice(k, 1); v.setAttribute('aria-pressed', k < 0); return; }
      const sb = e.target.closest('[data-seg] button');
      if (sb) { t[sb.parentElement.dataset.seg] = sb.dataset.v; $$('button', sb.parentElement).forEach(x => x.setAttribute('aria-pressed', x === sb)); picks.movie = picks.tv = null; const eb = $('#tb .eyebrow', s); if (eb) eb.textContent = `3 de ${total()}`; return; }
      if (e.target.id === 't-foco') { setPref('foco', e.target.checked); return; }
      const sv = e.target.closest('[data-svc]'); if (sv) { t.services = t.services || []; const k = t.services.indexOf(sv.dataset.svc); k < 0 ? t.services.push(sv.dataset.svc) : t.services.splice(k, 1); sv.setAttribute('aria-pressed', k < 0); return; }
      const lv = e.target.closest('#loved [data-i]');
      if (lv) { const x = picks[curType()][+lv.dataset.i]; const k = t.loved.findIndex(l => key(l) === key(x)); k < 0 ? t.loved.push({ tmdb_id: x.tmdb_id, media_type: x.media_type, title: x.title, poster_path: x.poster_path || null }) : t.loved.splice(k, 1); lv.setAttribute('aria-pressed', k < 0); }
    };
    $('#t-back', s).onclick = () => { step--; draw(s); };
    $('#t-next', s).onclick = async () => {
      if (step === 0) t.nope = t.nope.filter(x => !t.vibes.includes(x));
      if (step < total() - 1) { step++; return draw(s); }
      myTaste = { ...t, done: true, v: TASTE_V, at: new Date().toISOString() };
      await taste.save(myTaste);
      closeSheet(); go('#/decidir'); lastRoute = ''; render();
      setTimeout(() => toast('Pronto! Suas sugestões estão em "Pra você".'), 300);
    };
    $('#t-skip', s).onclick = () => { closeSheet(); toast('Quando quiser, é só tocar em "Atualizar meu gosto" na tela Você ou em Pra você.'); };
  });
}

/* ---------------- Mostrar senha (em todo campo de senha do app) ---------------- */
const EYE = '<svg viewBox="0 0 24 24" width="22" height="22" aria-hidden="true"><path d="M2 12s3.6-7 10-7 10 7 10 7-3.6 7-10 7S2 12 2 12z" fill="none" stroke="currentColor" stroke-width="2"/><circle cx="12" cy="12" r="3.2" fill="currentColor"/></svg>';
const EYE_OFF = '<svg viewBox="0 0 24 24" width="22" height="22" aria-hidden="true"><path d="M2 12s3.6-7 10-7 10 7 10 7-3.6 7-10 7S2 12 2 12z" fill="none" stroke="currentColor" stroke-width="2"/><circle cx="12" cy="12" r="3.2" fill="currentColor"/><path d="M4 4l16 16" stroke="currentColor" stroke-width="2.2" stroke-linecap="round"/></svg>';
function eyeify() {
  document.querySelectorAll('input[type=password]:not([data-eye])').forEach(inp => {
    inp.dataset.eye = 1;
    const w = document.createElement('span'); w.className = 'pw';
    inp.replaceWith(w); w.append(inp);
    const b = document.createElement('button');
    b.type = 'button'; b.className = 'pw-eye'; b.innerHTML = EYE; b.setAttribute('aria-label', 'Mostrar senha');
    b.onclick = e => { e.preventDefault(); const show = inp.type === 'password'; inp.type = show ? 'text' : 'password'; b.innerHTML = show ? EYE_OFF : EYE; b.setAttribute('aria-label', show ? 'Esconder senha' : 'Mostrar senha'); inp.focus(); };
    w.append(b);
  });
}
new MutationObserver(eyeify).observe(document.body, { childList: true, subtree: true });

/* ---------------- Meus streamings ---------------- */
const svcChips = sel => `<div class="svc">${SERVICES.map(([id, nome]) => `<button type="button" data-svc="${id}" aria-pressed="${sel.includes(id)}">${esc(nome)}</button>`).join('')}</div>`;
function servicesSheet() {
  const sel = [...myServices()];
  openSheet(`${head('Meus streamings')}
    <p class="muted">Opcional. Marque o que você assina e o Tutscine mostra primeiro o que dá pra ver neles. Nada some: o resto continua aparecendo.</p>
    ${svcChips(sel)}
    <button class="btn block" id="svc-save" style="margin-top:16px">Salvar</button>
    <button class="link" id="svc-none" style="justify-self:center">Não quero usar isso</button>`, s => {
    $('.svc', s).onclick = e => { const b = e.target.closest('[data-svc]'); if (!b) return; const k = sel.indexOf(b.dataset.svc); k < 0 ? sel.push(b.dataset.svc) : sel.splice(k, 1); b.setAttribute('aria-pressed', k < 0); };
    const save = async list => { myTaste = { ...(myTaste || {}), services: list }; await taste.save(myTaste); closeSheet(); lastRoute = ''; render(); toast(list.length ? 'Pronto! Vou priorizar o que está nos seus streamings.' : 'Tudo bem, sigo mostrando tudo igual.'); };
    $('#svc-save', s).onclick = () => save(sel);
    $('#svc-none', s).onclick = () => save([]);
  });
}

/* ---------------- Mudar senha ---------------- */
function passwordSheet() {
  openSheet(`${head('Mudar senha')}
    <form class="form" id="f-pw">
      <label class="f">Senha atual<input type="password" id="pw-old" autocomplete="current-password" required></label>
      <label class="f">Senha nova<input type="password" id="pw-new" autocomplete="new-password" minlength="6" required></label>
      <label class="f">Repita a senha nova<input type="password" id="pw-new2" autocomplete="new-password" minlength="6" required></label>
      <p class="err" id="pw-err" hidden></p>
      <button class="btn block" id="pw-go">Salvar senha nova</button>
    </form>`, s => {
    const err = m => { const e = $('#pw-err', s); e.textContent = m; e.hidden = false; $('#pw-go', s).disabled = false; };
    $('#f-pw', s).onsubmit = async e => {
      e.preventDefault(); $('#pw-go', s).disabled = true;
      const old = $('#pw-old', s).value, nw = $('#pw-new', s).value;
      if (nw.length < 6) return err('A senha nova precisa ter pelo menos 6 caracteres.');
      if (nw !== $('#pw-new2', s).value) return err('As duas senhas novas não estão iguais.');
      if (nw === old) return err('A senha nova é igual à atual.');
      if (demo) { closeSheet(); return toast('Senha trocada! (Na prévia não existe senha de verdade.)'); }
      try { await auth.signIn(state.user.email, old); } catch { return err('A senha atual não confere.'); }
      try { await auth.newPassword(nw); closeSheet(); toast('Senha trocada!'); } catch (e2) { err(/weak|short/i.test(e2.message) ? 'Essa senha é fraca demais. Tenta outra.' : 'Não deu certo. Tenta de novo?'); }
    };
  });
}

/* ---------------- Datas comemorativas ---------------- */
function applyFesta(greet = false) {
  const k = prefs.festaOff ? null : festaHoje();
  if (!k || !FESTAS[k]) return stopFesta();
  startFesta(k, { onEgg: n => { toast(n >= 3 ? '🐣 Achou os 3 ovinhos! Feliz Páscoa!' : `🥚 Achou ${n} de 3 ovinhos!`); if (n >= 3) confetti(); } });
  const tag = 'festa-' + k + '-' + new Date().toDateString();
  if (greet && !prefs[tag]) { setPref(tag, true); setTimeout(() => toast(FESTAS[k].msg), 1600); }
}

/* ---------------- Avisos de streaming ---------------- */
async function checkAlerts() {
  const pend = (state.alerts || []).filter(a => !a.notified_at && (!a.checked_at || Date.now() - new Date(a.checked_at) > 12 * 36e5)).slice(0, 10);
  for (const a of pend) {
    try {
      const d = await movies.details(a.media_type, a.tmdb_id);
      if (d.providers?.length) { await alerts.arrived(a, d.providers); toast(`🍿 ${a.title} chegou no streaming: ${d.providers.slice(0, 3).join(', ')}!`); renderBell(); }
      else await alerts.checked(a);
    } catch (e) { console.warn(e); }
  }
}

/* ---------------- Código de recuperação ---------------- */
function codeSheet(code, first = false) {
  return new Promise(done => {
    openSheet(`${head('Seu código de recuperação')}
      <p class="muted">${first ? 'Guarde este código. Se um dia esquecer a senha, é com ele que você cria uma nova, sem precisar de e-mail.' : 'Este é o seu código novo. O anterior parou de valer.'}</p>
      <div class="rcode" id="rcode">${esc(code)}</div>
      <button class="btn ghost block" id="rc-copy">Copiar código</button>
      <p class="muted small">Dica: tire um print ou salve no bloco de notas ou no gerenciador de senhas. Ninguém do Tutscine consegue ver esse código depois, nem a gente.</p>
      <label class="check"><input type="checkbox" id="rc-ok"><span>Guardei meu código num lugar seguro</span></label>
      <button class="btn block" id="rc-done" disabled>Pronto</button>`, s => {
      onSheetClose = done;
      $('#rc-copy', s).onclick = () => navigator.clipboard?.writeText(code).then(() => toast('Código copiado'), () => toast(code));
      $('#rc-ok', s).onchange = e => { $('#rc-done', s).disabled = !e.target.checked; };
      $('#rc-done', s).onclick = () => closeSheet();
    });
  });
}

/* ---------------- Retrospectiva ---------------- */
function retroScreen(couple) {
  const years = [...new Set(state.entries.map(e => String(e.watched_on || '').slice(0, 4)).filter(Boolean))].sort().reverse();
  const now = String(new Date().getFullYear());
  let year = years.includes(now) ? now : (years[0] || now);
  let slides = [], i = 0, timer = null;
  const el = document.createElement('div');
  el.className = 'retro'; el.setAttribute('role', 'dialog'); el.setAttribute('aria-label', 'Retrospectiva');
  document.body.append(el);
  document.body.style.overflow = 'hidden';
  const close = () => { clearTimeout(timer); el.remove(); document.body.style.overflow = ''; };
  const art = () => couple ? coupleArt(state.couple.art) : sticker(hasSticker(me()?.avatar) ? me().avatar : 'claquete');
  const body = s => {
    if (s.kind === 'intro') return `<div class="r-art">${art()}</div><h1>${s.title}</h1><p class="r-sub">${s.sub}</p>
      <div class="r-years">${[...years, 'tudo'].map(y => `<button data-year="${y}" aria-pressed="${y === year}">${y === 'tudo' ? 'Desde sempre' : y}</button>`).join('')}</div><p class="r-hint">Toque para avançar</p>`;
    if (s.kind === 'big') return `<p class="r-big${String(s.big).length > 8 ? ' long' : ''}">${s.big}</p><h2>${s.title}</h2><p class="r-sub">${s.sub}</p>`;
    if (s.kind === 'poster') return `<p class="r-eyebrow">${s.eyebrow}</p><div class="r-poster">${poster(s.t, 'w342')}</div><h2>${s.title}</h2><p class="r-sub">${s.sub}</p>`;
    if (s.kind === 'versus') return `<p class="r-eyebrow">${s.eyebrow}</p>${s.t ? `<div class="r-poster sm">${poster(s.t, 'w185')}</div>` : ''}<h2>${s.title}</h2>
      <div class="r-vs"><div><small>${esc(s.a[0])}</small><b>${fmt(s.a[1])}</b></div><span>x</span><div><small>${esc(s.b[0])}</small><b>${fmt(s.b[1])}</b></div></div><p class="r-sub">${s.sub}</p>`;
    return `<div class="r-art">${art()}</div><h1>${s.title}</h1><p class="r-sub">${s.sub}</p>
      <div class="r-actions"><button class="btn" data-r="share">Compartilhar</button><button class="btn ghost" data-r="again">Ver de novo</button><button class="btn ghost" data-r="close">Fechar</button></div>`;
  };
  const draw = () => {
    clearTimeout(timer);
    const s = slides[i];
    el.dataset.bg = i % 3;
    el.innerHTML = `<div class="r-bars">${slides.map((_, k) => `<i class="${k < i ? 'done' : k === i ? 'on' : ''}" style="--d:${prefs.foco ? 0 : 6}s"></i>`).join('')}</div>
      <button class="r-close" data-r="close" aria-label="Fechar">×</button>
      <div class="r-slide rs-${s.kind}">${body(s)}</div>`;
    if (!prefs.foco && s.kind !== 'outro' && s.kind !== 'intro') timer = setTimeout(() => go1(1), 6000);
  };
  const go1 = d => { const n = i + d; if (n < 0) return; if (n >= slides.length) return; i = n; draw(); };
  const build = () => { slides = computeRetro({ year, couple, blind }); i = 0; draw(); };
  el.onclick = async e => {
    const y = e.target.closest('[data-year]'); if (y) { year = y.dataset.year; return build(); }
    const r = e.target.closest('[data-r]');
    if (r) {
      if (r.dataset.r === 'close') return close();
      if (r.dataset.r === 'again') { i = 0; return draw(); }
      if (r.dataset.r === 'share') {
        const txt = `${couple ? 'Retrospectiva ' + state.couple.name : 'Minha retrospectiva'} no Tutscine (${year === 'tudo' ? 'desde sempre' : year})\n\n${shareText(slides)}\n\n${location.origin + location.pathname}`;
        try { if (navigator.share) await navigator.share({ text: txt }); else { await navigator.clipboard.writeText(txt); toast('Copiado! É só colar onde quiser.'); } } catch { }
        return;
      }
    }
    const x = e.clientX / innerWidth;
    go1(x < .3 ? -1 : 1);
  };
  el.addEventListener('keydown', e => { if (e.key === 'Escape') close(); if (e.key === 'ArrowRight') go1(1); if (e.key === 'ArrowLeft') go1(-1); });
  el.tabIndex = -1; el.focus();
  build();
}

/* ---------------- Avisos ---------------- */
const seenKey = () => 'tutscine-seen-' + state.user?.id;
const lastSeen = () => { try { return +localStorage.getItem(seenKey()) || 0; } catch { return 0; } };
const MODE_NAME = Object.fromEntries(MODES.map(m => [m.id, m.name]));
function activityText(a) {
  const who = first(person(a.actor)); const t = a.payload?.title;
  switch (a.kind) {
    case 'stream': return `🍿 ${t} chegou no streaming${a.payload?.providers?.length ? ': ' + a.payload.providers.slice(0, 3).join(', ') : ''}!`;
    case 'entry': return `${who} registrou ${t}`;
    case 'watch': return `${who} pôs ${t} na lista`;
    case 'round': return `${who} começou uma rodada no ${MODE_NAME[a.payload?.mode] || 'O que ver?'}. Vem votar!`;
    case 'match': return `Deu match: ${t}`;
    case 'shared': return `${who} deu a nota do casal para ${t}`;
    case 'voted': return `${who} terminou de votar na rodada`;
    case 'indica': return `💌 ${who} te indicou ${t}${a.payload?.note ? `: “${a.payload.note}”` : ''}`;
    case 'indica_resp': return { bora: `${who} topou sua indicação: ${t}. Bora ver!`, conoco: `${who} já tinha visto ${t}. ¡Conoco!`, doido: `${who} sobre ${t}: “Tá doido?”` }[a.payload?.status] || `${who} respondeu sua indicação`;
    case 'veredito': return `O veredito de ${who} sobre ${t}: ${fmt(a.payload?.rating)}. ${verdictLine(a.payload?.rating, who)}`;
    case 'reacao': return `${who} reagiu ao seu registro de ${t}`;
    case 'duelo': return `⚔️ ${who} te desafiou pra um duelo de gosto`;
    case 'duelo_fim': return `⚔️ Saiu o resultado do duelo com ${who}!`;
    case 'love': return a.payload?.q === 'ask' ? `${who} quer saber: ${LOVE_ASK} 💘` : `${who} respondeu: “${a.payload?.text || ''}”`;
    default: return `${who} mexeu no Tutscine`;
  }
}
const ago = iso => { const m = Math.round((Date.now() - new Date(iso)) / 6e4); return m < 1 ? 'agora' : m < 60 ? `há ${m} min` : m < 1440 ? `há ${Math.round(m / 60)} h` : `há ${Math.round(m / 1440)} d`; };
const myAlert = t => (state.alerts || []).find(a => a.tmdb_id === t.tmdb_id && a.media_type === t.media_type && !a.notified_at);
const arrivedFeed = () => (state.alerts || []).filter(a => a.notified_at && Date.now() - new Date(a.notified_at) < 30 * 864e5)
  .map(a => ({ id: 'al-' + a.media_type + a.tmdb_id, kind: 'stream', actor: state.user.id, created_at: a.notified_at, payload: { title: a.title, providers: a.providers || [], tmdb_id: a.tmdb_id, media_type: a.media_type } }));
const feed = () => state.activity.filter(a => a.actor !== state.user.id && a.kind !== 'stream' && (!a.payload?.for || a.payload.for === state.user.id)).concat(arrivedFeed()).sort((a, b) => new Date(b.created_at) - new Date(a.created_at));
function renderBell() { const n = feed().filter(a => new Date(a.created_at) > lastSeen()).length; const d = $('#bell-dot'); d.hidden = !n; d.textContent = n > 9 ? '9+' : n; }
function activitySheet() {
  try { localStorage.setItem(seenKey(), Date.now()); } catch { }
  renderBell();
  const list = feed();
  const canPush = !demo && VAPID_PUBLIC_KEY && push.supported();
  openSheet(`${head('Avisos')}
    ${list.length ? `<div class="feed">${list.map((a, i) => `<button class="feed-item" style="--i:${i}" data-kind="${esc(a.kind)}"><span class="face sm" style="background:${esc(person(a.actor)?.color || '#0abab5')}">${face(person(a.actor))}</span><span>${esc(activityText(a))}<small>${ago(a.created_at)}</small></span></button>`).join('')}</div>`
    : '<p class="muted">Nada novo por aqui. Quando a outra pessoa registrar um filme, mexer na lista ou começar uma rodada, aparece aqui.</p>'}
    <div class="push-box" id="push-box">${canPush ? '<p class="muted small">Vendo como estão os avisos neste aparelho…</p>'
      : `<p class="muted small">${demo ? 'Na versão publicada, dá para receber esses avisos como notificação no celular, mesmo com o app fechado. No iPhone, com o Tutscine na tela de início.' : !VAPID_PUBLIC_KEY ? 'Notificações no celular ainda não configuradas.' : push.ios() && !push.standalone() ? 'No iPhone, os avisos só funcionam com o Tutscine na tela de início: toque em Compartilhar › Adicionar à Tela de Início e abra pelo ícone.' : 'Para receber avisos no celular: no iPhone, toque em Compartilhar › Adicionar à Tela de Início e abra o Tutscine por lá. No Android, use o Chrome.'}</p>`}</div>`, s => {
    $('.feed', s)?.addEventListener('click', e => { const b = e.target.closest('[data-kind]'); if (!b) return; closeSheet(); go({ round: '#/decidir', match: '#/decidir', voted: '#/decidir', watch: '#/lista', shared: '#/juntos', love: '#/juntos', entry: '#/amigos', indica: '#/amigos', indica_resp: '#/amigos', veredito: '#/amigos', reacao: '#/', duelo: '#/amigos', duelo_fim: '#/amigos' }[b.dataset.kind] || '#/'); });
    if (canPush) pushBox($('#push-box', s));
  });
}
// Avisos no celular: mostra se estão ligados neste aparelho e deixa testar de verdade
async function pushBox(box) {
  if (!box) return;
  const st = await push.status().catch(() => 'off');
  const iosTip = push.ios() && !push.standalone() ? '<p class="muted small">No iPhone, abra o Tutscine pelo ícone da tela de início. Aberto pelo Safari, o iPhone não entrega os avisos.</p>' : '';
  box.innerHTML = st === 'on'
    ? `<p class="push-state on">🔔 Avisos ligados neste aparelho</p><button class="btn dark block" id="push-test">Testar aviso agora</button>
       <p class="muted small" id="push-msg">Toque e feche o app: em alguns segundos o aviso deve aparecer na tela.</p>${iosTip}`
    : st === 'denied'
      ? `<p class="push-state">🔕 As notificações do Tutscine estão bloqueadas neste aparelho.</p><p class="muted small">${push.ios() ? 'No iPhone: Ajustes › Notificações › Tutscine › Permitir Notificações. Depois volte aqui.' : 'Libere nas configurações do navegador (cadeado ao lado do endereço) e volte aqui.'}</p>`
      : `<button class="btn dark block" id="push-on">Receber avisos no celular</button>${iosTip || '<p class="muted small">No iPhone, funciona com o Tutscine adicionado à tela de início.</p>'}`;
  const pb = $('#push-on', box);
  if (pb) pb.onclick = async () => {
    pb.disabled = true;
    try { await push.enable(VAPID_PUBLIC_KEY); toast('Pronto! Avisos ligados neste aparelho.'); pushBox(box); }
    catch (e) { pb.disabled = false; toast(e.message === 'denied' ? 'Notificação bloqueada nas configurações do celular.' : 'Não consegui ligar os avisos.'); console.warn(e); }
  };
  const tb = $('#push-test', box), msg = $('#push-msg', box);
  if (tb) tb.onclick = async () => {
    tb.disabled = true; msg.textContent = 'Mandando…';
    try { await push.sync(VAPID_PUBLIC_KEY); msg.textContent = pushVerdict(await push.test()); }
    catch (e) { msg.textContent = /404|not found/i.test(e.message) ? 'A função de avisos não respondeu. Ela precisa ser publicada de novo no Supabase.' : 'Não consegui testar: ' + e.message.slice(0, 160); }
    tb.disabled = false;
  };
}
function pushVerdict(r) {
  if (!r) return 'A função respondeu vazio.';
  if (r.config && !r.config.vapid) return 'As chaves de aviso (VAPID) no Supabase estão com problema: ' + (r.config.vapidError || 'confira os segredos.');
  if (!r.subs) return 'O banco não tem este aparelho cadastrado. Toque em "Receber avisos" de novo.';
  const bad = (r.results || []).filter(x => !x.ok);
  if (!bad.length) return `Enviado para ${r.subs} aparelho${r.subs > 1 ? 's' : ''}. Se não apareceu, confira se as notificações do Tutscine estão permitidas nos ajustes do celular.`;
  const b = bad[0], why = b.reason || '';
  if (/BadJwtToken|InvalidJwt|jwt/i.test(why) || b.status === 403) return `A ${b.service} recusou a assinatura do aviso (${b.status}). Quase sempre é o segredo VAPID_SUBJECT: tem que ser mailto: e o e-mail colado, sem espaço nem parênteses.${r.config?.subjectOk === false ? ' E ele está fora desse formato agora.' : ''}`;
  if (b.status === 404 || b.status === 410) return 'O endereço deste aparelho tinha vencido e foi apagado. Feche e abra o app e teste de novo.';
  return `A ${b.service} recusou o aviso (${b.status || 'sem resposta'}): ${why.slice(0, 140)}`;
}
activityHooks.add(a => { if (a.kind === 'stream') return; toast(activityText(a)); renderBell(); if (a.kind === 'love') { lastRoute = ''; render(); } });

/* ---------------- Sair do casal ---------------- */
function leaveSheet() {
  const p = partner();
  openSheet(`${head('Desconectar do casal')}
    <p>Se você desconectar${p ? ' de ' + esc(first(p)) : ''}:</p>
    <ul class="leave-list"><li><b>Seu diário vai com você:</b> notas, comentários e tags continuam na sua conta.</li>
      <li><b>O que é do casal fica:</b> a lista, a opinião do casal e as rodadas ficam com ${p ? esc(first(p)) : 'a outra pessoa'}.</li>
      <li>Você continua usando o Tutscine por sua conta, e vocês deixam de ver o diário um do outro. Dá para reconectar com um código novo.</li></ul>
    <button class="btn ghost block" id="lv-copy">Copiar meus dados (backup)</button>
    <button class="btn danger block" id="lv-go" style="margin-top:8px">Desconectar</button>`, s => {
    $('#lv-copy', s).onclick = async () => { const data = await entries.mine(); try { await navigator.clipboard.writeText(JSON.stringify({ app: 'Tutscine', exportado_em: new Date().toISOString(), diario: data }, null, 2)); toast(`Copiado: ${data.length} registros`); } catch { toast('Não consegui copiar.'); } };
    $('#lv-go', s).onclick = async e => {
      const b = e.currentTarget; if (!b.dataset.sure) { b.dataset.sure = 1; b.textContent = 'Toque de novo para desconectar'; return; }
      try { await couples.leave(); closeSheet(); await enter(); go('#/'); toast('Conexão desfeita. Seu diário continua com você.'); } catch (err) { fail(err); }
    };
  });
}

/* ---------------- Telas ---------------- */
function personView(id) {
  const p = person(id) || me();
  const mine = p.id === state.user.id;
  const list = state.entries.filter(e => e.user_id === p.id);
  const rated = list.filter(e => !blind(e)).map(e => e.rating).filter(r => r != null);
  const tagCount = {}; list.flatMap(e => e.tags).forEach(t => tagCount[t] = (tagCount[t] || 0) + 1);
  const tags = Object.entries(tagCount).sort((a, b) => b[1] - a[1]).map(x => x[0]);
  const f = filters[p.id] || 'todos';
  const so = sorts[p.id] || 'recentes';
  const rt = e => blind(e) ? null : e.rating;
  const SORT = {
    recentes: (a, b) => String(b.watched_on || '').localeCompare(String(a.watched_on || '')) || String(b.created_at).localeCompare(String(a.created_at)),
    maior: (a, b) => (rt(b) ?? -1) - (rt(a) ?? -1),
    menor: (a, b) => (rt(a) ?? 99) - (rt(b) ?? 99),
    az: (a, b) => a.title.localeCompare(b.title, 'pt-BR'),
    antigos: (a, b) => String(a.watched_on || '9999').localeCompare(String(b.watched_on || '9999')),
  };
  const shown = list.filter(e => f === 'todos' || (f === 'movie' || f === 'tv' ? e.media_type === f : e.tags.includes(f))).sort(SORT[so] || SORT.recentes);
  return `${mine ? '' : '<a class="back" href="#/amigos">‹ Amigos</a>'}${mine ? nudgeBox() : ''}<section class="hero">
      ${heroArt()}
      <h1>${esc(spaceName(p))}</h1>
      <p>${mine ? 'Tudo o que você viu, com a sua nota, sem precisar concordar com ninguém. <button class="link inline" data-act="me">Renomear</button> · <button class="link inline" data-act="retro-me">Minha retrospectiva</button>' : `O que ${esc(first(p))} viu e achou.`}</p>
      <div class="stats"><div><b>${list.length}</b><small>vistos</small></div><div><b>${fmt(avg(rated))}</b><small>nota média</small></div>${state.members.length > 1 ? `<div><b>${list.filter(e => e.together).length}</b><small>vistos juntos</small></div>` : ''}${tags[0] ? `<div><b style="font-size:20px;line-height:1.5">${esc(tags[0])}</b><small>tag mais usada</small></div>` : ''}</div>
    </section>
    ${list.length ? `<label class="sortby">Ordenar por <select data-sort="${esc(p.id)}">${[['recentes', 'Assistidos por último'], ['maior', 'Maior nota'], ['menor', 'Menor nota'], ['az', 'Nome (A a Z)'], ['antigos', 'Assistidos primeiro']].map(([v, l]) => `<option value="${v}" ${so === v ? 'selected' : ''}>${l}</option>`).join('')}</select></label>` : ''}
    ${list.length ? `<div class="chips" data-filter="${esc(p.id)}">${[['todos', 'Todos'], ['movie', 'Filmes'], ['tv', 'Séries'], ...tags.slice(0, 8).map(t => [t, '#' + t])].map(([v, l]) => `<button class="chip" data-v="${esc(v)}" aria-pressed="${f === v}">${esc(l)}</button>`).join('')}</div>
    <div class="list">${shown.map((e, i) => `<button class="card" style="--i:${i}" data-entry="${esc(e.id)}">${poster(e, 'w185')}<div class="body">
      <h3>${esc(e.title)}</h3><div class="row">${blind(e) ? '<span class="score none">?</span>' : score(e.rating)}<span class="muted small">${e.watched_on ? dateBR(e.watched_on) : 'sem data'}</span>${e.together ? '<span class="together">juntos</span>' : ''}${e.private ? `<span class="lock">${LOCK} só pra mim</span>` : ''}${!mine && iSaw(e) ? '<span class="conoco" title="Vocês dois já viram">conoco</span>' : ''}</div>
      ${e.media_type === 'tv' && (e.progress || seasonKeys(e).length) ? `<div class="row">${e.progress ? `<span class="prog">${esc(progressText(e.progress))}</span>` : ''}${blind(e) ? '' : miniEvo(e)}</div>` : ''}
      ${blind(e) ? '<p class="comment">Nota às cegas: dê a sua para revelar.</p>' : e.comment ? `<p class="comment">${esc(e.comment)}</p>` : ''}
      ${e.tags.length ? `<div class="row">${e.tags.map(t => `<span class="tag">${esc(t)}</span>`).join('')}</div>` : ''}
      ${reactBar(e, mine)}
    </div></button>`).join('')}</div>`
    : empty(mine ? 'Hora da estreia!' : `${esc(first(p))} ainda não registrou nada`, mine ? `O ${esc(spaceName(p))} ainda está sem filmes. Busque um que você viu e dê a sua nota.` : 'Quando registrar, aparece aqui na hora.', mine ? 'Registrar o primeiro' : '')}`;
}

/* ---------------- Entre amigos: indicações, veredito, duelo e reações ---------------- */
const targets = () => [partner(), ...state.friends.filter(f => f.status === 'accepted')].filter(Boolean);
const needSql = () => toast('Falta um passo rápido no Supabase pra isso funcionar (update-tudo-2.sql).');
const iSaw = e => state.entries.some(x => x.user_id === state.user.id && key(x) === key(e));
const IND_IDEAS = ['Se não chorar, devolvo teu dinheiro.', 'Confia em mim.', 'A verdade tem que ser dita: é muito bom.', 'Aí é loucura, assiste logo.', 'Se não gostar, pode me cobrar.', 'Love é tudo. Vai por mim.'];
// Easter egg: três toques seguidos no logo
let tttTaps = [];
document.addEventListener('click', e => {
  const lg = e.target.closest('.logo'); if (!lg) return;
  const now = Date.now(); tttTaps = tttTaps.filter(x => now - x < 900).concat(now);
  if (tttTaps.length >= 3) { tttTaps = []; e.preventDefault(); triple(); }
}, true);
function triple() {
  const o = document.createElement('div'); o.className = 'ttt'; o.setAttribute('aria-hidden', 'true');
  o.innerHTML = '<span>T</span><span>T</span><span>T</span>';
  document.body.append(o); toast('✨ Triple T ✨');
  setTimeout(() => o.classList.add('out'), 2200); setTimeout(() => o.remove(), 2800);
}
function verdictLine(r, who) {
  if (r == null) return '';
  if (r >= 9) return 'Aí é loucura!';
  if (r >= 7) return 'Aprovado.';
  if (r >= 5) return 'Mais ou menos, segundo a pessoa.';
  return `A verdade tem que ser dita: ${first(me())}, ${who} disse que você deve 2 horas de vida.`;
}
function indicateSheet(t) {
  if (!state.social) return needSql();
  const ts = targets(); const sel = new Set(ts.length === 1 ? [ts[0].id] : []);
  openSheet(`${head('Indicar pra um amigo')}
    <p class="muted" style="margin:-6px 0 12px">${esc(t.title)}${t.year ? ' · ' + t.year : ''}</p>
    <p class="lbl">Pra quem?</p>
    <div class="pick-friends">${ts.map(f => `<button type="button" data-to="${esc(f.id)}" aria-pressed="${sel.has(f.id)}"><span class="face sm" style="background:${esc(f.color)}">${face(f)}</span>${esc(first(f))}</button>`).join('')}</div>
    <label class="f">Recadinho <span class="muted small">(opcional)</span><textarea id="ind-note" maxlength="140" placeholder="${esc(IND_IDEAS[Math.floor(Math.random() * IND_IDEAS.length)])}"></textarea></label>
    <div class="ind-ideas">${IND_IDEAS.map(x => `<button type="button" class="chip-love" data-idea="${esc(x)}">${esc(x)}</button>`).join('')}</div>
    <button class="btn block" id="ind-go" style="margin-top:14px">Mandar indicação</button>`, s => {
    $('.pick-friends', s).onclick = e => { const b = e.target.closest('[data-to]'); if (!b) return; sel.has(b.dataset.to) ? sel.delete(b.dataset.to) : sel.add(b.dataset.to); b.setAttribute('aria-pressed', sel.has(b.dataset.to)); };
    $('.ind-ideas', s).onclick = e => { const b = e.target.closest('[data-idea]'); if (b) $('#ind-note', s).value = b.dataset.idea; };
    $('#ind-go', s).onclick = async () => {
      if (!sel.size) return toast('Escolhe pelo menos uma pessoa.');
      const b = $('#ind-go', s); b.disabled = true;
      try {
        for (const id of sel) await social.indicate(id, t, $('#ind-note', s).value.trim());
        closeSheet(); toast(sel.size === 1 ? `Indicado pra ${first(person([...sel][0]))}! Agora é esperar o veredito.` : `Indicado pra ${sel.size} amigos!`);
      } catch (err) { b.disabled = false; /indications|relation|schema/i.test(err.message || '') ? needSql() : /too_many/.test(err.message || '') ? toast('Calma, jogador. Muitas indicações por hora.') : fail(err); }
    };
  });
}
function socialInbox() {
  if (!state.social) return '';
  const inc = state.indications.filter(x => x.to_user === state.user.id && x.status === 'nova');
  const duels = state.duels.filter(d => (d.b === state.user.id && !d.b_done) || (d.a === state.user.id && !d.a_done));
  if (!inc.length && !duels.length) return '';
  return `<h2 class="sec">Pra você responder</h2><div class="list">
    ${inc.map(x => `<div class="ind-card">${poster(x, 'w92')}<div><small class="muted">💌 ${esc(first(person(x.from_user)))} te indicou</small><h3>${esc(x.title)}</h3>${x.note ? `<p class="comment">“${esc(x.note)}”</p>` : ''}
      <div class="ind-btns"><button class="btn sm" data-ind-a="bora" data-id="${esc(x.id)}">Bora ver</button><button class="btn sm ghost" data-ind-a="conoco" data-id="${esc(x.id)}">Já vi</button><button class="btn sm ghost" data-ind-a="doido" data-id="${esc(x.id)}">Tá doido?</button></div></div></div>`).join('')}
    ${duels.map(d => `<button class="ind-card duel-card" data-duel="${esc(d.id)}"><span class="duel-ico">⚔️</span><div><small class="muted">Duelo de gosto</small><h3>${d.a === state.user.id ? 'Termine suas notas' : `${esc(first(person(d.a)))} te desafiou`}</h3><p class="muted small">${d.items.length} filmes, notas às cegas. Toque pra responder.</p></div></button>`).join('')}
  </div>`;
}
async function answerInd(id, st) {
  const x = state.indications.find(i => i.id === id); if (!x) return;
  const who = first(person(x.from_user));
  try {
    await social.answer(id, st);
    if (st === 'bora') { await watch.add(x, 2, `Indicado por ${who}`).catch(console.warn); toast(`Bora! Foi pra lista com “indicado por ${who}”.`); }
    if (st === 'doido') toast('Tá doido? Respondido. Sem ressentimentos.');
    if (st === 'conoco') {
      const has = state.entries.some(e => e.user_id === state.user.id && key(e) === key(x) && e.rating != null);
      toast(has ? `¡Conoco! ${who} já vai saber sua nota.` : `¡Conoco! Dá sua nota pra ${who} saber o veredito.`);
      if (!has) setTimeout(() => logSheet(x, null), 700);
    }
  } catch (err) { fail(err); }
}
// Moral de indicador: média das notas que os amigos deram para o que você indicou
function moral() {
  const v = state.indications.filter(x => x.from_user === state.user.id && x.verdict != null).map(x => +x.verdict);
  if (v.length < 2) return { n: v.length, avg: null, line: v.length ? 'Falta mais um veredito pra sair seu placar.' : 'Indique filmes pros amigos e veja se eles concordam.' };
  const a = avg(v);
  return { n: v.length, avg: a, line: a >= 8.5 ? `Isso é: ${first(me())}!` : a >= 7 ? 'Indica bem, pode confiar.' : a >= 5.5 ? 'Às vezes acerta.' : 'Melhor não pedir dica…' };
}
let showAllSent = false;
const bothDone = d => d.a_done && d.b_done;
function socialOut() {
  if (!state.social) return targets().length ? '' : '';
  const sent = state.indications.filter(x => x.from_user === state.user.id);
  const m = moral();
  const st = x => x.verdict != null ? `deu <b>${fmt(x.verdict)}</b>. ${esc(verdictLine(+x.verdict, first(person(x.to_user))))}` : { nova: 'ainda não respondeu', bora: 'topou! Tá na lista.', conoco: 'já tinha visto', doido: '“Tá doido?”' }[x.status];
  const done = state.duels.filter(bothDone), waiting = state.duels.filter(d => !bothDone(d) && ((d.a === state.user.id && d.a_done) || (d.b === state.user.id && d.b_done)));
  return `<section class="social">
    <div class="moral"><div><small class="muted">Sua moral de indicador</small><b>${m.avg == null ? '–' : fmt(m.avg)}</b></div><p>${esc(m.line)}${m.n ? ` <span class="muted small">(${m.n} veredito${m.n === 1 ? '' : 's'})</span>` : ''}</p></div>
    ${sent.length ? `<h2 class="sec">Suas indicações</h2><div class="list sent">${sent.slice(0, showAllSent ? 50 : 5).map(x => `<div class="sent-row">${poster(x, 'w92')}<div><h3>${esc(x.title)}</h3><p class="small">pra ${esc(first(person(x.to_user)))}: ${st(x)}</p></div></div>`).join('')}</div>${sent.length > 5 && !showAllSent ? '<button class="link" data-act="ind-more">Ver todas</button>' : ''}` : ''}
    <div class="duel-box"><h2 class="sec">⚔️ Duelo de gosto</h2><p class="muted">Você e um amigo dão nota pros mesmos 8 filmes, sem ver a do outro. No fim sai a sintonia e a maior briga.</p>
      ${[...done, ...waiting].slice(0, 6).map(d => { const o = person(d.a === state.user.id ? d.b : d.a); const r = bothDone(d) ? duelCalc(d) : null; return `<button class="duel-row" data-duel="${esc(d.id)}"><span>Você x ${esc(first(o))}</span><b>${r ? (r.pct == null ? '–' : r.pct + '%') : 'esperando'}</b></button>`; }).join('')}
      <button class="btn dark block" data-act="duel-new">Desafiar alguém</button></div>
  </section>`;
}
function duelCalc(d) {
  const mineA = d.a === state.user.id, A = mineA ? d.ra : d.rb, B = mineA ? d.rb : d.ra;
  const rows = d.items.map(t => { const k = key(t); return { t, a: A[k] ?? null, b: B[k] ?? null }; });
  const both = rows.filter(r => r.a != null && r.b != null);
  const pct = both.length ? Math.round(100 - avg(both.map(r => Math.abs(r.a - r.b))) * 10) : null;
  const fight = both.slice().sort((x, y) => Math.abs(y.a - y.b) - Math.abs(x.a - x.b))[0];
  return { rows, pct, fight: fight && Math.abs(fight.a - fight.b) >= 2 ? fight : null, other: person(mineA ? d.b : d.a) };
}
async function duelNew() {
  if (!state.social) return needSql();
  const ts = targets();
  if (!ts.length) return toast('Adicione um amigo primeiro.');
  openSheet(`${head('Desafiar pra um duelo')}<p class="muted">Escolha quem vai encarar. Vocês dois vão dar nota pros mesmos 8 filmes.</p>
    <div class="pick-friends">${ts.map(f => `<button type="button" data-to="${esc(f.id)}"><span class="face sm" style="background:${esc(f.color)}">${face(f)}</span>${esc(first(f))}</button>`).join('')}</div>`, s => {
    $('.pick-friends', s).onclick = async e => {
      const b = e.target.closest('[data-to]'); if (!b) return;
      b.disabled = true; toast('Separando 8 filmes que todo mundo conhece…');
      try {
        const pages = [1, 2, 3, 4, 5].sort(() => Math.random() - .5).slice(0, 2);
        let pool = [];
        for (const pg of pages) pool.push(...await movies.discover('movie', { sort_by: 'vote_count.desc', page: String(pg) }));
        const seen = new Set(); pool = pool.filter(x => !seen.has(key(x)) && seen.add(key(x))).sort(() => Math.random() - .5).slice(0, 8);
        if (pool.length < 3) throw new Error('poucos filmes');
        await social.duel(b.dataset.to, pool);
        closeSheet();
        const d = state.duels.find(x => x.a === state.user.id && !x.a_done);
        if (d) setTimeout(() => duelSheet(d), 300);
      } catch (err) { b.disabled = false; /duels|relation|schema/i.test(err.message || '') ? needSql() : fail(err); }
    };
  });
}
function duelSheet(d) {
  const items = d.items; const ratings = {}; let i = 0, busy = false;
  const draw = s => {
    const t = items[i];
    $('#duel-b', s).innerHTML = `<p class="eyebrow">${i + 1} de ${items.length}</p><div class="duel-poster">${poster(t, 'w342')}</div><h2>${esc(t.title)}</h2>${t.year ? `<p class="muted">${t.year}</p>` : ''}
      <div class="rate"><input type="range" id="duel-r" min="0" max="10" step="0.5" value="${ratings[key(t)] ?? 7}"><b id="duel-v">${fmt(ratings[key(t)] ?? 7)}</b></div>
      <div class="btns"><button class="btn ghost" id="duel-nv">Não vi</button><button class="btn" id="duel-ok">${i === items.length - 1 ? 'Terminar' : 'Próximo'}</button></div>`;
    const r = $('#duel-r', s); r.style.setProperty('--p', r.value * 10 + '%');
    r.oninput = () => { $('#duel-v', s).textContent = fmt(+r.value); r.style.setProperty('--p', r.value * 10 + '%'); };
    const next = async v => {
      if (busy) return;
      ratings[key(t)] = v;
      if (i < items.length - 1) { i++; return draw(s); }
      busy = true;
      try { await social.duelRate(d.id, ratings); const nd = state.duels.find(x => x.id === d.id); closeSheet(); if (nd && bothDone(nd)) setTimeout(() => duelResult(nd), 300); else toast(`Pronto! Agora é a vez de ${first(person(d.a === state.user.id ? d.b : d.a))}. As notas só aparecem no fim.`); } catch (err) { fail(err); }
    };
    $('#duel-ok', s).onclick = () => next(+r.value);
    $('#duel-nv', s).onclick = () => next(null);
  };
  openSheet(`${head('Duelo de gosto')}<div id="duel-b" class="duel"></div>`, draw);
}
function duelResult(d) {
  const r = duelCalc(d), o = first(r.other), m = first(me());
  const verdict = r.pct == null ? 'Vocês não viram os mesmos filmes. Revanche?' : r.pct >= 85 ? 'Neurônios compartidos!' : r.pct >= 65 ? 'Sintonia boa.' : r.pct >= 45 ? 'Dá pra conviver.' : 'Aí é loucura! Gostos opostos.';
  const text = `⚔️ Duelo de gosto no Tutscine: ${m} x ${o}, ${r.pct ?? '–'}% de sintonia.${r.fight ? ` Maior briga: ${r.fight.t.title} (${fmt(r.fight.a)} x ${fmt(r.fight.b)}).` : ''} ${verdict}`;
  openSheet(`${head('Resultado do duelo')}
    <div class="duel-res"><b class="duel-pct">${r.pct == null ? '–' : r.pct + '%'}</b><p>de sintonia entre ${esc(m)} e ${esc(o)}</p><h2>${esc(verdict)}</h2>
    ${r.fight ? `<p class="muted">A verdade tem que ser dita: a maior briga foi <b>${esc(r.fight.t.title)}</b> (${fmt(r.fight.a)} x ${fmt(r.fight.b)}).</p>` : ''}</div>
    <div class="duel-table"><div class="dt-h"><span></span><b>${esc(m)}</b><b>${esc(o)}</b></div>${r.rows.map(x => `<div><span>${esc(x.t.title)}</span><b>${x.a == null ? 'não viu' : fmt(x.a)}</b><b>${x.b == null ? 'não viu' : fmt(x.b)}</b></div>`).join('')}</div>
    <button class="btn block" id="duel-share">Mandar o resultado no grupo</button>`, s => {
    if (r.pct != null && r.pct >= 85) setTimeout(confetti, 400);
    $('#duel-share', s).onclick = async () => { try { if (navigator.share) await navigator.share({ text: text + ' ' + location.origin + location.pathname }); else { await navigator.clipboard.writeText(text); toast('Copiado! É só colar no grupo.'); } } catch {} };
  });
}
// Reações com figurinhas
const REACTS = ['pipoca', 'cafe', 'coroa', 'pinscher-dourada', 'pinscher-pretinho', 'orquidea', 'balanca', 'garrafa'];
function reactBar(e, mine) {
  if (!state.social || e.private) return '';
  const rs = state.reactions.filter(r => r.entry_id === e.id);
  if (mine && !rs.length) return '';
  const my = rs.find(r => r.user_id === state.user.id);
  return `<div class="reacts">${rs.map(r => `<span class="rx" title="${esc(first(person(r.user_id) || (r.user_id === state.user.id ? me() : null)))}">${sticker(r.sticker)}</span>`).join('')}${mine ? '' : `<span class="rx add" data-react="${esc(e.id)}" role="button" aria-label="Reagir">${my ? 'trocar' : '+ reagir'}</span>`}</div>`;
}
function reactSheet(e) {
  if (!e) return;
  const my = state.reactions.find(r => r.entry_id === e.id && r.user_id === state.user.id);
  openSheet(`${head('Reagir')}<p class="muted" style="margin:-6px 0 12px">${esc(first(person(e.user_id)))} deu ${e.rating == null ? 'sem nota' : fmt(e.rating)} para ${esc(e.title)}</p>
    <div class="stk-pick react-pick">${REACTS.map(id => `<button type="button" data-st="${id}" aria-pressed="${my?.sticker === id}">${sticker(id)}</button>`).join('')}</div>
    ${my ? '<button class="btn ghost block" id="rx-del" style="margin-top:12px">Tirar minha reação</button>' : ''}`, s => {
    $('.react-pick', s).onclick = async ev => { const b = ev.target.closest('[data-st]'); if (!b) return; try { await social.react(e.id, b.dataset.st); closeSheet(); lastRoute = ''; render(); } catch (err) { fail(err); } };
    const del = $('#rx-del', s); if (del) del.onclick = async () => { await social.react(e.id, null).catch(fail); closeSheet(); render(); };
  });
}

function friendCard(f, i, isPartner) {
  const mine = state.entries.filter(e => e.user_id === state.user.id);
  const theirs = state.entries.filter(e => e.user_id === f.id);
  const both = theirs.map(e => [e, mine.find(x => key(x) === key(e))]).filter(([, m]) => m);
  const diffs = both.filter(([a, b]) => a.rating != null && b.rating != null).map(([a, b]) => Math.abs(a.rating - b.rating));
  const last = theirs.find(e => !blind(e));
  return `<a class="friend" style="--i:${i}" href="#/u/${esc(f.id)}">
    <div class="friend-top"><span class="face" style="background:${esc(f.color)}">${face(f)}</span><div><h2>${esc(first(f))}</h2><p class="muted small">${isPartner ? 'Seu par · ' : ''}${theirs.length} vistos · nota média ${fmt(avg(theirs.filter(e => !blind(e)).map(e => e.rating).filter(r => r != null)))}</p></div></div>
    <div class="friend-stats"><div><b>${both.length}</b><small>vistos por vocês dois</small></div><div><b>${diffs.length ? Math.round(100 - avg(diffs) * 10) + '%' : '–'}</b><small>sintonia</small></div></div>
    ${last ? `<div class="friend-last">${poster(last, 'w92')}<div><small class="muted">Viu por último</small><h3>${esc(last.title)}</h3>${score(last.rating)}</div></div>` : ''}
    <span class="btn ghost block">Ver o diário</span>
  </a>`;
}
function friendsView() {
  const p = partner();
  const acc = state.friends.filter(f => f.status === 'accepted');
  const inc = state.friends.filter(f => f.status === 'pending' && f.incoming);
  const out = state.friends.filter(f => f.status === 'pending' && !f.incoming);
  const code = demo ? demoCtl.myCode() : me().friend_code;
  return `<section class="hero">${heroArt()}<h1>Amigos</h1><p>Espie o diário de quem você segue. O que estiver marcado "só pra mim" não aparece para ninguém.</p></section>
    ${inc.length ? `<h2 class="sec">Pedidos de amizade</h2><div class="list">${inc.map(f => `<div class="req"><span class="face" style="background:${esc(f.color)}">${face(f)}</span><div><b>${esc(first(f))}</b><p class="muted small">quer trocar diários com você</p></div><button class="btn" data-accept="${esc(f.id)}">Aceitar</button><button class="btn ghost" data-decline="${esc(f.id)}" aria-label="Recusar">×</button></div>`).join('')}</div>` : ''}
    ${socialInbox()}
    <div class="list" style="margin-top:12px">${[p ? friendCard(p, 0, true) : '', ...acc.map((f, i) => friendCard(f, i + 1))].join('')}</div>
    ${socialOut()}
    ${out.length ? `<p class="muted small" style="margin-top:12px">Esperando aceitar: ${out.map(f => esc(first(f) || 'alguém')).join(', ')}</p>` : ''}
    <div class="add-friend">
      <h2>Adicionar amigo</h2>
      <p class="muted">Troquem os códigos de amigo. Quando os dois adicionarem, um vê o diário do outro.</p>
      <div class="mycode"><span>Seu código</span><b>${esc(code || '–')}</b><button class="btn ghost" data-act="copy-code">Copiar</button></div>
      <form id="f-friend" class="pr-row"><label>Código do amigo<input type="text" id="fr-code" placeholder="Ex.: MARI42" autocapitalize="characters" autocomplete="off"></label><button class="btn dark">Adicionar</button></form>
    </div>`;
}

const PERKS = [
  ['Uma aba só de vocês', 'Com nome, frase, cor e arte que vocês escolherem.'],
  ['Sessão Compartida', 'A nota de cada um lado a lado e a opinião do casal.'],
  ['Nota às cegas', 'Ninguém vê a nota do outro antes de dar a sua. Depois, revelam juntos.'],
  ['O que ver? com match', 'Cada um vota no próprio celular. Os dois disseram sim, tá decidido.'],
  ['Lista a dois', 'O que vocês querem ver, com quanto cada um quer.'],
];
function pairView() {
  const code = state.couple.invite_code;
  return `<section class="hero couple-hero" style="--cc:#0abab5">
      <div class="couple-art">${coupleArt('calangos')}</div>
      <p class="eyebrow">O melhor do Tutscine</p>
      <h1>Melhor a dois</h1>
      <p>Conecte seu par e ganhem uma aba só de vocês. Seu diário continua sendo seu.</p>
    </section>
    <div class="perks">${PERKS.map(([t, d], i) => `<div class="perk" style="--i:${i}">${ICON.par}<div><b>${esc(t)}</b><p class="muted small">${esc(d)}</p></div></div>`).join('')}</div>
    <div class="add-friend">
      <h2>Convidar meu par</h2>
      <p class="muted">Mande este código. A outra pessoa cria a conta dela no Tutscine e entra com ele aqui, nesta mesma aba.</p>
      <div class="mycode"><span>Seu código</span><b>${esc(code)}</b><button class="btn ghost" data-act="copy-pair">Copiar</button></div>
      <form id="f-pair-join" class="pr-row"><label>Recebi um código<input type="text" id="pair-code" placeholder="Ex.: T8TUTS" autocapitalize="characters" autocomplete="off"></label><button class="btn dark">Conectar</button></form>
      ${demo ? `<form id="f-pair-sim" class="pr-row"><label>Na prévia: nome do par<input type="text" id="sim-name" value="Isadora" maxlength="30"></label><button class="btn">Simular entrada</button></form>` : ''}
    </div>`;
}

function togetherItems() {
  const map = new Map();
  state.entries.filter(e => e.together).forEach(e => { const k = key(e); if (!map.has(k)) map.set(k, { ...e, date: e.watched_on }); });
  state.shared.forEach(s => map.set(key(s), { ...(map.get(key(s)) || s), ...s, date: s.watched_on }));
  return [...map.values()].sort((a, b) => (b.date || '').localeCompare(a.date || ''));
}
// "Você me ama?": um toque manda a pergunta pro par, que responde com opções engraçadas
function loveBox() {
  const p = partner(); if (!p) return '';
  const loves = state.activity.filter(a => a.kind === 'love');
  const ask = loves.find(a => a.payload?.q === 'ask');
  const pending = ask && ask.actor !== state.user.id && !loves.some(a => a.payload?.q === 'answer' && a.actor === state.user.id && new Date(a.created_at) > new Date(ask.created_at));
  const ans = loves.find(a => a.payload?.q === 'answer' && a.actor !== state.user.id);
  if (pending) return `<div class="love-box ask"><p><b>${esc(first(p))} quer saber: ${LOVE_ASK}</b></p><div class="love-ans">${LOVE_ANSWERS.map((t, i) => `<button class="chip-love" data-love="${i}">${esc(t)}</button>`).join('')}</div></div>`;
  return `<div class="love-box"><button class="btn ghost love-btn" data-act="love-ask">💘 ${LOVE_ASK}</button>${ans && Date.now() - new Date(ans.created_at) < 3 * 864e5 ? `<small class="muted">Última resposta de ${esc(first(p))}: “${esc(ans.payload?.text || '')}”</small>` : ''}</div>`;
}
function togetherView() {
  const items = togetherItems();
  const ms = state.members;
  const diffs = items.map(it => ms.map(m => state.entries.find(e => e.user_id === m.id && key(e) === key(it))?.rating)).filter(r => r.length === 2 && r.every(x => x != null)).map(([a, b]) => Math.abs(a - b));
  const sync = diffs.length ? Math.round(100 - avg(diffs) * 10) : null;
  const sr = state.shared.map(s => s.rating).filter(r => r != null);
  const c = state.couple;
  const days = c.since ? Math.floor((Date.now() - new Date(c.since + 'T12:00')) / 864e5) : null;
  return `<section class="hero couple-hero" style="--cc:${esc(c.color || '#0abab5')}">
      <div class="couple-art">${coupleArt(c.art)}</div>
      <p class="eyebrow">Sessão Compartida</p>
      <h1>${esc(c.name)}</h1>
      <p>${esc(c.tagline || 'O que vocês viram juntos: a nota de cada um lado a lado e a opinião do casal.')}</p>
      <button class="btn retro-btn" data-act="retro-couple">✨ Retrospectiva de vocês</button>
      ${loveBox()}
      <div class="stats"><div><b>${items.length}</b><small>vistos juntos</small></div><div><b>${fmt(avg(sr))}</b><small>nota do casal</small></div><div><b>${sync == null ? '–' : sync + '%'}</b><small>sintonia</small></div>${days != null && days >= 0 ? `<div><b>${days.toLocaleString('pt-BR')}</b><small>dias juntos</small></div>` : ''}</div>
      ${diasJuntos(days) ? `<p class="days-juntos">${esc(diasJuntos(days))}</p>` : ''}
      <button class="btn ghost edit" data-act="custom">Personalizar</button>
    </section>
    ${items.length ? `<div class="list">${items.map((it, i) => {
      const s = state.shared.find(x => key(x) === key(it));
      return `<button class="duo" style="--i:${i}" data-duo="${esc(key(it))}">${poster(it, 'w185')}<div class="body" style="display:grid;gap:6px;align-content:start">
        <h3>${esc(it.title)}</h3><span class="muted small">${dateBR(it.date)}</span>
        <div class="people">${ms.map(m => { const e = state.entries.find(x => x.user_id === m.id && key(x) === key(it)); return `<div class="person ${blind(e) ? 'is-blind' : ''}"><small>${esc(first(m))}</small><b>${blind(e) ? '?' : e ? fmt(e.rating) : '–'}</b>${blind(e) ? '<small>às cegas</small>' : !e && m.id === state.user.id ? '<small>falta você</small>' : e?.progress ? `<small>${esc(progressText(e.progress))}</small>` : ''}</div>`; }).join('')}</div>
        ${s ? `<div class="couple"><b>${fmt(s.rating)}</b><span>${esc(s.comment || 'nota do casal')}</span></div>` : '<div class="couple empty">Dar a nota do casal</div>'}
      </div></button>`;
    }).join('')}</div>`
    : empty('Nenhuma sessão ainda', 'Quando um de vocês marcar “vimos juntos”, o filme aparece aqui para a opinião do casal.', 'Registrar um filme')}
    ${personal() ? sharedListView(true) : ''}`;
}

const filters = {};
const sorts = {};
view.addEventListener('change', e => { const sel = e.target.closest('[data-sort]'); if (sel) { sorts[sel.dataset.sort] = sel.value; render(); } });
function listView() { return personal() ? myListView() : sharedListView(); }
function myListView() {
  const sort = filters.mylist || 'quer';
  let items = [...state.myList];
  if (sort === 'movie' || sort === 'tv') items = items.filter(w => w.media_type === sort);
  if (sort === 'quer') items.sort((a, b) => b.level - a.level);
  return `<section class="hero">
      ${reelArt()}
      <h1>${solo() ? 'Quero ver' : 'Minha lista'}</h1>
      <p>${solo() ? 'Para nunca mais esquecer aquele filme que alguém indicou.' : 'Só sua. A lista de vocês dois fica na aba do casal.'}</p>
      <div class="stats"><div><b>${state.myList.length}</b><small>na lista</small></div><div><b>${state.myList.filter(w => w.level >= 3).length}</b><small>quero muito</small></div></div>
    </section>
    ${state.myList.length ? `<div class="chips" data-filter="mylist">${[['quer', 'Mais desejados'], ['novos', 'Recentes'], ['movie', 'Filmes'], ['tv', 'Séries']].map(([v, l]) => `<button class="chip" data-v="${v}" aria-pressed="${sort === v}">${l}</button>`).join('')}</div>
    <div class="grid">${items.map((w, i) => `<button class="tile" style="--i:${i}" data-mine-item="${esc(w.id)}"><div style="position:relative">${poster(w, 'w342')}${Date.now() - new Date(w.created_at) < 2 * 864e5 ? '<span class="badge-new">novo</span>' : ''}</div>
      <h3>${esc(w.title)}</h3>
      <div class="heat"><span>${[1, 2, 3].map(n => `<i class="${n <= w.level ? 'on' : ''}"></i>`).join('')}</span></div>
    </button>`).join('')}</div>
    <div style="margin-top:18px"><button class="btn block dark" data-act="search">Adicionar à lista</button></div>`
    : empty('A lista está vazia', 'Busque um filme ou série e toque em “Quero ver”.', 'Adicionar o primeiro')}`;
}
// Match das listas: os dois salvaram o mesmo título, cada um na sua lista
function listMatchCheck(t) {
  const p = partner(); if (!p || !t || ourItem(t)) return;
  if (!state.listMatches.some(x => key(x) === key(t))) return;
  toast(`💞 Match de lista! ${first(p)} também quer ver ${t.title}. Que tal passar pra lista de vocês?`);
}
function matchBox() {
  const ms = state.listMatches.filter(x => !ourItem(x));
  if (!ms.length) return '';
  return `<div class="match-box"><p><b>💞 Match de lista!</b> Vocês dois salvaram ${ms.length === 1 ? 'este' : 'estes'} na lista de cada um:</p>
    <div class="match-list">${ms.slice(0, 6).map(x => `<div>${poster(x, 'w92')}<span>${esc(x.title)}</span><button class="btn sm" data-to-ours="${esc(x.id)}">Levar pra lista de vocês</button></div>`).join('')}</div></div>`;
}
const ourTile = (w, i) => `<button class="tile" style="--i:${i}" data-watch="${esc(w.id)}"><div style="position:relative">${poster(w, 'w342')}</div>
      <h3>${esc(w.title)}</h3>
      <div class="heat">${state.members.map(m => { const l = state.interest.find(x => x.watch_id === w.id && x.user_id === m.id)?.level || 0; return `<span>${esc(initial(m))} ${[1, 2, 3].map(n => `<i class="${n <= l ? 'on' : ''}"></i>`).join('')}</span>`; }).join('')}</div></button>`;
// Lista do casal: era a aba Lista; com a lista pessoal, mora na aba do casal
function sharedListView(embedded) {
  const sort = filters.list || 'quer';
  const heat = w => state.members.reduce((a, m) => a + (state.interest.find(i => i.watch_id === w.id && i.user_id === m.id)?.level ?? 0), 0);
  let items = [...state.watch];
  if (sort === 'movie' || sort === 'tv') items = items.filter(w => w.media_type === sort);
  if (sort === 'quer') items.sort((a, b) => heat(b) - heat(a));
  if (embedded) return `<h2 class="sec" style="margin-top:22px">Lista de vocês 💞</h2>${matchBox()}
    ${state.watch.length ? `<div class="chips" data-filter="list">${[['quer', 'Mais desejados'], ['novos', 'Recentes'], ['movie', 'Filmes'], ['tv', 'Séries']].map(([v, l]) => `<button class="chip" data-v="${v}" aria-pressed="${sort === v}">${l}</button>`).join('')}</div>
    <div class="grid">${items.map((w, i) => ourTile(w, i)).join('')}</div>` : '<p class="muted">Nada aqui ainda. Nos detalhes de um filme, toque em “💞 Lista de vocês”.</p>'}`;
  return `<section class="hero">
      ${reelArt()}
      <h1>${solo() ? 'Quero ver' : 'Queremos ver'}</h1>
      <p>Para nunca mais esquecer aquele filme que alguém indicou.</p>
      <div class="stats"><div><b>${state.watch.length}</b><small>na lista</small></div><div><b>${state.watch.filter(w => heat(w) >= (solo() ? 3 : 5)).length}</b><small>${solo() ? 'quero muito' : 'os dois querem muito'}</small></div></div>
    </section>
    ${state.watch.length ? `<div class="chips" data-filter="list">${[['quer', 'Mais desejados'], ['novos', 'Recentes'], ['movie', 'Filmes'], ['tv', 'Séries']].map(([v, l]) => `<button class="chip" data-v="${v}" aria-pressed="${sort === v}">${l}</button>`).join('')}</div>
    <div class="grid">${items.map((w, i) => `<button class="tile" style="--i:${i}" data-watch="${esc(w.id)}"><div style="position:relative">${poster(w, 'w342')}${Date.now() - new Date(w.created_at) < 2 * 864e5 ? '<span class="badge-new">novo</span>' : ''}</div>
      <h3>${esc(w.title)}</h3>
      <div class="heat">${state.members.map(m => { const l = state.interest.find(x => x.watch_id === w.id && x.user_id === m.id)?.level || 0; return `<span>${esc(initial(m))} ${[1, 2, 3].map(n => `<i class="${n <= l ? 'on' : ''}"></i>`).join('')}</span>`; }).join('')}</div>
    </button>`).join('')}</div>
    <div style="margin-top:18px"><button class="btn block dark" data-act="search">Adicionar à lista</button></div>`
    : empty('A lista está vazia', 'Busque um filme ou série e toque em “Quero ver”.', 'Adicionar o primeiro')}`;
}

function emptyArt() {
  const d = prefs.deco || 'claquete';
  if (d === 'rolos') return reelArt('');
  return sticker(d === 'figurinha' && hasSticker(me()?.avatar) ? me().avatar : d === 'pipoca' ? 'pipoca' : 'claquete', 'empty-art');
}
function empty(title, text, action) {
  return `<div class="empty-state">${emptyArt()}<h2>${title}</h2><p>${text}</p>${action ? `<button class="btn" data-act="search">${action}</button>` : ''}</div>`;
}

/* ---------------- Vamos assistir o quê? ---------------- */
let quiz = null; // { step, answers }
// "Só eu" x "Nós dois": a rodada só minha fica no aparelho e não avisa o par. O app lembra a última escolha.
const localMode = () => !solo() && prefs.decideFor === 'me';
const LKEY = () => 'tutscine-mydecide-' + state.user.id;
let mineD = null;
const loadMine = () => { if (!mineD || mineD.uid !== state.user.id) { try { mineD = JSON.parse(localStorage.getItem(LKEY())); } catch { mineD = null; } mineD = mineD || { session: null, votes: [] }; mineD.uid = state.user.id; } return mineD; };
const saveMine = () => { try { localStorage.setItem(LKEY(), JSON.stringify(mineD)); } catch {} lastRoute = ''; render(); };
const dS = () => localMode() ? loadMine().session : state.session;
const dV = () => localMode() ? loadMine().votes : state.votes;
const dM = () => localMode() ? [me()] : state.members;
const D = {
  start: async (answers, candidates) => { if (!localMode()) return decide.start(answers, candidates); loadMine(); mineD.session = { id: 'local', answers, candidates, status: 'open', chosen: null, created_at: new Date().toISOString() }; mineD.votes = []; saveMine(); },
  vote: async (k, v) => { if (!localMode()) return decide.vote(k, v); loadMine(); mineD.votes = mineD.votes.filter(x => x.item_key !== k).concat({ user_id: state.user.id, item_key: k, vote: v }); saveMine(); },
  unvote: async k => { if (!localMode()) return decide.unvote(k); loadMine(); mineD.votes = mineD.votes.filter(x => x.item_key !== k); saveMine(); },
  finish: async (status, chosen) => { if (!localMode()) return decide.finish(status, chosen); loadMine(); if (mineD.session) mineD.session = { ...mineD.session, status, chosen }; saveMine(); },
};
const decideList = () => (solo() || localMode()) && personal() ? state.myList : state.watch;
const quizQs = () => quiz.qs.filter(q => !q.when || q.when(quiz.answers));
function decideView() {
  const s = dS();
  const ms = dM();
  if (quiz) {
    if (quiz.step === 'loading') return `<div class="empty-state">${emptyArt()}<h2>Separando ${prefs.foco ? 5 : 8} opções…</h2><p>${quiz.line || (quiz.line = loadingLine())}</p></div>`;
    const qs = quizQs(), q = qs[quiz.step];
    const md = MODES.find(m => m.id === quiz.mode);
    const sel = Array.isArray(quiz.answers[q.id]) ? quiz.answers[q.id] : [];
    const opts = optionsOf(q, quiz.answers);
    return `<div class="step"><div class="progress">${qs.map((_, i) => `<i class="${i <= quiz.step ? 'on' : ''}"></i>`).join('')}</div>
      <p class="muted small mode-line"><span class="mini-art">${MODE_ART[md.id]}</span>${esc(md.name)} · ${quiz.step + 1} de ${qs.length}</p>
      <h1>${esc(q.title)}</h1>${q.hint ? `<p class="muted">${esc(q.hint)}</p>` : ''}
      ${q.multi ? `<div class="gpick">${opts.map((o, i) => `<button class="gchip${o.v === 'tanto' ? ' any' : ''}" style="--i:${i}" data-multi="${o.v}" aria-pressed="${sel.includes(o.v)}">${esc(o.label)}</button>`).join('')}</div>
        <button class="btn" data-act="multi-ok" ${sel.length ? '' : 'disabled'}>${sel.length ? (sel.includes('tanto') ? 'Bora, me surpreenda' : `Continuar com ${sel.length}`) : 'Escolha pelo menos um'}</button>`
      : `<div class="options">${opts.map((o, i) => `<button class="option" style="--i:${i}" data-ans="${o.v}"><b>${esc(o.label)}</b>${o.hint ? `<small>${esc(o.hint)}</small>` : ''}</button>`).join('')}</div>`}
      <button class="btn ghost" data-act="quit">Cancelar</button></div>`;
  }
  if (!s || s.status === 'closed') return `<section class="hero tiffany">${heroArt()}<p class="eyebrow">${eiJogador()}</p><h1>Vamos assistir o quê?</h1>
      ${!solo() ? `<div class="seg who-decide" role="group" aria-label="Pra quem é"><button type="button" data-act="for-me" aria-pressed="${localMode()}">🙋 Só eu</button><button type="button" data-act="for-us" aria-pressed="${!localMode()}">💞 Nós dois</button></div>` : ''}
      <p>${ms.length < 2 ? `Escolha o modo, responda as perguntas e receba até ${prefs.foco ? 5 : 8} opções. O primeiro sim é o escolhido. A dois, cada um vota no próprio celular e vira match.` : `Escolham o modo, respondam as perguntas e recebam até ${prefs.foco ? 5 : 8} opções. Cada um diz sim ou não no próprio celular. Deu match, tá decidido.`}</p></section>
      <div class="modes">${MODES.map((m, i) => `<button class="mode" style="--i:${i}" data-mode="${m.id}"><span class="art">${MODE_ART[m.id]}</span><b>${esc(m.name)}</b><small>${esc(m.hint)}</small></button>`).join('')}</div>
      ${ms.length < 2 ? '<p class="muted small" style="margin-top:12px">Quer decidir a dois, com match? <a href="#/juntos">Conecte seu par</a>.</p>' : ''}
      <a class="to-recs" href="#/pravoce">${ICON.pravoce}<span><b>Sem paciência pra perguntas?</b><small>Veja as indicações feitas pra você, pelo que você já viu e pela sua lista.</small></span></a>`;

  const m = matches(s, dV(), ms);
  const chosen = s.status === 'matched' ? s.chosen : null;
  if (chosen) {
    const c = chosen;
    return `<div class="match">${poster(c, 'w500')}<h1>${ms.length < 2 ? 'Escolhido!' : 'Deu match!'}</h1>${ms.length < 2 ? '' : '<p class="eyebrow">Love é tudo 💘</p>'}
      <h2>${esc(c.title)}</h2><p class="muted">${kind(c)}${c.year ? ' · ' + c.year : ''}${c.runtime ? ' · ' + c.runtime + ' min' : ''}</p>
      <div class="btns" style="width:100%;max-width:420px"><button class="btn ghost" data-act="details">Detalhes</button><button class="btn ghost" data-act="reopen">Voltar às opções</button></div>
      <button class="btn dark block" data-act="again" style="max-width:420px">Nova rodada</button></div>`;
  }
  // Todas as opções de uma vez: a pessoa olha com calma, curte ou descarta, e pode mudar de ideia
  const myVote = k => dV().find(v => v.user_id === state.user.id && v.item_key === k)?.vote;
  const isMatch = new Set(m.map(key));
  const p = partner();
  const liked = s.candidates.filter(c => myVote(key(c)) === true).length;
  const pDone = p && !localMode() ? new Set(dV().filter(v => v.user_id === p.id).map(v => v.item_key)).size : 0;
  const alone = ms.length < 2;
  const pool = alone ? s.candidates.filter(c => myVote(key(c)) === true) : m;
  const head = alone
    ? `<h1>Escolha com calma</h1><p class="muted">Curta quantos quiser com o ♥. Depois escolha um ou deixe a sorte decidir.</p>`
    : `<h1>Escolham com calma</h1><p class="muted">Cada um curte quantos quiser no próprio celular. Onde os dois curtirem, aparece <b>Match</b>.</p>`;
  return `<section class="pick-head">${head}
      <div class="pick-stats"><span>Você curtiu <b>${liked}</b> de ${s.candidates.length}</span>${p ? `<span class="pp"><span class="dot" style="background:${esc(p.color)}">${face(p)}</span>${esc(first(p))} já olhou ${pDone} de ${s.candidates.length}</span>` : ''}${!alone ? `<span>Matches: <b>${m.length}</b></span>` : ''}</div>
      ${pool.length > 1 ? `<button class="btn" data-act="lucky">🎲 Sortear entre ${alone ? 'os curtidos' : 'os matches'} (${pool.length})</button>` : ''}
    </section>
    <div class="pick-grid">${s.candidates.map((c, i) => {
      const k = key(c), v = myVote(k), mt = isMatch.has(k);
      const can = alone ? v === true : mt;
      const sep = s.candidates.length > 3 && (i === 0 || i === 3) ? `<h3 class="pick-sep">${i === 0 ? '🎯 As apostas' : 'Outras opções'}</h3>` : '';
      return `${sep}<article class="pick ${v === true ? 'liked' : v === false ? 'nope' : ''} ${mt && !alone ? 'is-match' : ''}" style="--i:${i}">
        <button class="pick-poster" data-pick-info="${esc(k)}" aria-label="Detalhes de ${esc(c.title)}">${poster(c, 'w342')}${mt && !alone ? '<span class="match-badge">Match!</span>' : ''}</button>
        <div class="pick-body"><h3>${esc(c.title)}</h3>
          ${onMine(c)}<p class="small muted">${c.vote ? pub(c.vote) + ' · ' : ''}${kind(c)}${c.year ? ' · ' + c.year : ''}${c.runtime ? ' · ' + c.runtime + ' min' : ''}${!c.why && c.from === 'lista' ? ' · da lista' : ''}</p>${c.why ? `<p class="why small">${c.relaxed ? 'Chegou perto: ' : 'Porque: '}${esc(c.why)}</p>` : ''}
          ${c.overview ? `<p class="pick-ov">${esc(c.overview)}</p>` : ''}
          <div class="pick-btns"><button class="round sm" data-pv="0" data-k="${esc(k)}" aria-pressed="${v === false}" aria-label="Não"><svg viewBox="0 0 24 24"><path d="M6 6l12 12M18 6L6 18" stroke="currentColor" stroke-width="2.6" stroke-linecap="round"/></svg></button>
            <button class="round sm yes" data-pv="1" data-k="${esc(k)}" aria-pressed="${v === true}" aria-label="Curti"><svg viewBox="0 0 24 24"><path d="M12 20s-7-4.4-7-10a4 4 0 0 1 7-2.6A4 4 0 0 1 19 10c0 5.6-7 10-7 10z" fill="currentColor"/></svg></button>
            ${can ? `<button class="btn sm" data-choose="${esc(k)}">Bora esse!</button>` : ''}</div>
        </div></article>`;
    }).join('')}</div>
    <button class="btn dark block" data-act="again" style="margin-top:18px">Nova rodada</button>
    <button class="link brb" data-act="brb">🏃 Vou ali resolver um problema</button>`;
}

let lastMatches = 0;
async function setVote(k, yes) {
  const cur = dV().find(v => v.user_id === state.user.id && v.item_key === k)?.vote;
  try { if (cur === yes) await D.unvote(k); else await D.vote(k, yes); } catch (e) { fail(e); }
}
function loveFail(err) {
  console.warn(err);
  toast(/send_love|function|schema cache/i.test(err?.message || '') ? 'Falta um passo rápido no Supabase pra isso funcionar (update-voz.sql).' : 'Não consegui enviar agora.');
}
// "Vou ali resolver um problema": quando a pessoa volta, "Better call <nome>"
function welcomeBack() {
  const t = prefs.brb; if (!t || Date.now() - t < 20e3) return;
  setPref('brb', 0);
  if (dS()?.status === 'open') setTimeout(() => toast(backLine(first(me()))), 600);
}
document.addEventListener('visibilitychange', () => { if (document.visibilityState === 'visible' && state.couple) welcomeBack(); });
async function choose(c) {
  await D.finish('matched', c).catch(fail);
  confetti(); toast('Pipoca na mão!');
}
view.addEventListener('click', e => {
  const pv = e.target.closest('[data-pv]'); if (pv) return setVote(pv.dataset.k, pv.dataset.pv === '1');
  const ch = e.target.closest('[data-choose]'); if (ch) return choose(dS().candidates.find(c => key(c) === ch.dataset.choose));
  const pi = e.target.closest('[data-pick-info]'); if (pi) return titleSheet(dS().candidates.find(c => key(c) === pi.dataset.pickInfo));
});
// Comemora quando aparece um match novo
subscribe(() => {
  const s = state.session; if (!s || s.status !== 'open' || state.members.length < 2 || localMode()) { lastMatches = 0; return; }
  const n = matches(s, state.votes, state.members).length;
  if (n > lastMatches && location.hash.startsWith('#/decidir')) { confetti(); toast(n === 1 ? 'Deu match! Love é tudo 💘' : `Mais um match! Agora são ${n}. Love é tudo.`); }
  lastMatches = n;
});
function confetti() {
  if (matchMedia('(prefers-reduced-motion: reduce)').matches) return;
  const c = document.createElement('div'); c.className = 'confetti';
  c.innerHTML = Array.from({ length: 60 }, () => `<i style="left:${Math.random() * 100}%;background:${['#0abab5', '#e0913f', '#2a1a12', '#fff'][Math.floor(Math.random() * 4)]};animation-delay:${Math.random() * .6}s;animation-duration:${1.4 + Math.random()}s"></i>`).join('');
  document.body.append(c); setTimeout(() => c.remove(), 3000);
}

/* ---------------- Roteador e abas ---------------- */
const go = h => { if (location.hash !== h) location.hash = h; else render(); };
function route() {
  const h = location.hash.replace(/^#\/?/, '');
  if (h.startsWith('u/')) return { name: 'person', id: h.slice(2) };
  if (['juntos', 'lista', 'decidir', 'amigos', 'pravoce'].includes(h)) return { name: h };
  return { name: 'person', id: state.user.id };
}
const ICON = {
  pravoce: '<svg viewBox="0 0 24 24"><path d="M12 2.5l2.2 6.1 6.3.4-4.9 4 1.6 6.2L12 15.6l-5.2 3.6 1.6-6.2-4.9-4 6.3-.4z" fill="none" stroke="currentColor" stroke-width="2" stroke-linejoin="round"/><path d="M19 2v4M17 4h4" stroke="currentColor" stroke-width="1.8" stroke-linecap="round"/></svg>',
  par: '<svg viewBox="0 0 24 24"><path d="M12 20s-7-4.4-7-10a4 4 0 0 1 7-2.6A4 4 0 0 1 19 10c0 5.6-7 10-7 10z" fill="currentColor"/></svg>',
  amigos: '<svg viewBox="0 0 24 24"><circle cx="9" cy="8" r="3.6" fill="none" stroke="currentColor" stroke-width="2"/><path d="M2.5 20c.6-3.6 3.2-5.6 6.5-5.6s5.9 2 6.5 5.6" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"/><circle cx="17" cy="9" r="2.8" fill="currentColor"/><path d="M16.5 14.2c2.8.2 4.6 2 5 5" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"/></svg>',
  juntos: '<svg viewBox="0 0 24 24"><circle cx="9" cy="12" r="5.5" fill="none" stroke="currentColor" stroke-width="2"/><circle cx="15" cy="12" r="5.5" fill="none" stroke="currentColor" stroke-width="2"/></svg>',
  lista: '<svg viewBox="0 0 24 24"><path d="M7 3h10a1 1 0 0 1 1 1v17l-6-4-6 4V4a1 1 0 0 1 1-1z" fill="none" stroke="currentColor" stroke-width="2" stroke-linejoin="round"/></svg>',
  decidir: '<svg viewBox="0 0 24 24"><path d="M3 7.5A1.5 1.5 0 0 1 4.5 6h15A1.5 1.5 0 0 1 21 7.5V10a2 2 0 0 0 0 4v2.5a1.5 1.5 0 0 1-1.5 1.5h-15A1.5 1.5 0 0 1 3 16.5V14a2 2 0 0 0 0-4z" fill="none" stroke="currentColor" stroke-width="2" stroke-linejoin="round"/><path d="M15.5 6.5v11" stroke="currentColor" stroke-width="1.6" stroke-dasharray="2 2"/><path d="M9 8.6l1 2.1 2.3.3-1.7 1.6.4 2.3L9 13.8l-2 1.1.4-2.3-1.7-1.6 2.3-.3z" fill="currentColor"/></svg>',
};
function renderTabs(r) {
  const people = [me(), partner()].filter(Boolean);
  const m0 = me();
  const cur = r.name === 'person' ? (r.id === state.user.id ? 'me' : 'amigos') : r.name;
  $('#tabs').innerHTML = `<a href="#/u/${esc(m0.id)}" aria-current="${cur === 'me' ? 'page' : 'false'}"><i class="dot" style="background:${esc(m0.color)}">${face(m0)}</i><span>${esc(first(m0))}</span></a>`
    + `<a href="#/amigos" aria-current="${cur === 'amigos' ? 'page' : 'false'}">${ICON.amigos}<span>Amigos</span></a>`
    + (people.length > 1 ? `<a href="#/juntos" aria-current="${cur === 'juntos' ? 'page' : 'false'}">${ICON.juntos}<span>${esc(people.map(initial).join(' + '))}</span></a>`
      : `<a href="#/juntos" class="invite-tab" aria-current="${cur === 'juntos' ? 'page' : 'false'}">${ICON.par}<span>Par</span></a>`)
    + `<a href="#/lista" aria-current="${cur === 'lista' ? 'page' : 'false'}">${ICON.lista}<span>Lista</span></a>`
    + `<a href="#/pravoce" aria-current="${cur === 'pravoce' ? 'page' : 'false'}">${ICON.pravoce}<span>Pra você</span></a>`
    + `<a href="#/decidir" aria-current="${cur === 'decidir' ? 'page' : 'false'}">${ICON.decidir}<span>O que ver?</span></a>`;
  const m = me(); const b = $('#btn-me'); b.innerHTML = face(m); b.style.background = m.color;
}

let lastRoute = '';
function render() {
  if (!state.couple) return;
  const r = route();
  renderTabs(r);
  renderBell();
  const sig = JSON.stringify(r);
  const html = r.name === 'juntos' && state.members.length < 2 ? pairView() : r.name === 'amigos' ? friendsView() : r.name === 'person' ? personView(r.id) : r.name === 'juntos' ? togetherView() : r.name === 'lista' ? listView() : r.name === 'pravoce' ? recsView() : decideView();
  view.innerHTML = html;
  if ($('#recs')) fillRecs();
  if (sig !== lastRoute) { view.classList.remove('view-in'); void view.offsetWidth; view.classList.add('view-in'); scrollTo(0, 0); lastRoute = sig; }
}

view.addEventListener('click', async e => {
  const t = e.target;
  const rx = t.closest('[data-react]'); if (rx) { e.stopPropagation(); return reactSheet(state.entries.find(x => x.id === rx.dataset.react)); }
  const ia = t.closest('[data-ind-a]'); if (ia) return answerInd(ia.dataset.id, ia.dataset.indA);
  const di = t.closest('[data-duel]'); if (di) { const d = state.duels.find(x => x.id === di.dataset.duel); return d && (bothDone(d) ? duelResult(d) : duelSheet(d)); }
  if (t.closest('[data-act="duel-new"]')) return duelNew();
  if (t.closest('[data-act="ind-more"]')) { showAllSent = true; return render(); }
  const entry = t.closest('[data-entry]');
  if (entry) { const en = state.entries.find(x => x.id === entry.dataset.entry); return blind(en) ? coupleSheet(en) : titleSheet(en); }
  const duo = t.closest('[data-duo]'); if (duo) return coupleSheet(togetherItems().find(x => key(x) === duo.dataset.duo));
  const w = t.closest('[data-watch]'); if (w) return watchSheet(state.watch.find(x => x.id === w.dataset.watch));
  const mi = t.closest('[data-mine-item]'); if (mi) return mySheet(state.myList.find(x => x.id === mi.dataset.mineItem));
  const tou = t.closest('[data-to-ours]'); if (tou) { const x = state.myList.find(i => i.id === tou.dataset.toOurs); if (!x) return; tou.disabled = true; try { await watch.add(x, Math.max(x.level || 2, 3), x.note || null); await myList.remove(x.id); toast('Foi pra lista de vocês 💞'); confetti(); } catch (err) { fail(err); } return; }
  const chip = t.closest('.chip'); if (chip) { filters[chip.parentElement.dataset.filter] = chip.dataset.v; return render(); }
  const mode = t.closest('[data-mode]');
  if (mode) { quiz = { mode: mode.dataset.mode, qs: questionsFor(mode.dataset.mode), step: 0, answers: { mode: mode.dataset.mode, ...presetFor(mode.dataset.mode) } }; lastRoute = ''; return render(); }
  const mu = t.closest('[data-multi]');
  if (mu && quiz) {
    const q = quizQs()[quiz.step]; let arr = Array.isArray(quiz.answers[q.id]) ? quiz.answers[q.id] : [];
    const v = mu.dataset.multi;
    arr = arr.includes(v) ? arr.filter(x => x !== v) : v === 'tanto' ? ['tanto'] : [...arr.filter(x => x !== 'tanto'), v];
    quiz.answers[q.id] = arr; const y = scrollY; render(); scrollTo(0, y); return;
  }
  const lv = t.closest('[data-love]');
  if (lv) { try { await couples.love({ q: 'answer', text: LOVE_ANSWERS[+lv.dataset.love] }); toast('Resposta enviada 💘'); confetti(); } catch (err) { loveFail(err); } lastRoute = ''; return render(); }
  const ans = t.closest('[data-ans]');
  if ((ans || t.closest('[data-act="multi-ok"]')) && quiz) {
    if (ans) quiz.answers[quizQs()[quiz.step].id] = ans.dataset.ans;
    if (quiz.step < quizQs().length - 1) { quiz.step++; lastRoute = ''; return render(); }
    quiz.step = 'loading'; render();
    try {
      const want = prefs.foco ? 5 : 8;
      let cands = await buildCandidates(quiz.answers, myServices().length ? want + 4 : want, myTaste, decideList());
      cands = (await withProviders(cands)).slice(0, want);
      if (!cands.length) { quiz = null; toast('Não achei opções. Tenta outras respostas?'); return render(); }
      await D.start(quiz.answers, cands);
    } catch (err) { fail(err); }
    quiz = null; lastRoute = ''; return render();
  }
  const acc = t.closest('[data-accept]'); if (acc) { await friends.accept(acc.dataset.accept).catch(fail); return toast('Agora vocês são amigos'); }
  const dec = t.closest('[data-decline]'); if (dec) { await friends.remove(dec.dataset.decline).catch(fail); return; }
  const act = t.closest('[data-act]')?.dataset.act;
  if (act === 'me') return meSheet();
  if (act === 'retro-couple') return retroScreen(true);
  if (act === 'retro-me') return retroScreen(false);
  if (act === 'taste') return tasteSheet();
  if (act === 'recs-more') return fillRecs(true);
  if (act === 'rec-hide') { hideRec(t.closest('[data-act]').dataset.k); return fillRecs(); }
  if (act === 'log-chosen') { const c = state.session?.candidates?.find(x => key(x) === key(state.session.chosen || {})); return c && logSheet(c, null, state.members.length > 1 ? 'together' : undefined); }
  if (act === 'copy-pair') { const c = state.couple.invite_code; return navigator.clipboard?.writeText(c).then(() => toast('Código copiado'), () => toast('Seu código: ' + c)); }
  if (act === 'copy-code') { const c = demo ? demoCtl.myCode() : me().friend_code; return navigator.clipboard?.writeText(c).then(() => toast('Código copiado'), () => toast('Seu código: ' + c)); }
  if (act === 'search') return searchSheet();
  if (act === 'for-me' || act === 'for-us') { setPref('decideFor', act === 'for-me' ? 'me' : 'us'); lastRoute = ''; return render(); }
  if (act === 'again') { if (dS()) await D.finish('closed', dS().chosen).catch(fail); quiz = null; lastRoute = ''; return render(); }
  if (act === 'custom') return customSheet();
  if (act === 'quit') { quiz = null; return render(); }
  if (act === 'love-ask') { try { await couples.love({ q: 'ask' }); toast(`Pergunta enviada pra ${first(partner())} 💘`); } catch (err) { loveFail(err); } return; }
  if (act === 'brb') { setPref('brb', Date.now()); return toast(pauseLine()); }
  if (act === 'lucky') { const s = dS(); const pool = dM().length < 2 ? s.candidates.filter(c => dV().some(v => v.user_id === state.user.id && v.item_key === key(c) && v.vote)) : matches(s, state.votes, state.members); if (pool.length) return choose(pool[Math.floor(Math.random() * pool.length)]); }
  if (act === 'reopen') { await D.finish('open', null).catch(fail); return; }
  if (act === 'details') return titleSheet(dS().chosen);
});
async function paired() { await loadCouple(); go('#/juntos'); render(); confetti(); setTimeout(() => toast(`Conectados! A aba ${state.couple.name} é de vocês.`), 400); }
view.addEventListener('submit', async e => {
  if (e.target.id === 'f-pair-sim') { e.preventDefault(); demoCtl.partnerJoins($('#sim-name').value.trim()); return paired(); }
  if (e.target.id === 'f-pair-join') {
    e.preventDefault();
    const code = $('#pair-code').value.trim(); if (!code) return;
    if (demo) { demoCtl.joinCouple(); return paired(); }
    try { await couples.join(code); await paired(); }
    catch (err) { toast(/invalid_code/.test(err.message) ? 'Código não encontrado.' : /couple_full/.test(err.message) ? 'Esse casal já tem duas pessoas.' : /already_in_couple/.test(err.message) ? 'Você já tem uma conexão com alguém.' : 'Não deu certo. Tenta de novo?'); }
    return;
  }
  if (e.target.id !== 'f-friend') return;
  e.preventDefault();
  const code = $('#fr-code').value.trim(); if (!code) return;
  try { const f = await friends.add(code); toast(f.status === 'accepted' || !f.status ? `Pronto! ${first(f)} está nos seus amigos.` : 'Pedido enviado'); }
  catch (err) { toast(/invalid_code/.test(err.message) ? 'Código não encontrado.' : /self/.test(err.message) ? 'Esse é o seu código.' : 'Não deu certo. Tenta de novo?'); }
});
$('#btn-search').onclick = searchSheet;
$('#btn-bell').onclick = activitySheet;
$('#btn-me').onclick = meSheet;
addEventListener('hashchange', () => { closeSheet(); render(); });

/* ---------------- Entrada (login e casal) ---------------- */
function showApp(on) { $('#bar').hidden = !on; $('#tabs').hidden = !on; }
function setupWarning() {
  showApp(false);
  view.innerHTML = `<div class="welcome"><div class="setup-warning"><h2>Falta configurar</h2><p class="muted">Preencha o arquivo <b>js/config.js</b> com as chaves do Supabase e do TMDB.</p></div></div>`;
}
function welcome(mode = demo ? 'up' : 'in', msg = '') {
  showApp(false);
  view.innerHTML = `<div class="welcome">
    <div class="art brand"><img src="icons/logo.svg" alt="" width="132" height="132"><div><h1>Tutscine</h1><p style="opacity:.8;margin-top:8px">Seu diário de filmes e séries. Dê notas, guarde o que quer ver e decida o que assistir. Melhor ainda a dois.</p></div></div>
    <div class="seg"><button type="button" data-m="in" aria-pressed="${mode === 'in'}">Entrar</button><button type="button" data-m="up" aria-pressed="${mode === 'up'}">Criar conta</button></div>
    <form class="form" id="f-auth">
      ${mode === 'up' ? '<label class="f">Seu nome<input type="text" id="a-name" autocomplete="given-name" placeholder="Ex.: Túlio" required maxlength="30"></label>' : ''}
      <label class="f">E-mail<input type="email" id="a-email" autocomplete="email" required></label>
      <label class="f">Senha<input type="password" id="a-pass" autocomplete="${mode === 'up' ? 'new-password' : 'current-password'}" minlength="6" required></label>
      ${mode === 'in' ? '<button type="button" class="link" id="a-forgot">Esqueci minha senha</button>' : ''}
      ${mode === 'up' ? `<div class="pr-row">
        <label>Gênero<select id="a-gender"><option value="">Escolha</option><option value="mulher">Mulher</option><option value="homem">Homem</option><option value="nao-binario">Não-binário</option><option value="outro">Outro</option><option value="prefiro-nao-dizer">Prefiro não dizer</option></select></label>
        <label>Nascimento<input type="date" id="a-birth" max="${localToday()}"></label></div>
        <label class="check"><input type="checkbox" id="a-optin"><span>Quero receber novidades do Tutscine por e-mail.</span></label>
        <p class="muted small">Gênero e data de nascimento são opcionais e ficam visíveis só para você. Usamos apenas para entender, de forma agregada, quem usa o app. Você pode apagar a qualquer momento.</p>` : ''}
      ${msg ? `<p class="${/enviamos|alterada/i.test(msg) ? 'ok' : 'err'}">${esc(msg)}</p>` : ''}
      <button class="btn block" id="a-go">${mode === 'up' ? 'Criar minha conta' : 'Entrar'}</button>
      ${demo ? '<p class="muted small">Prévia: nada é enviado para lugar nenhum, pode inventar o e-mail e a senha.</p>' : ''}
    </form></div>`;
  $('.seg', view).onclick = e => { const b = e.target.closest('[data-m]'); if (b) welcome(b.dataset.m); };
  const fg = $('#a-forgot', view); if (fg) fg.onclick = () => forgotScreen($('#a-email').value.trim());
  $('#f-auth', view).onsubmit = async e => {
    e.preventDefault(); $('#a-go').disabled = true;
    if (demo) { if (mode === 'in') return welcome('up', 'Na prévia ainda não existe conta. Crie uma.'); demoCtl.signUp($('#a-name').value.trim(), $('#a-gender')?.value); return start(await auth.session()); }
    const email = $('#a-email').value.trim(), pass = $('#a-pass').value;
    try {
      const extra = mode === 'up' ? { gender: $('#a-gender').value || null, birth_date: $('#a-birth').value || null, marketing_opt_in: $('#a-optin').checked } : {};
      const r = mode === 'up' ? await auth.signUp($('#a-name').value.trim(), email, pass, extra) : await auth.signIn(email, pass);
      if (!r.session) return welcome('in', 'Conta criada. Confirme pelo link que chegou no seu e-mail e depois entre.');
      start(r.session);
    } catch (err) { welcome(mode, /Invalid login/i.test(err.message) ? 'E-mail ou senha errados.' : err.message); }
  };
}
function forgotScreen(email = '', msg = '') {
  showApp(false);
  view.innerHTML = `<div class="welcome">
    <div class="art brand"><img src="icons/logo.svg" alt="" width="96" height="96"><div><h1>Esqueci minha senha</h1><p style="opacity:.8;margin-top:8px">Use o código de recuperação que você guardou quando criou a conta.</p></div></div>
    <form class="form" id="f-forgot">
      <label class="f">E-mail da sua conta<input type="email" id="fg-email" autocomplete="email" required value="${esc(email)}"></label>
      <label class="f">Código de recuperação<input type="text" id="fg-code" placeholder="TUTS-XXXX-XXXX-XXXX" autocapitalize="characters" autocomplete="off" spellcheck="false" required></label>
      <label class="f">Senha nova<input type="password" id="fg-pass" autocomplete="new-password" minlength="6" required></label>
      ${msg ? `<p class="err">${esc(msg)}</p>` : ''}
      <button class="btn block" id="fg-go">Trocar a senha e entrar</button>
      <button type="button" class="link" id="fg-back">Voltar para o login</button></form>
    <p class="muted small" style="margin-top:14px">Perdeu o código também? Peça ajuda a quem cuida do Tutscine.</p></div>`;
  $('#fg-back').onclick = () => welcome('in');
  $('#f-forgot').onsubmit = async e => {
    e.preventDefault(); $('#fg-go').disabled = true;
    const em = $('#fg-email').value.trim(), code = $('#fg-code').value.trim(), pw = $('#fg-pass').value;
    try {
      const r = await auth.resetWithCode(em, code, pw);
      if (r === 'ok') {
        if (demo) { toast('Senha trocada! Na prévia não existe senha de verdade.'); return welcome('in'); }
        await auth.signIn(em, pw); toast('Senha trocada! Bem-vindo de volta.');
        return; // a entrada no app acontece pelo onChange; lá aparece um código novo para guardar
      }
      forgotScreen(em, r === 'locked' ? 'Muitas tentativas erradas. Espere 1 hora e tente de novo.' : r === 'weak_password' ? 'A senha nova precisa ter pelo menos 6 caracteres.' : 'E-mail ou código não conferem. Confira e tente de novo.');
    } catch (err) { forgotScreen(em, /reset_password_with_code|function/i.test(err.message) ? 'Essa função ainda não foi ligada no banco.' : 'Não deu certo. Tenta de novo?'); }
  };
}
function newPasswordScreen(msg = '') {
  showApp(false);
  view.innerHTML = `<div class="welcome">
    <div class="art brand"><img src="icons/logo.svg" alt="" width="96" height="96"><div><h1>Senha nova</h1><p style="opacity:.8;margin-top:8px">Escolha a senha que você vai usar daqui pra frente.</p></div></div>
    <form class="form" id="f-np"><label class="f">Senha nova<input type="password" id="np-pass" autocomplete="new-password" minlength="6" required></label>
      ${msg ? `<p class="err">${esc(msg)}</p>` : ''}
      <button class="btn block" id="np-go">Salvar senha</button></form></div>`;
  $('#f-np').onsubmit = async e => {
    e.preventDefault(); $('#np-go').disabled = true;
    try { await auth.newPassword($('#np-pass').value); history.replaceState(null, '', location.pathname); toast('Senha alterada!'); start(await auth.session()); }
    catch (err) { newPasswordScreen(/different|same/i.test(err.message) ? 'Use uma senha diferente da antiga.' : err.message); }
  };
}
async function enter() {
  let c = await loadCouple();
  // Todo mundo começa com o próprio espaço: o app funciona sozinho, e o par entra depois
  if (!c && !demo) { await couples.create(state.user.name || 'Eu'); c = await loadCouple(); }
  showApp(true);
  myTaste = migrateTaste(await taste.get().catch(() => null));
  setWho(state.user.gender, first(me()));
  render();
  checkAlerts();
  applyFesta(true);
  welcomeBack();
  if (!demo && VAPID_PUBLIC_KEY) push.sync(VAPID_PUBLIC_KEY).catch(e => console.warn('push', e));
  const has = await auth.hasRecovery().catch(() => true); // se o banco ainda não tem a função, segue sem
  if (!has) { $('#splash').classList.add('out'); try { await new Promise(r => setTimeout(r, 500)); await codeSheet(await auth.recoveryCode(), true); } catch (e) { console.warn(e); } }
  const tk = 'tasteAsked-' + state.user.id, vk = 'tasteV' + TASTE_V + '-' + state.user.id;
  if (!myTaste?.done && !prefs[tk]) { setPref(tk, true); setPref(vk, true); setTimeout(tasteSheet, 400); }
  else if ((myTaste?.v || 1) < TASTE_V && !prefs[vk]) { setPref(vk, true); setTimeout(tasteUpdateInvite, 900); }
}
let unsub;
async function start(session) {
  state.user = { id: session.user.id, email: session.user.email, name: session.user.user_metadata?.display_name || '', gender: session.user.user_metadata?.gender || null };
  unsub?.(); unsub = subscribe(() => render());
  try { await enter(); } catch (e) { errorScreen(e); }
}
// Em vez de tela preta, mostra o que aconteceu e como sair dela
function errorScreen(e) {
  console.error(e);
  showApp(false);
  const msg = String(e?.message || e || '');
  const perm = /permission denied|42501/i.test(msg + (e?.code || ''));
  view.innerHTML = `<div class="welcome"><div class="setup-warning">
    <h2>${perm ? 'O banco ainda está trancado' : 'Não consegui abrir o Tutscine'}</h2>
    <p class="muted">${perm ? 'Sua conta foi criada, mas o banco ainda não liberou as tabelas para quem está logado. Falta rodar o comando de permissões no Supabase (arquivo grants.sql). Depois é só tocar em Tentar de novo.' : 'Pode ser a internet. Se continuar, mande um print desta tela.'}</p>
    <p class="small" style="font-family:ui-monospace,monospace;overflow-wrap:anywhere;opacity:.7">${esc((e?.code ? e.code + ': ' : '') + msg)}</p>
    <div class="btns"><button class="btn" id="err-retry">Tentar de novo</button><button class="btn ghost" id="err-out">Sair da conta</button></div>
  </div></div>`;
  $('#err-retry').onclick = () => location.reload();
  $('#err-out').onclick = () => auth.signOut().then(() => location.reload());
}

async function boot() {
  try {
    if (!configured && !demo) return setupWarning();
    if (demo) {
      const st = demoCtl.stage();
      if (st === 'done') await start(await auth.session()); else welcome('up');
      return;
    }
    const s = await auth.session();
    if (s) await start(s); else welcome();
    if (!demo) auth.onChange((s2, ev) => { if (ev === 'PASSWORD_RECOVERY') newPasswordScreen(); else if (!s2) welcome(); });
  } catch (e) { fail(e); welcome(); }
  finally { $('#splash').classList.add('out'); }
}
boot();

// Funciona offline e pode ser instalado na tela inicial
if ('serviceWorker' in navigator && location.protocol === 'https:') {
  navigator.serviceWorker.register('sw.js').catch(() => {});
}
