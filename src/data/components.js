import { AWS_LOGO_URL, GRID_SIZES, normalizeLogoUrl } from './theme';
import { GRID_COLS } from './gridPatterns';
import { CANVAS_SIZES } from './canvas';
import { COMPONENTS, MAX_ELEMENTS, clampElement } from './freeElements';
import { generateId } from '../utils/id';

// Logo, contador, hashtags e "Deslize": antes eram elementos fixos dos cantos (globalSettings.positions e logoUrl);
// agora são elementos livres do slide, colocados em qualquer lugar da grade. Aqui ficam os padrões de cada tipo
// de slide (onde cada um nasce) e a migração dos projetos antigos, que ainda guardam as posições dos cantos.

const isCoverType = (type) => type === 'cover' || type === 'deck-title';
const isBannerType = (type) => type === 'club' || type === 'waiting' || type === 'certificate' || type === 'meetup';

/**
 * Quais componentes o tipo de slide leva por padrão (mesmas regras de quando eram fixos). O logo da AWS não vem mais
 * por padrão (atrapalhava o layout e às vezes não carregava): quem quiser coloca pelo painel Elementos > Marca, e o
 * certificado tem um lugar próprio para ele (campo Logo).
 */
export function componentsFor(type, mode) {
  const deck = mode === 'presentation';
  const list = [];
  // Sem hashtags: banner do clube (impresso), certificado e banner do Meetup (é a capa do evento no Meetup, e a faixa
  // tirava a linha em que os apoiadores cabiam quando o título tem 2 linhas)
  if (type !== 'club' && type !== 'certificate' && type !== 'meetup') list.push('tags');
  if (!isCoverType(type) && !isBannerType(type)) {
    if (type === 'content' || deck) list.push('counter');
    if (!deck) list.push('swipe');
  }
  return list;
}

/** Grade de um formato com o tamanho padrão (compacta): colunas e linhas inteiras */
function baseGrid(mode, gridSize = 'compact') {
  const { width, height } = CANVAS_SIZES[mode] || CANVAS_SIZES.event;
  const cols = GRID_COLS[mode] ?? GRID_SIZES[gridSize]?.cols ?? 12;
  const cell = width / cols;
  return { cols, cell, rows: Math.floor(height / cell + 0.001), R: Math.ceil(height / cell - 0.001) };
}

const SIZE = { logo: { w: 2, h: 1 }, ...COMPONENTS };

/** Canto -> posição (em células) de um elemento w×h, a 1 célula das bordas, como nos cantos antigos */
function atCorner(corner, w, h, { cols, rows }) {
  const x = corner.endsWith('left') ? 1 : corner.endsWith('right') ? cols - 1 - w : (cols - w) / 2;
  const y = corner.startsWith('top') ? 1 : rows - 1 - h;
  return { x, y };
}

const logoElement = (extra = {}) => ({ id: generateId(), kind: 'image', src: AWS_LOGO_URL, fit: 'contain', invert: true, w: 2, h: 1, x: 1, y: 1, ...extra });

/** Os componentes padrão de um slide novo */
export function defaultComponents(type, mode, gridSize) {
  const grid = baseGrid(mode, gridSize);
  // No banner do clube o painel começa no topo com o nome do grupo à esquerda: a logo vai para a direita
  const spots = { logo: mode === 'club' ? 'top-right' : 'top-left', counter: 'top-right', tags: 'bottom-left', swipe: 'bottom-right' };
  return componentsFor(type, mode).map((key) => {
    const { w, h } = SIZE[key];
    const at = atCorner(spots[key], w, h, grid);
    return key === 'logo' ? logoElement(at) : { id: generateId(), kind: key, w, h, ...at };
  });
}

/** Largura (células) que as hashtags ocupavam: ícone # + texto mono com " · " entre elas */
export function tagsWidth(text, cols) {
  const words = (text || '').replace(/#/g, '').trim().split(/\s+/).filter(Boolean);
  const chars = words.join(' · ').length;
  return Math.min(Math.max(Math.ceil(1 + 0.6 + chars * 0.16), 3), Math.max(3, cols - 2));
}

/**
 * Projeto salvo antes dos componentes livres: cada canto vira elementos, na mesma posição (empilhados quando
 * dividiam o canto). Devolve { slides, globalSettings } sem os campos antigos (logo, logo parceira, posições).
 */
export function upgradeLegacyProject({ mode, slides, globalSettings, gridSize }) {
  const raw = globalSettings || {};
  if (raw.freeComponents === true) return { slides, globalSettings: raw };
  const grid = baseGrid(mode, raw.gridSize || gridSize);
  const pos = { logo: 'top-left', counter: 'top-right', tags: 'bottom-left', swipe: 'bottom-right', partnerLogo: 'top-right', ...(raw.positions || {}) };
  const logoSrc = raw.logoUrl === undefined ? AWS_LOGO_URL : normalizeLogoUrl(raw.logoUrl);
  const numbered = (s) => (mode === 'presentation' ? true : s.type === 'content');

  const upgraded = slides.map((slide) => {
    const items = [];
    const tagsText = slide.type !== 'club' && slide.type !== 'certificate' ? (slide.tags || '') : '';
    if (logoSrc) items.push({ key: 'logo', corner: pos.logo, el: logoElement({ src: logoSrc, invert: Boolean(raw.logoInvert ?? true) }) });
    if (raw.partnerLogoUrl) items.push({ key: 'partnerLogo', corner: pos.partnerLogo, el: logoElement({ src: raw.partnerLogoUrl, invert: Boolean(raw.partnerLogoInvert) }) });
    if (tagsText.trim()) items.push({ key: 'tags', corner: pos.tags, el: { id: generateId(), kind: 'tags', ...SIZE.tags, w: tagsWidth(tagsText, grid.cols) } });
    if (!isCoverType(slide.type) && !isBannerType(slide.type)) {
      if (numbered(slide)) items.push({ key: 'counter', corner: pos.counter, el: { id: generateId(), kind: 'counter', ...SIZE.counter } });
      if (mode !== 'presentation') items.push({ key: 'swipe', corner: pos.swipe, el: { id: generateId(), kind: 'swipe', ...SIZE.swipe } });
    }
    // Empilha quem dividia o mesmo canto (de cima para baixo, na ordem de antes)
    const placed = [];
    ['top-left', 'top-center', 'top-right', 'bottom-left', 'bottom-center', 'bottom-right'].forEach((corner) => {
      const group = items.filter((i) => i.corner === corner);
      const total = group.reduce((sum, i) => sum + i.el.h, 0);
      let y = corner.startsWith('top') ? 1 : grid.rows - 1 - total;
      group.forEach((i) => {
        const x = atCorner(corner, i.el.w, i.el.h, grid).x;
        placed.push(clampElement({ ...i.el, x, y }, grid));
        y += i.el.h;
      });
    });
    const current = Array.isArray(slide.elements) ? slide.elements : [];
    return { ...slide, elements: [...current, ...placed].slice(0, MAX_ELEMENTS) };
  });

  const next = { ...raw, freeComponents: true };
  ['logoUrl', 'logoScale', 'logoInvert', 'partnerLogoUrl', 'partnerLogoScale', 'partnerLogoInvert', 'positions'].forEach((k) => delete next[k]);
  return { slides: upgraded, globalSettings: next };
}
