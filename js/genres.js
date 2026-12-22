// Gêneros do Tutscine, um por um (suspense ≠ terror, aventura ≠ ação).
// Cada um aponta para os gêneros do TMDB de filme e de série (séries não têm todos).
export const GENRES = [
  { id: 'acao', label: 'Ação', emoji: '💥', movie: [28], tv: [10759] },
  { id: 'aventura', label: 'Aventura', emoji: '🗺️', movie: [12], tv: [10759] },
  { id: 'comedia', label: 'Comédia', emoji: '😂', movie: [35], tv: [35] },
  { id: 'romance', label: 'Romance', emoji: '💘', movie: [10749], tv: [] },
  { id: 'drama', label: 'Drama', emoji: '🎭', movie: [18], tv: [18] },
  { id: 'suspense', label: 'Suspense', emoji: '😰', movie: [53], tv: [9648] },
  { id: 'terror', label: 'Terror', emoji: '👻', movie: [27], tv: [] },
  { id: 'misterio', label: 'Mistério', emoji: '🕵️', movie: [9648], tv: [9648] },
  { id: 'crime', label: 'Crime', emoji: '🚔', movie: [80], tv: [80] },
  { id: 'ficcao', label: 'Ficção científica', emoji: '🚀', movie: [878], tv: [10765] },
  { id: 'fantasia', label: 'Fantasia', emoji: '🧙', movie: [14], tv: [10765] },
  { id: 'animacao', label: 'Animação', emoji: '🎨', movie: [16], tv: [16] },
  { id: 'familia', label: 'Família', emoji: '🏡', movie: [10751], tv: [10751] },
  { id: 'documentario', label: 'Documentário', emoji: '🎥', movie: [99], tv: [99] },
  { id: 'historia', label: 'História e biografia', emoji: '📜', movie: [36], tv: [10768] },
  { id: 'guerra', label: 'Guerra', emoji: '⚔️', movie: [10752], tv: [10768] },
  { id: 'musical', label: 'Música e musical', emoji: '🎵', movie: [10402], tv: [] },
  { id: 'faroeste', label: 'Faroeste', emoji: '🤠', movie: [37], tv: [37] },
  { id: 'reality', label: 'Reality show', emoji: '📺', movie: [], tv: [10764] },
];
export const genre = id => GENRES.find(g => g.id === id);
export const genresOf = (ids, type) => [...new Set((ids || []).flatMap(id => genre(id)?.[type] || []))];
// Nome do gênero a partir do id do TMDB (para explicar o motivo de cada sugestão)
export const labelOf = (tmdbId, type) => GENRES.find(g => (g[type] || []).includes(tmdbId))?.label;

// Quem salvou o gosto na versão antiga (por "vibes") não perde nada: convertemos para gêneros
const OLD = {
  pipoca: ['acao', 'aventura'], cafe: ['comedia'], coroa: ['romance', 'fantasia'], boina: ['crime'],
  balanca: ['drama', 'historia', 'documentario'], 'pinscher-dourada': ['suspense', 'terror'],
  'pinscher-pretinho': ['animacao', 'familia'], orquidea: ['misterio', 'ficcao'], bola: [],
};
export function migrateTaste(t) {
  if (!t) return t;
  const conv = xs => [...new Set((xs || []).flatMap(x => genre(x) ? [x] : OLD[x] || []))];
  return { ...t, vibes: conv(t.vibes), nope: conv(t.nope) };
}
