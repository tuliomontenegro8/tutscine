// Figurinhas do Tutscine: desenhos originais para avatar, artes e enfeites.
// Inspiradas em coisas do Túlio e da Isadora, sem marcas nem logos de ninguém.
let n = 0;
const uid = p => p + (++n);

export const STICKERS = [
  { id: 'letra', label: 'Minha inicial' },
  { id: 'claquete', label: 'Claquete' },
  { id: 'cafe', label: 'Cafezinho' },
  { id: 'pinscher-dourada', label: 'Pinscher patricinha' },
  { id: 'pinscher-pretinho', label: 'Pinscher dengoso' },
  { id: 'orquidea', label: 'Orquídea' },
  { id: 'coroa', label: 'Coroa de princesa' },
  { id: 'notebook', label: 'Notebook rosé' },
  { id: 'picole', label: 'Picolé de camadas' },
  { id: 'bola', label: 'Bola de futebol' },
  { id: 'charuto', label: 'Charuto' },
  { id: 'boina', label: 'Boina anos 20' },
  { id: 'garrafa', label: 'Garrafa quebrada' },
  { id: 'balanca', label: 'Balança da justiça' },
  { id: 'pipoca', label: 'Pipoca' },
];

function dog(gold) {
  const fur = gold ? '#d8964a' : '#2b2220';
  const ear = gold ? '#f4c48c' : '#5a3a2c';
  const tan = gold ? '#f1c582' : '#c98447';
  const eyes = gold
    ? `<path d="M22.5 30.5l6 2.4M41.5 30.5l-6 2.4" stroke="#2a1a12" stroke-width="2.2" stroke-linecap="round"/>
       <circle cx="26.5" cy="36" r="2.6" fill="#2a1a12"/><circle cx="37.5" cy="36" r="2.6" fill="#2a1a12"/>
       <circle cx="27.4" cy="35.1" r=".9" fill="#fff"/><circle cx="38.4" cy="35.1" r=".9" fill="#fff"/>
       <path d="M23.6 34.4l-1.8-1.2M40.4 34.4l1.8-1.2" stroke="#2a1a12" stroke-width="1.2" stroke-linecap="round"/>
       <path d="M29 50.5q3-1.6 6 0" fill="none" stroke="#2a1a12" stroke-width="1.6" stroke-linecap="round"/>
       <path d="M32 21l-7.5-4.4v8.8zM32 21l7.5-4.4v8.8z" fill="#ff5c9a"/><circle cx="32" cy="21" r="2.3" fill="#ff8fbb"/>`
    : `<ellipse cx="26" cy="30.6" rx="2.2" ry="1.4" fill="${tan}"/><ellipse cx="38" cy="30.6" rx="2.2" ry="1.4" fill="${tan}"/>
       <circle cx="26.5" cy="36" r="3.4" fill="#120c0a"/><circle cx="37.5" cy="36" r="3.4" fill="#120c0a"/>
       <circle cx="27.6" cy="34.7" r="1.3" fill="#fff"/><circle cx="38.6" cy="34.7" r="1.3" fill="#fff"/><circle cx="25.6" cy="37.2" r=".6" fill="#fff"/><circle cx="36.6" cy="37.2" r=".6" fill="#fff"/>
       <ellipse cx="21.5" cy="42" rx="3" ry="1.8" fill="#ff8fa3" opacity=".75"/><ellipse cx="42.5" cy="42" rx="3" ry="1.8" fill="#ff8fa3" opacity=".75"/>
       <path d="M29.4 49.4q2.6 2.2 5.2 0" fill="none" stroke="#120c0a" stroke-width="1.5" stroke-linecap="round"/>
       <path d="M32 50.2c-1.4 0-1.6 2.6 0 2.6s1.4-2.6 0-2.6z" fill="#ff7b93"/>
       <path d="M49 13c-1.6-2.6-5.4-1-4 1.8l4 4 4-4c1.4-2.8-2.4-4.4-4-1.8z" fill="#ff6f8e"/>`;
  return `<path d="M13 5l16 20-9 7z" fill="${fur}"/><path d="M51 5L35 25l9 7z" fill="${fur}"/>
    <path d="M16.5 10.5l9.5 13-4.4 3.4z" fill="${ear}"/><path d="M47.5 10.5L38 23.5l4.4 3.4z" fill="${ear}"/>
    <ellipse cx="32" cy="37" rx="15" ry="14" fill="${fur}"/>
    <ellipse cx="32" cy="46" rx="8.5" ry="6.6" fill="${tan}"/>
    <ellipse cx="32" cy="42.6" rx="3.2" ry="2.3" fill="#120c0a"/>${eyes}`;
}

const DRAW = {
  claquete: () => `<g transform="rotate(-12 18 24)"><rect x="12" y="17" width="42" height="8" rx="2" fill="#2a1a12"/><path d="M19 17l-4 8M28 17l-4 8M37 17l-4 8M46 17l-4 8" stroke="#fff" stroke-width="3.2"/></g>
    <rect x="12" y="27" width="42" height="26" rx="4" fill="#2a1a12"/><path d="M12 27h42v6H12z" fill="#fff"/><path d="M19 27l-3 6M29 27l-3 6M39 27l-3 6M49 27l-3 6" stroke="#2a1a12" stroke-width="3"/>
    <circle cx="13.5" cy="25" r="2.6" fill="#e0913f"/><path d="M26 39h14M33 39v10" stroke="#0abab5" stroke-width="4" stroke-linecap="round"/>`,
  cafe: () => `<path d="M16 26h28v10c0 8-6 14-14 14s-14-6-14-14z" fill="#fff"/><path d="M44 29h3a5.5 5.5 0 0 1 0 11h-4" fill="none" stroke="#fff" stroke-width="3.6"/>
    <path d="M18.5 29h23" stroke="#6b4430" stroke-width="3" stroke-linecap="round"/><rect x="12" y="51" width="36" height="4" rx="2" fill="#2a1a12"/>
    <path d="M24 11c-3 4 3 6 0 10M31 9c-3 4 3 7 0 11M38 11c-3 4 3 6 0 10" fill="none" stroke="#2a1a12" stroke-width="2.4" stroke-linecap="round" opacity=".7"/>`,
  'pinscher-dourada': () => dog(true),
  'pinscher-pretinho': () => dog(false),
  orquidea: () => `<path d="M32 58c0-8 2-14 6-20" fill="none" stroke="#3f9b5a" stroke-width="2.6" stroke-linecap="round"/>
    <g fill="#e6cdf7"><ellipse cx="32" cy="17" rx="6.5" ry="11"/><ellipse cx="32" cy="17" rx="6.5" ry="11" transform="rotate(125 32 30)"/><ellipse cx="32" cy="17" rx="6.5" ry="11" transform="rotate(-125 32 30)"/></g>
    <ellipse cx="20" cy="27" rx="10" ry="8" fill="#c99bec" transform="rotate(-20 20 27)"/><ellipse cx="44" cy="27" rx="10" ry="8" fill="#c99bec" transform="rotate(20 44 27)"/>
    <path d="M25 34c0-4 14-4 14 0 2 6-3 12-7 12s-9-6-7-12z" fill="#9b4fcf"/><path d="M28 37c2 2 6 2 8 0" fill="none" stroke="#f3d6ff" stroke-width="1.4"/>
    <circle cx="32" cy="31" r="3" fill="#ffd76a"/>`,
  coroa: () => `<path d="M11 46l2-24 10 10 9-16 9 16 10-10 2 24z" fill="#f2c14e"/><rect x="10" y="44" width="44" height="9" rx="3" fill="#e0a93a"/>
    <circle cx="13" cy="21" r="3.2" fill="#fff"/><circle cx="32" cy="14.5" r="3.4" fill="#fff"/><circle cx="51" cy="21" r="3.2" fill="#fff"/>
    <path d="M32 31l5 6-5 6-5-6z" fill="#ff5c9a"/><circle cx="20" cy="48.5" r="2" fill="#7cd8f0"/><circle cx="32" cy="48.5" r="2" fill="#ff5c9a"/><circle cx="44" cy="48.5" r="2" fill="#7cd8f0"/>
    <path d="M44 8l1.2 2.8 2.8 1.2-2.8 1.2L44 16l-1.2-2.8L40 12l2.8-1.2z" fill="#fff"/>`,
  notebook: () => `<rect x="13" y="15" width="38" height="26" rx="3.5" fill="#e7b3a4"/><rect x="16" y="18" width="32" height="20" rx="1.5" fill="#2a1a12"/>
    <path d="M29 23.5v9l7.5-4.5z" fill="#ffd2c6"/><path d="M7 43h50l-3.5 6H10.5z" fill="#d79a8a"/><rect x="27" y="43" width="10" height="2" rx="1" fill="#b97a6b"/>
    <path d="M50 8c-1.4-2.3-4.8-.9-3.5 1.6l3.5 3.5 3.5-3.5c1.3-2.5-2.1-3.9-3.5-1.6z" fill="#ff8fa3"/>`,
  picole: () => `<g transform="rotate(14 32 32)"><rect x="29" y="40" width="6" height="18" rx="3" fill="#e8c38a"/>
    <rect x="19" y="8" width="26" height="36" rx="10" fill="#5a3220"/><path d="M19 18h26v5H19zM19 28h26v5H19zM19 38h26v1c0 1-1 2-2 3H21c-1-1-2-2-2-3z" fill="#f6e7c8"/>
    <path d="M24 12c3-2 10-2 14 0" stroke="#7a4a30" stroke-width="2" fill="none" stroke-linecap="round"/></g>`,
  bola: () => { const c = uid('bc'); return `<defs><clipPath id="${c}"><circle cx="32" cy="32" r="21"/></clipPath></defs><circle cx="32" cy="32" r="21" fill="#fff"/>
    <g clip-path="url(#${c})" fill="#2a1a12"><path d="M32 24l7.6 5.5-2.9 9h-9.4l-2.9-9z"/><path d="M32 4l6 6-6 6-6-6zM58 24l-2 8-8-1-1-8zM6 24l2 8 8-1 1-8zM46 54l-7-2 2-8 8 1zM18 54l7-2-2-8-8 1z"/></g>
    <g stroke="#2a1a12" stroke-width="1.6"><path d="M32 24v-8M39.6 29.5l8-6.5M36.7 38.5l4.3 6M27.3 38.5l-4.3 6M24.4 29.5l-8-6.5"/></g>
    <circle cx="32" cy="32" r="21" fill="none" stroke="#2a1a12" stroke-width="1.6"/>`; },
  charuto: () => `<path d="M10 22c4-5 0-8 4-12M16 20c3-4 0-6 3-9" fill="none" stroke="#b9b0a8" stroke-width="2.4" stroke-linecap="round"/>
    <g transform="rotate(-24 32 34)"><rect x="9" y="30" width="46" height="10" rx="5" fill="#7a4a2a"/><rect x="9" y="30" width="7" height="10" rx="3" fill="#9a958f"/>
    <rect x="8" y="31" width="3" height="8" rx="1.5" fill="#ff7a3d"/><rect x="38" y="30" width="7" height="10" fill="#c9a227"/><rect x="38" y="33.5" width="7" height="3" fill="#b3261e"/>
    <path d="M20 33h14M22 37h12" stroke="#5c3520" stroke-width="1.2" stroke-linecap="round"/></g>`,
  boina: () => `<path d="M12 38c0-13 12-21 26-20 10 1 16 7 17 15l1 5z" fill="#4b4f55"/><path d="M14 31c10-6 26-8 40-2" stroke="#3a3d42" stroke-width="1.4" fill="none"/>
    <path d="M18 24l3 3M24 21l3 3M30 19l3 3M36 19l3 3M42 20l3 3M48 23l3 3" stroke="#62676e" stroke-width="1.3" stroke-linecap="round"/>
    <path d="M6 40c14 6 36 5 52-2l-1 5c-16 7-36 8-52 2z" fill="#33363b"/><circle cx="33" cy="18.5" r="2.2" fill="#33363b"/>
    <path d="M44 50l10-3 1 2-10 3z" fill="#d8d8d8"/><path d="M42 51.5l3-1" stroke="#7a4a2a" stroke-width="3" stroke-linecap="round"/>`,
  garrafa: () => `<path d="M27 20l1-8 2.4 3 1.6-5 2 5 2-4 1 9z" fill="#3fa451"/>
    <path d="M27 20h10v6c4 2 6 6 6 10v18c0 3-2 5-5 5H26c-3 0-5-2-5-5V36c0-4 2-8 6-10z" fill="#2f8a3c"/>
    <path d="M24 36c1-3 2-5 4-6" stroke="#7fd08b" stroke-width="2" stroke-linecap="round" fill="none"/>
    <rect x="23" y="39" width="18" height="12" rx="3" fill="#f6efe6"/><text x="32" y="48.5" text-anchor="middle" font-size="9" font-weight="800" fill="#2f8a3c" font-family="system-ui">8</text>
    <path d="M47 50l5-2-1 5zM12 52l5 1-3 3zM48 40l3 1-2 2z" fill="#3fa451"/>`,
  balanca: () => `<rect x="30.5" y="12" width="3" height="38" rx="1.5" fill="#c9a46a"/><rect x="20" y="50" width="24" height="5" rx="2.5" fill="#c9a46a"/>
    <path d="M12 18h40" stroke="#c9a46a" stroke-width="3" stroke-linecap="round"/><circle cx="32" cy="12" r="3.4" fill="#e7c98f"/>
    <path d="M14 18l-6 16M14 18l6 16M50 18l-6 16M50 18l6 16" stroke="#8a6a3d" stroke-width="1.2"/>
    <path d="M6 34h16c0 4-4 7-8 7s-8-3-8-7zM42 34h16c0 4-4 7-8 7s-8-3-8-7z" fill="#e7c98f"/>`,
  pipoca: () => `<g fill="#fff8e6"><circle cx="22" cy="22" r="6"/><circle cx="30" cy="16" r="6.5"/><circle cx="38" cy="20" r="6"/><circle cx="44" cy="25" r="5"/><circle cx="26" cy="26" r="5"/><circle cx="35" cy="26" r="5.5"/></g>
    <g fill="#f2c14e" opacity=".8"><circle cx="31" cy="18" r="1.8"/><circle cx="21" cy="23" r="1.5"/><circle cx="42" cy="24" r="1.5"/></g>
    <path d="M16 28h32l-4 28H20z" fill="#fff"/><path d="M22 28l2 28h5l-1-28zM35 28l-1 28h5l2-28z" fill="#e2483a"/>`,
};

// Só o desenho (para usar dentro de outros SVGs)
export const stickerInner = id => DRAW[id]?.() || '';
export const sticker = (id, cls = '') => DRAW[id] ? `<svg class="stk ${cls}" viewBox="0 0 64 64" aria-hidden="true">${DRAW[id]()}</svg>` : '';
export const hasSticker = id => !!DRAW[id];
