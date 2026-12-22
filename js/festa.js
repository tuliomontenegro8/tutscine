// Enfeites leves por data comemorativa (Natal, Ano Novo, Carnaval, Páscoa, São João).
// Nada atrapalha o toque: a camada é "pointer-events: none" (menos os ovinhos da Páscoa).
// Respeita o Modo foco e quem pede menos movimento no celular.

// Domingo de Páscoa (algoritmo de Meeus/Jones/Butcher)
function easter(y) {
  const a = y % 19, b = Math.floor(y / 100), c = y % 100, d = Math.floor(b / 4), e = b % 4, f = Math.floor((b + 8) / 25), g = Math.floor((b - f + 1) / 3);
  const h = (19 * a + b - d - g + 15) % 30, i = Math.floor(c / 4), k = c % 4, l = (32 + 2 * e + 2 * i - h - k) % 7, m = Math.floor((a + 11 * h + 22 * l) / 451);
  const month = Math.floor((h + l - 7 * m + 114) / 31), day = ((h + l - 7 * m + 114) % 31) + 1;
  return new Date(y, month - 1, day);
}
const DAY = 864e5;
const at = (y, m, d) => new Date(y, m - 1, d);

export function festaHoje(now = new Date()) {
  try { const t = new URLSearchParams(location.search).get('festa') || localStorage.getItem('tutscine-festa-teste'); if (t) return t; } catch { }
  const y = now.getFullYear(), m = now.getMonth() + 1, d = now.getDate();
  const today = at(y, m, d);
  if ((m === 12 && d >= 27) || (m === 1 && d <= 2)) return 'anonovo';
  if (m === 12) return 'natal';
  if (m === 6) return 'saojoao';
  const pascoa = easter(y);
  if (today >= new Date(pascoa - 6 * DAY) && today <= new Date(+pascoa + DAY)) return 'pascoa';
  const carnaval = new Date(pascoa - 47 * DAY); // terça de Carnaval
  if (today >= new Date(carnaval - 3 * DAY) && today <= carnaval) return 'carnaval';
  return null;
}

export const FESTAS = {
  natal: { nome: 'Natal', msg: '🎄 Feliz Natal! Que tal um filme de Natal no sofá hoje?' },
  anonovo: { nome: 'Ano Novo', msg: '🥂 Feliz Ano Novo! Já viu a sua retrospectiva do ano?' },
  carnaval: { nome: 'Carnaval', msg: '🎉 É Carnaval! Pra quem prefere bloquinho de sofá.' },
  pascoa: { nome: 'Páscoa', msg: '🐣 Feliz Páscoa! Tem 3 ovinhos escondidos pelo app. Ache todos!' },
  saojoao: { nome: 'São João', msg: '🔥 Arraiá do Tutscine! Pipoca, quentão e um filme bom.' },
};

const rnd = (a, b) => a + Math.random() * (b - a);
const pick = xs => xs[Math.floor(Math.random() * xs.length)];
const calm = () => document.documentElement.classList.contains('foco') || matchMedia('(prefers-reduced-motion: reduce)').matches;

const SNOW = '<svg viewBox="0 0 24 24"><g stroke="currentColor" stroke-width="2" stroke-linecap="round"><path d="M12 2v20M3.3 7l17.4 10M3.3 17L20.7 7"/><path d="M9.5 4.5L12 7l2.5-2.5M9.5 19.5L12 17l2.5 2.5"/></g></svg>';
const EGG = c => `<svg viewBox="0 0 40 50"><ellipse cx="20" cy="28" rx="16" ry="20" fill="${c[0]}"/><path d="M5 26c5-4 10 4 15 0s10 4 15 0" fill="none" stroke="${c[1]}" stroke-width="4"/><path d="M6 36c5-3 9 3 14 0s9 3 14 0" fill="none" stroke="${c[2]}" stroke-width="3"/><circle cx="14" cy="16" r="2.4" fill="${c[1]}"/><circle cx="25" cy="13" r="2" fill="${c[2]}"/></svg>`;
const HAT = '<svg class="festa-hat" viewBox="0 0 40 34" aria-hidden="true"><path d="M4 26C8 12 18 2 30 4c4 1 6 5 5 9-6-4-12-2-15 4" fill="#d6283a"/><rect x="2" y="24" width="30" height="8" rx="4" fill="#fff"/><circle cx="35" cy="14" r="4.5" fill="#fff"/></svg>';
const FIRE = '<svg class="festa-fire" viewBox="0 0 40 44" aria-hidden="true"><path d="M8 40l24-8M8 32l24 8" stroke="#6b4430" stroke-width="4" stroke-linecap="round"/><path class="fl" d="M20 4c4 8 12 12 10 22-1 6-6 9-10 9s-9-3-10-9c-1-6 3-9 5-13 1 4 3 5 5 5-2-6-2-10 0-14z" fill="#ff8a1f"/><path class="fl" d="M20 16c2 5 6 7 5 12-.5 3-3 5-5 5s-4.5-2-5-5c-.5-3 2-5 3-7 .5 2 1.5 2.5 2 2.5-1-3-1-5 0-7.5z" fill="#ffd34d"/></svg>';

let layer = null;
export function startFesta(kind, { onEgg } = {}) {
  stopFesta();
  if (!kind || !FESTAS[kind]) return;
  document.documentElement.dataset.festa = kind;
  layer = document.createElement('div');
  layer.className = 'festa festa-' + kind; layer.setAttribute('aria-hidden', 'true');
  const still = calm();
  let html = '';
  if (kind === 'natal' && !still) html = Array.from({ length: 16 }, () => `<i class="flake" style="left:${rnd(0, 100)}%;width:${rnd(8, 16)}px;animation-duration:${rnd(9, 18)}s;animation-delay:-${rnd(0, 18)}s;opacity:${rnd(.4, .8)}">${SNOW}</i>`).join('');
  if (kind === 'carnaval' && !still) html = Array.from({ length: 22 }, () => `<i class="confete" style="left:${rnd(0, 100)}%;background:${pick(['#ff4d8d', '#ffd23f', '#3ec1d3', '#8c52ff', '#2ecc71'])};animation-duration:${rnd(7, 14)}s;animation-delay:-${rnd(0, 14)}s"></i>`).join('');
  if (kind === 'anonovo' && !still) html = Array.from({ length: 4 }, (_, n) => `<i class="burst" style="left:${rnd(8, 92)}%;top:${rnd(12, 45)}%;--c:${pick(['#ffd36b', '#fff1c1', '#0abab5', '#ff9bb3'])};animation-delay:${n * 1.7}s"></i>`).join('');
  if (kind === 'saojoao') html = `<div class="bandeirinhas">${Array.from({ length: 28 }, (_, n) => `<i style="--c:${['#e63946', '#f4a261', '#2a9d8f', '#e9c46a', '#8338ec', '#3a86ff'][n % 6]}"></i>`).join('')}</div>`;
  layer.innerHTML = html;
  document.body.append(layer);
  // Enfeite no logo do topo
  const logo = document.querySelector('.logo-img');
  if (logo && (kind === 'natal' || kind === 'saojoao')) logo.insertAdjacentHTML('afterend', kind === 'natal' ? HAT : FIRE);
  // Páscoa: 3 ovinhos escondidos em lugares diferentes; tocar coleta
  if (kind === 'pascoa') {
    const key = 'tutscine-ovos-' + new Date().getFullYear();
    let got = []; try { got = JSON.parse(localStorage.getItem(key)) || []; } catch { }
    const spots = [['8%', '72%'], ['84%', '38%'], ['12%', '30%'], ['80%', '64%'], ['46%', '86%']];
    const cores = [['#ffb3c7', '#fff', '#ff6f91'], ['#b8f0e6', '#0abab5', '#fff'], ['#ffe08a', '#e0913f', '#fff']];
    [0, 1, 2].filter(n => !got.includes(n)).forEach(n => {
      const [x, y] = spots[(n + new Date().getDate()) % spots.length];
      const b = document.createElement('button');
      b.className = 'egg'; b.style.left = x; b.style.top = y; b.innerHTML = EGG(cores[n]); b.setAttribute('aria-label', 'Ovinho de Páscoa');
      b.onclick = () => { got.push(n); try { localStorage.setItem(key, JSON.stringify(got)); } catch { } b.classList.add('found'); setTimeout(() => b.remove(), 500); onEgg?.(got.length); };
      layer.append(b);
    });
  }
}
export function stopFesta() {
  layer?.remove(); layer = null;
  document.querySelectorAll('.festa-hat, .festa-fire').forEach(x => x.remove());
  delete document.documentElement.dataset.festa;
}
