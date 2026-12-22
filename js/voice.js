// A "voz" do Tutscine: expressões do Túlio que aparecem de vez em quando, variando para não cansar.
const pick = xs => xs[Math.floor(Math.random() * xs.length)];
const fmt = r => String(Math.round(r * 10) / 10).replace('.', ',');

// Chamado de acordo com o gênero informado no cadastro (só a própria pessoa vê esse dado):
// mulher = "jogadora", homem = "jogador", sem resposta ou outra opção = o próprio nome.
let who = { gender: null, name: '' };
export const setWho = (gender, name) => { who = { gender: gender || null, name: name || '' }; };
export const chamado = () => who.gender === 'mulher' ? 'jogadora' : who.gender === 'homem' ? 'jogador' : (who.name || 'jogador');
export const ei = () => `Eiii, ${chamado()}!`;
export const eiJogador = () => pick([ei(), ei(), `${ei()} Bora?`, `${ei()} Pipoca pronta?`]);
export const issoE = name => `Isso é: ${name}!`; // só logo depois de um feito

// "X dias não são X horas"
export function diasNaoSaoHoras(days) {
  if (days == null || days < 30) return null; // só fica engraçado com número grande
  const n = days.toLocaleString('pt-BR');
  return `${n} dias não são ${n} horas.`;
}

// No "juntos desde" vale sempre, com qualquer tempo de namoro
export function diasJuntos(days) {
  if (days == null || days < 0) return null;
  const n = days.toLocaleString('pt-BR');
  return days === 1 ? '1 dia não é 1 hora.' : `${n} dias não são ${n} horas.`;
}

// "Estratégia, do grego estrategi": enquanto o O que ver? monta as opções
export const loadingLine = () => pick([
  'Estratégia… do grego <i>estrategi</i>.',
  'Montando a estratégia. Do grego <i>estrategi</i>.',
  'Calculando a estrategi perfeita pra hoje…',
]);

// "Aí é loucura": nota 10 ou casal que discorda feio
export function afterRating(r, name, count) {
  if (r === 10) return pick(['Aí é loucura! 10 cravado.', 'Nota 10? Aí é loucura!']);
  if (r != null && r <= 2) return pick(['No me gusta. A verdade tem que ser dita.', 'Aí é loucura… nota ' + fmt(r) + '?', 'Eita. Nem a pipoca salvou.']);
  if ([10, 25, 50, 88, 100, 150, 200, 300, 500].includes(count)) return `${count} títulos no seu Cine. ${issoE(name)}`;
  return null;
}
export function revealVerdict(a, b, names) {
  const d = Math.abs((a ?? 0) - (b ?? 0));
  if (a === 10 && b === 10) return 'Dois 10? Aí é loucura! Neurônios compartidos.';
  if (d >= 4) return `Aí é loucura! ${fmt(a)} contra ${fmt(b)}.`;
  if (d <= 1) return 'Neurônios compartidos!';
  if (d <= 2.5) return 'Quase na mesma página.';
  return `Eita, ${names[0]} e ${names[1]} discordaram.`;
}

// "Você me ama?": respostas engraçadas
export const LOVE_ANSWERS = [
  'Amo! Muito!',
  'Mais que pipoca com manteiga',
  'Aí é loucura, claro que sim',
  'Love é tudo 💘',
  'Só se você escolher o filme hoje',
  'Pergunta de novo daqui a 5 minutos',
  'Te amo mais que o Kickinho',
];
export const LOVE_ASK = 'Você me ama?';

// "Vou ali resolver um problema" / "Better call <nome>"
export const pauseLine = () => pick(['Vai lá resolver o "problema". A rodada fica guardada.', 'Problema, né? Sei… A rodada fica aqui te esperando.']);
export const backLine = name => pick([`Better call ${name}! Problema resolvido? A rodada tá aqui.`, `Voltou! Better call ${name}. Era problema mesmo ou foi uma escapadinha?`]);
