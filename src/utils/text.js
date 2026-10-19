// Reduz o tamanho da fonte de títulos conforme o texto cresce, para que um nome de evento
// ou post longo não estoure o card fixo de 1080x1080 (em vez de simplesmente vazar por cima
// do logo ou por baixo do rodapé). Os limiares foram calibrados visualmente para os títulos
// grandes do canvas (60-80px de base).
const TITLE_TIERS = [
  { max: 28, factor: 1 },
  { max: 45, factor: 0.82 },
  { max: 65, factor: 0.68 },
  { max: 90, factor: 0.56 },
  { max: Infinity, factor: 0.46 },
];

export function autoTitleSize(text, basePx) {
  const len = (text || '').trim().length;
  const tier = TITLE_TIERS.find((t) => len <= t.max);
  return Math.round(basePx * tier.factor);
}
