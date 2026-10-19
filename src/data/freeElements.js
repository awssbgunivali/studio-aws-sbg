import { generateId } from '../utils/id';
import { ICON_COLORS } from './brand';
import { groupBrand as gb } from '../lib/groupBrand';

// Ícones e imagens livres no slide, posicionados em qualquer lugar da grade (como no Canva). Posição e
// tamanho ficam em CÉLULAS, em passos de meia célula (o quadradinho da grade menor): x = 0 é a
// primeira coluna, y = 0 a primeira linha. A ordem do array é a ordem das camadas (o último fica por cima).

export const STEP = 0.5;
export const MIN_SIZE = 0.5;
export const MAX_ELEMENTS = 24;

/**
 * Componentes do card que também são elementos livres (antes ficavam nos cantos, fixos): o conteúdo vem do
 * slide (número, hashtags, "Deslize"), a pessoa só escolhe onde ficam. `fixedW`: largura travada.
 * A altura é sempre 1 célula.
 */
export const COMPONENTS = {
  counter: { label: 'Contador', w: 2, h: 1, fixedW: true },
  tags: { label: 'Hashtags', w: 6, h: 1 },
  swipe: { label: 'Deslize / Salvar', w: 3, h: 1 },
};
export const isComponent = (el) => Boolean(el) && el.kind in COMPONENTS;

/** Outros tipos livres: texto, bloco colorido e QR Code (o conteúdo é do próprio elemento) */
export const FREE_KINDS = { icon: 'Ícone', image: 'Imagem', text: 'Texto', shape: 'Bloco', qr: 'QR Code', chip: 'Data / local', badge: 'Selo', arrow: 'Seta', line: 'Linha' };
/** Sempre de 1 célula de altura (como as hashtags): só dá para esticar pelos lados */
export const ONE_ROW = new Set(['chip', 'badge']);
export const hasFixedHeight = (el) => Boolean(el) && (el.kind in COMPONENTS || ONE_ROW.has(el.kind));
/** Ícones do chip de data/local */
export const CHIP_ICONS = { calendar: 'Data', pin: 'Local', clock: 'Hora', people: 'Pessoas', none: 'Sem ícone' };
export const ARROW_DIRS = { right: 'Direita', left: 'Esquerda', up: 'Cima', down: 'Baixo', 'up-right': 'Cima-direita', 'down-right': 'Baixo-direita', 'up-left': 'Cima-esquerda', 'down-left': 'Baixo-esquerda' };
export const isFreeKind = (kind) => kind in FREE_KINDS || kind in COMPONENTS;
/** Nome do elemento para listas e leitores de tela */
export const kindLabel = (el) => (el.kind === 'text' || el.kind === 'badge' || el.kind === 'chip' ? `${FREE_KINDS[el.kind]}: ${String(el.text || '').replace(/\s+/g, ' ').trim().slice(0, 22) || 'vazio'}` : COMPONENTS[el.kind]?.label ?? FREE_KINDS[el.kind] ?? 'Elemento');

/** Tamanhos do texto, em fração da célula (o texto acompanha a grade) */
export const TEXT_SIZES = { p: { label: 'P', size: 0.26 }, m: { label: 'M', size: 0.36 }, g: { label: 'G', size: 0.52 }, gg: { label: 'GG', size: 0.78 } };

const snap = (v) => Math.round(v / STEP) * STEP;
const num = (v, fallback) => (Number.isFinite(Number(v)) ? Number(v) : fallback);

// Tamanho quebrado (0,5; 1,5; 3,5...): o elemento fica preso às células inteiras que cobre e centralizado
// nelas (no meio dos quadradinhos); por isso a posição dele é sempre uma célula inteira.
const subCell = (size) => size % 1 !== 0;

/** Retângulo de fato desenhado (em células): igual ao do elemento, menos nos de tamanho quebrado, que ficam no centro das células que cobrem */
export function drawnRect(el) {
  const center = (pos, size) => (subCell(size) ? Math.floor(pos) + (Math.ceil(size) - size) / 2 : pos);
  return { x: center(el.x, el.w), y: center(el.y, el.h), w: el.w, h: el.h };
}

/** O contrário: de um retângulo desenhado para a posição do elemento (a primeira célula que ele cobre) */
const fromDrawn = (r) => ({
  x: subCell(r.w) ? Math.round(r.x + r.w / 2 - Math.ceil(r.w) / 2) : r.x,
  y: subCell(r.h) ? Math.round(r.y + r.h / 2 - Math.ceil(r.h) / 2) : r.y,
  w: r.w,
  h: r.h,
});

/** Mantém o elemento dentro do card, com tamanho mínimo, tudo em múltiplos de meia célula */
export function clampElement(el, { cols, R }) {
  const comp = COMPONENTS[el.kind];
  const oneRow = ONE_ROW.has(el.kind);
  const w = comp?.fixedW ? comp.w : Math.min(Math.max(snap(num(el.w, comp?.w ?? 2)), comp || oneRow ? 2 : MIN_SIZE), cols);
  const h = comp ? comp.h : oneRow ? 1 : Math.min(Math.max(snap(num(el.h, 2)), MIN_SIZE), R);
  const place = (pos, size, max) => (subCell(size) ? Math.min(Math.max(Math.round(num(pos, 0)), 0), max - Math.ceil(size)) : Math.min(Math.max(snap(num(pos, 0)), 0), max - size));
  return { ...el, x: place(el.x, w, cols), y: place(el.y, h, R), w, h };
}

/** Elemento novo, no meio do card (ou onde o `at` mandar) */
export function createElement(kind, metrics, { at, ...overrides } = {}) {
  const base = kind in COMPONENTS
    ? { kind, w: COMPONENTS[kind].w, h: COMPONENTS[kind].h }
    : kind === 'icon'
      ? { kind: 'icon', icon: 'bolt', color: '', w: 2, h: 2 }
      : kind === 'text'
        ? { kind: 'text', text: 'Seu texto aqui', size: 'm', weight: 'normal', align: 'left', font: 'mono', color: '', w: 6, h: 1 }
        : kind === 'shape'
          ? { kind: 'shape', color: 'purple', style: 'solid', w: 2, h: 2 }
          : kind === 'qr'
            ? { kind: 'qr', url: `https://${gb().site}`, w: 3, h: 3 }
            : kind === 'chip'
              ? { kind: 'chip', icon: 'calendar', text: '15 OUT · 19h', color: '', w: 5, h: 1 }
              : kind === 'badge'
                ? { kind: 'badge', text: 'NOVO', color: 'magenta', w: 3, h: 1 }
                : kind === 'arrow'
                  ? { kind: 'arrow', dir: 'right', color: '', w: 2, h: 2 }
                  : kind === 'line'
                    ? { kind: 'line', color: '', w: 6, h: 1 }
                    : { kind: 'image', src: '', fit: 'contain', w: 4, h: 4 };
  // O tamanho vem antes da posição: um favorito com outro tamanho também nasce no centro
  const w = Math.min(overrides.w ?? base.w, metrics.cols);
  const h = Math.min(overrides.h ?? base.h, metrics.R);
  const el = { id: generateId(), ...base, ...overrides, w, h, x: at?.x ?? (metrics.cols - w) / 2, y: at?.y ?? (metrics.R - h) / 2 };
  return clampElement(el, metrics);
}

/** Lê os elementos de um slide com segurança (projetos antigos, arquivos importados, dados estranhos) */
export function elementsOf(slide, metrics) {
  const raw = Array.isArray(slide?.elements) ? slide.elements : [];
  return raw
    .filter((e) => e && isFreeKind(e.kind) && typeof e.id === 'string')
    .slice(0, MAX_ELEMENTS)
    .map((e) => (metrics ? clampElement(e, metrics) : e));
}

// Os de meia célula andam de célula em célula (a seta de meio passo vira um passo inteiro)
const stepOf = (size, d) => (subCell(size) && d ? Math.sign(d) : d);
export const moveElementBy = (el, dx, dy, metrics) => clampElement({ ...el, x: el.x + stepOf(el.w, dx), y: el.y + stepOf(el.h, dy) }, metrics);

/** Camadas: dir = 1 sobe (para a frente), -1 desce; 'front' / 'back' vão até o fim */
export function reorder(list, id, dir) {
  const i = list.findIndex((e) => e.id === id);
  if (i < 0) return list;
  const to = dir === 'front' ? list.length - 1 : dir === 'back' ? 0 : Math.min(Math.max(i + dir, 0), list.length - 1);
  if (to === i) return list;
  const next = [...list];
  const [item] = next.splice(i, 1);
  next.splice(to, 0, item);
  return next;
}

/**
 * Novo retângulo ao arrastar uma alça (canto) do elemento por (dx, dy) células. `corner`: 'nw' | 'ne' |
 * 'sw' | 'se'. O canto oposto fica parado; nunca passa do tamanho mínimo nem das bordas do card.
 */
export function resizeFromCorner(el, corner, dx, dy, metrics) {
  // Componentes têm altura fixa (e o contador também a largura): só dá para esticar pelos lados
  const comp = COMPONENTS[el.kind];
  if (comp?.fixedW) return el;
  if (hasFixedHeight(el)) corner = corner.replace(/[ns]/g, '');
  const d = drawnRect(el); // as alças ficam no retângulo desenhado
  const right = d.x + d.w;
  const bottom = d.y + d.h;
  let { x, y, w, h } = d;
  if (corner.includes('e')) w = d.w + dx;
  if (corner.includes('w')) { x = Math.min(snap(d.x + dx), right - MIN_SIZE); w = right - x; }
  if (corner.includes('s')) h = d.h + dy;
  if (corner.includes('n')) { y = Math.min(snap(d.y + dy), bottom - MIN_SIZE); h = bottom - y; }
  const sized = { w: Math.max(snap(w), MIN_SIZE), h: Math.max(snap(h), MIN_SIZE) };
  return clampElement({ ...el, ...fromDrawn({ x, y, ...sized }) }, metrics);
}

/** Cor do ícone: a escolhida, ou (automática) a oficial igual à cor de destaque do slide, ou branco/escuro pelo tema */
export function elementIconColor(color, accent, dark) {
  if (color) return color;
  const hit = ICON_COLORS.find((c) => c.hex.toLowerCase() === String(accent).toLowerCase());
  return hit ? hit.id : dark ? 'white' : 'grey-850';
}

/**
 * Retângulo, em células inteiras, que o elemento ocupa: é nele que a grade some (célula lisa) e de onde
 * os blocos decorativos desviam.
 */
export const cellsCovered = (el) => {
  const d = drawnRect(el);
  const x = Math.floor(d.x);
  const y = Math.floor(d.y);
  return { x, y, w: Math.ceil(d.x + d.w) - x, h: Math.ceil(d.y + d.h) - y };
};

// Igual em tudo (menos o id): comparar o conteúdo todo vale para qualquer tipo de elemento
const sameElement = (a, b) => {
  const flat = ({ id: _id, ...rest }) => JSON.stringify(Object.keys(rest).sort().map((k) => [k, rest[k]]));
  return flat(a) === flat(b);
};

/**
 * Copia um elemento para a lista de outro slide, na mesma posição (em cima das camadas dele). Não repete o
 * que já está igual lá (clicar duas vezes não duplica) e respeita o limite por slide.
 * Devolve a lista nova, ou a mesma quando não houve o que copiar.
 */
export function addCopyTo(list, el, id) {
  if (list.length >= MAX_ELEMENTS || list.some((e) => sameElement(e, el))) return list;
  return [...list, { ...el, id }];
}
