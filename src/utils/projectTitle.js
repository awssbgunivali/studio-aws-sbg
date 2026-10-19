// Nome do projeto: o que a pessoa escreveu (Configurações do projeto → barra de cima) ou, sem isso, o
// primeiro título preenchido dos slides, ou o nome do formato. É o que aparece em "Meus projetos" e na tela inicial.

export const MAX_TITLE = 120;
const tidy = (t) => (t || '').replace(/\s+/g, ' ').trim();

export function projectTitleOf({ slides, globalSettings, modeLabel }) {
  return tidy(globalSettings?.projectTitle).slice(0, MAX_TITLE) || tidy(slides.find((s) => tidy(s.title))?.title) || modeLabel;
}

/** "agora", "há 5 min", "há 3 h", "ontem", "há 4 dias" ou a data, para datas mais antigas */
export function relativeTime(iso, now = Date.now()) {
  const diff = now - new Date(iso).getTime();
  if (!Number.isFinite(diff)) return '';
  const min = Math.floor(diff / 60_000);
  if (min < 1) return 'agora';
  if (min < 60) return `há ${min} min`;
  const h = Math.floor(min / 60);
  if (h < 24) return `há ${h} h`;
  const d = Math.floor(h / 24);
  if (d === 1) return 'ontem';
  if (d < 7) return `há ${d} dias`;
  return new Date(iso).toLocaleDateString('pt-BR', { day: '2-digit', month: 'short', year: d > 300 ? 'numeric' : undefined });
}
