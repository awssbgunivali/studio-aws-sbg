// Perfis para marcar na legenda com @. No Instagram basta escrever @usuario no texto (vira menção sozinho).
// No LinkedIn o texto simples não marca ninguém: a API pede o formato @[Nome](urn:li:organization:ID), com o
// ID numérico da página. Por isso cada perfil guarda o @ do Instagram (é o que aparece na legenda) e, se
// quiser marcar também no LinkedIn, o nome exato e o ID da página; na hora de publicar o Studio troca um pelo outro.
// A lista fica neste navegador, como os favoritos de elementos.

const KEY = 'studio-mentions-v1';
export const MAX_MENTIONS = 60;

/** `@Usuario.` → `usuario` (sem @, minúsculo, sem ponto no fim) */
export const normalizeHandle = (v) => String(v || '').trim().replace(/^@+/, '').replace(/\.+$/, '').toLowerCase();

export const isValidHandle = (h) => /^[a-z0-9_]+(\.[a-z0-9_]+)*$/.test(h) && h.length <= 30;
export const isValidOrgId = (v) => /^\d{3,20}$/.test(String(v || '').trim());

export function loadMentions(storage = globalThis.localStorage) {
  try {
    const list = JSON.parse(storage.getItem(KEY) || '[]');
    return Array.isArray(list) ? list.filter((m) => m && isValidHandle(m.instagram)) : [];
  } catch {
    return [];
  }
}

function save(list, storage) {
  try { storage.setItem(KEY, JSON.stringify(list)); return true; } catch { return false; }
}

/** Resultado: { list, status } com status 'added' | 'updated' | 'invalid-handle' | 'invalid-org' | 'full' | 'error' */
export function saveMention(list, input, id, storage = globalThis.localStorage) {
  const instagram = normalizeHandle(input.instagram);
  if (!isValidHandle(instagram)) return { list, status: 'invalid-handle' };
  const orgId = String(input.linkedinOrgId || '').trim();
  if (orgId && !isValidOrgId(orgId)) return { list, status: 'invalid-org' };
  const name = String(input.name || '').trim().slice(0, 80) || instagram;
  const entry = { id, name, instagram, ...(orgId ? { linkedinOrgId: orgId, linkedinName: String(input.linkedinName || '').trim().slice(0, 100) || name } : {}) };
  const at = list.findIndex((m) => m.instagram === instagram);
  if (at < 0 && list.length >= MAX_MENTIONS) return { list, status: 'full' };
  const next = at < 0 ? [...list, entry] : list.map((m, i) => (i === at ? { ...entry, id: m.id } : m));
  return save(next, storage) ? { list: next, status: at < 0 ? 'added' : 'updated' } : { list, status: 'error' };
}

export function removeMention(list, id, storage = globalThis.localStorage) {
  const next = list.filter((m) => m.id !== id);
  save(next, storage);
  return next;
}

/** Insere `@usuario ` no ponto do cursor (ou no fim), cuidando dos espaços. Devolve { text, caret } */
export function insertMention(text, handle, start = text.length, end = start) {
  const before = text.slice(0, start);
  const after = text.slice(end);
  const lead = before && !/\s$/.test(before) ? ' ' : '';
  const insert = `${lead}@${normalizeHandle(handle)}${/^\s/.test(after) ? '' : ' '}`;
  return { text: before + insert + after, caret: (before + insert).length };
}

export const MENTION_RE = /@[A-Za-z0-9_]+(?:\.[A-Za-z0-9_]+)*/g;

// Caracteres reservados do "little text" do LinkedIn: precisam de barra. O # só fica sem barra quando é hashtag.
const escapeLi = (s) => s.replace(/[\\|{}@[\]()<>*_~]/g, (m) => `\\${m}`).replace(/#(?![\p{L}\p{N}_])/gu, '\\#');

/**
 * Legenda no formato do LinkedIn, com as menções dos perfis que têm ID de página. Devolve null quando nenhuma
 * menção foi convertida (aí o workflow usa a legenda normal, como sempre).
 */
export function toLinkedinText(caption, mentions) {
  const byHandle = new Map((mentions || []).filter((m) => m.linkedinOrgId).map((m) => [m.instagram, m]));
  if (!byHandle.size) return null;
  let converted = 0;
  let out = '';
  let last = 0;
  for (const match of String(caption || '').matchAll(MENTION_RE)) {
    const m = byHandle.get(normalizeHandle(match[0]));
    if (!m) continue;
    out += escapeLi(caption.slice(last, match.index)) + `@[${escapeLi(m.linkedinName || m.name)}](urn:li:organization:${m.linkedinOrgId})`;
    last = match.index + match[0].length;
    converted++;
  }
  return converted ? out + escapeLi(caption.slice(last)) : null;
}
