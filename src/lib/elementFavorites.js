// Favoritos de ícones e imagens livres: ficam neste navegador e valem para qualquer projeto (ex.: a logo de
// um parceiro). Guarda só o que define o elemento (tipo, ícone/cor ou imagem, tamanho), não a posição.

const KEY = 'studio-element-favorites-v1';
export const MAX_FAVORITES = 24;
// Imagem enviada do computador vira texto grande (data:); acima disso o navegador não guardaria tudo
const MAX_DATA_URL = 400_000;

const SHAPE = ['kind', 'icon', 'color', 'src', 'fit', 'frame', 'invert', 'text', 'size', 'weight', 'align', 'font', 'style', 'url', 'w', 'h'];
const pick = (el) => Object.fromEntries(SHAPE.filter((k) => el[k] !== undefined).map((k) => [k, el[k]]));
const sameFavorite = (a, b) => JSON.stringify(pick(a)) === JSON.stringify(pick(b));

export function loadFavorites(storage = globalThis.localStorage) {
  try {
    const list = JSON.parse(storage.getItem(KEY) || '[]');
    return Array.isArray(list) ? list.filter((f) => f && (f.kind === 'icon' || f.kind === 'image')) : [];
  } catch {
    return [];
  }
}

function save(list, storage) {
  try { storage.setItem(KEY, JSON.stringify(list)); return true; } catch { return false; }
}

/** Resultado: { list, status } com status 'added' | 'exists' | 'too-big' | 'full' | 'empty' */
export function addFavorite(list, el, id, storage = globalThis.localStorage) {
  const fav = { id, ...pick(el) };
  if (fav.kind === 'image' && !fav.src) return { list, status: 'empty' };
  if (fav.kind === 'image' && fav.src.startsWith('data:') && fav.src.length > MAX_DATA_URL) return { list, status: 'too-big' };
  if (list.some((f) => sameFavorite(f, fav))) return { list, status: 'exists' };
  if (list.length >= MAX_FAVORITES) return { list, status: 'full' };
  const next = [...list, fav];
  return save(next, storage) ? { list: next, status: 'added' } : { list, status: 'too-big' };
}

export function removeFavorite(list, id, storage = globalThis.localStorage) {
  const next = list.filter((f) => f.id !== id);
  save(next, storage);
  return next;
}
