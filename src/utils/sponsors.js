// Cada apoiador é { url, scale }. Projetos salvos antes do controle de tamanho por logo
// guardavam só a URL como string — normaliza para o formato novo ao ler.
export function normalizeSponsor(entry) {
  if (typeof entry === 'string') return { url: entry, scale: 100 };
  return { url: entry?.url || '', scale: entry?.scale ?? 100, ...(entry?.bg ? { bg: entry.bg } : {}) };
}

export function normalizeSponsors(list) {
  return (list || []).map(normalizeSponsor);
}
