import { stickerInner } from './stickers.js';
// Artes da aba do casal (desenhos originais do Tutscine)
let n = 0;
export const ARTS = [
  { id: 'rolos', label: 'Rolos de filme' },
  { id: 'calangos', label: 'Calanguinhos apaixonados' },
  { id: 'coracoes', label: 'Corações juntos' },
  { id: 'aliancas', label: 'Alianças' },
  { id: 'pinschers', label: 'As duas pinschers' },
  { id: 'orquideas', label: 'Orquídeas' },
];
const reels = () => `<svg viewBox="0 0 220 140" aria-hidden="true"><g transform="translate(70 4) scale(.66)" fill="none" stroke="currentColor" stroke-width="8"><circle cx="60" cy="52" r="44"/><circle cx="60" cy="148" r="44"/></g><g transform="translate(70 4) scale(.66)" fill="currentColor"><circle cx="60" cy="52" r="8"/><circle cx="60" cy="24" r="9"/><circle cx="60" cy="80" r="9"/><circle cx="32" cy="52" r="9"/><circle cx="88" cy="52" r="9"/><circle cx="60" cy="148" r="8"/><circle cx="60" cy="120" r="9"/><circle cx="60" cy="176" r="9"/><circle cx="32" cy="148" r="9"/><circle cx="88" cy="148" r="9"/></g></svg>`;
export function coupleArt(kind) {
  if (kind === 'pinschers') return `<svg viewBox="0 0 220 140" aria-hidden="true"><ellipse cx="110" cy="130" rx="90" ry="7" fill="rgba(0,0,0,.14)"/>
    <g transform="translate(20 30) scale(1.55)">${stickerInner('pinscher-dourada')}</g><g transform="translate(101 30) scale(1.55)">${stickerInner('pinscher-pretinho')}</g>
    <path d="M110 22c-3-5-10-2-7 3l7 7 7-7c3-5-4-8-7-3z" fill="#ff6f8e"/></svg>`;
  if (kind === 'orquideas') return `<svg viewBox="0 0 220 140" aria-hidden="true"><g transform="translate(42 22) scale(1.6) rotate(-8 32 32)">${stickerInner('orquidea')}</g><g transform="translate(76 8) scale(1.85)">${stickerInner('orquidea')}</g><g transform="translate(120 26) scale(1.5) rotate(10 32 32)">${stickerInner('orquidea')}</g></svg>`;
  const id = 'cal' + (++n);
  if (kind === 'calangos') return `<svg viewBox="0 0 220 140" aria-hidden="true">
    <ellipse cx="110" cy="128" rx="92" ry="7" fill="rgba(0,0,0,.14)"/>
    <g id="${id}" transform="translate(-9 0)">
      <path d="M44 104c-12 4-26 0-30-10-3-8 3-15 10-13 6 2 6 9 1 10" fill="none" stroke="#3f9b5a" stroke-width="6" stroke-linecap="round"/>
      <path d="M40 100c6-16 24-24 44-22 10 1 16 6 16 14 0 12-14 18-32 18-14 0-28-2-28-10z" fill="#57b86a"/>
      <path d="M50 104c12 4 30 4 42-2" fill="none" stroke="#9fe08a" stroke-width="4" stroke-linecap="round"/>
      <circle cx="58" cy="88" r="2.6" fill="#3f9b5a"/><circle cx="70" cy="84" r="2.6" fill="#3f9b5a"/><circle cx="82" cy="88" r="2.6" fill="#3f9b5a"/>
      <path d="M52 108l-8 12M70 110l-2 12M90 104l6 12" stroke="#3f9b5a" stroke-width="5" stroke-linecap="round"/>
      <path d="M86 84c2-14 12-22 22-20 8 1 12 8 10 14-2 8-12 12-22 12-6 0-10-2-10-6z" fill="#57b86a"/>
      <circle cx="104" cy="72" r="6.5" fill="#fff"/><circle cx="106" cy="72" r="3.8" fill="#1d120c"/><circle cx="107.4" cy="70.6" r="1.3" fill="#fff"/>
      <ellipse cx="100" cy="82" rx="4.5" ry="2.6" fill="#ff8fa3" opacity=".85"/>
      <path d="M110 84c2 1.5 5 1 6-1" fill="none" stroke="#1d120c" stroke-width="2" stroke-linecap="round"/>
    </g>
    <use href="#${id}" transform="translate(220 0) scale(-1 1)"/>
    <g transform="translate(110 44)"><path d="M0 14C-14 4-16-6-9-10c4-2 8 0 9 4 1-4 5-6 9-4 7 4 5 14-9 24z" fill="#e0465e"/></g>
    <g transform="translate(88 18) scale(.5)"><path d="M0 14C-14 4-16-6-9-10c4-2 8 0 9 4 1-4 5-6 9-4 7 4 5 14-9 24z" fill="#ff8fa3"/></g>
    <g transform="translate(134 14) scale(.4)"><path d="M0 14C-14 4-16-6-9-10c4-2 8 0 9 4 1-4 5-6 9-4 7 4 5 14-9 24z" fill="#ff8fa3"/></g>
  </svg>`;
  if (kind === 'coracoes') return `<svg viewBox="0 0 220 140" aria-hidden="true">
    <path d="M86 122C40 92 30 64 44 44c12-16 34-14 42 4 8-18 30-20 42-4 14 20 4 48-42 78z" fill="none" stroke="#fff" stroke-width="10" stroke-linejoin="round"/>
    <path d="M134 122C88 92 78 64 92 44c12-16 34-14 42 4 8-18 30-20 42-4 14 20 4 48-42 78z" fill="none" stroke="#e0465e" stroke-width="10" stroke-linejoin="round"/>
  </svg>`;
  if (kind === 'aliancas') return `<svg viewBox="0 0 220 140" aria-hidden="true">
    <ellipse cx="88" cy="80" rx="42" ry="42" fill="none" stroke="#f2c14e" stroke-width="12"/>
    <ellipse cx="88" cy="80" rx="42" ry="42" fill="none" stroke="#fff3c4" stroke-width="3" stroke-dasharray="30 240" stroke-dashoffset="-20"/>
    <ellipse cx="136" cy="80" rx="42" ry="42" fill="none" stroke="#e8e8ee" stroke-width="12"/>
    <path d="M100 42a42 42 0 0 1 0 76" fill="none" stroke="#f2c14e" stroke-width="12"/>
    <path d="M128 22l8-12 8 12-8 10z" fill="#bff3f1" stroke="#fff" stroke-width="2"/>
  </svg>`;
  return reels();
}
