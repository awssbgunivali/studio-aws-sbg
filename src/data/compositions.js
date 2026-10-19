// Composição do card e posição da foto, tudo em células da grade (x, y, largura, altura).
// Funções puras: o GridCard usa para desenhar e os seletores do painel usam para as miniaturas.

// ---------------------------------------------------------------- composições
// Painel mesclado (esconde as linhas da grade) atrás do conteúdo, como nas páginas do kit.
export const COMPOSITIONS = {
  open: { label: 'Grade aberta', hint: 'Só a grade, sem painel' },
  'panel-top': { label: 'Painel em cima', hint: 'Painel do topo até o conteúdo' },
  'panel-bottom': { label: 'Painel embaixo', hint: 'Painel do conteúdo até a base' },
  'panel-left': { label: 'Painel à esquerda', hint: 'Coluna de grade livre à direita' },
  'panel-right': { label: 'Painel à direita', hint: 'Coluna de grade livre à esquerda' },
  band: { label: 'Faixa', hint: 'Faixa de ponta a ponta atrás do texto' },
  card: { label: 'Cartão', hint: 'Painel só em volta do texto' },
  inset: { label: 'Moldura', hint: 'Painel com a grade em volta' },
  solid: { label: 'Liso', hint: 'Card inteiro sem grade' },
};

// ---------------------------------------------------------------- linhas da grade
export const GRID_LINES = {
  lines: { label: 'Linhas' },
  fine: { label: 'Linhas finas' },
  dots: { label: 'Pontos' },
  cross: { label: 'Cruzes' },
  none: { label: 'Sem grade' },
};

// ---------------------------------------------------------------- foto
export const PHOTO_LAYOUTS = {
  full: { label: 'Fundo inteiro' },
  frame: { label: 'Dentro da grade' },
  right: { label: 'À direita' },
  left: { label: 'À esquerda' },
  top: { label: 'Faixa em cima' },
  bottom: { label: 'Faixa embaixo' },
};

export const PHOTO_SIZES = {
  third: { label: '1/3', f: 1 / 3 },
  half: { label: '1/2', f: 1 / 2 },
  'two-thirds': { label: '2/3', f: 2 / 3 },
};

export const PHOTO_FILTERS = {
  none: { label: 'Original' },
  mono: { label: 'P&B' },
  tint: { label: 'Tingida' },
  contrast: { label: 'Vívida' },
  pixel: { label: 'Pixel' },
};

/** Escurecimento padrão ao escolher a posição: texto por cima da foto precisa de contraste */
export const DEFAULT_SHADE = { full: 65, frame: 55, right: 0, left: 0, top: 0, bottom: 0 };

/**
 * Retângulo da foto em células. `R` = linhas até a borda de baixo (inclui a parcial).
 * Nos lados, a foto nunca deixa menos de 4 colunas para o texto.
 */
export function photoRect(layout, size, cols, rows, R = rows) {
  const f = PHOTO_SIZES[size]?.f ?? PHOTO_SIZES.third.f;
  const span = (n) => Math.max(1, Math.min(n - 5, Math.round(n * f)));
  switch (layout) {
    case 'full': return { x: 0, y: 0, w: cols, h: R };
    case 'frame': return { x: 1, y: 1, w: cols - 2, h: R - 2 };
    case 'left': { const w = span(cols); return { x: 0, y: 0, w, h: R }; }
    case 'right': { const w = span(cols); return { x: cols - w, y: 0, w, h: R }; }
    case 'top': { const h = span(rows); return { x: 0, y: 0, w: cols, h }; }
    case 'bottom': { const h = span(rows); return { x: 0, y: R - h, w: cols, h }; }
    default: return null;
  }
}

/**
 * Onde o texto e os painéis podem ficar, dada a foto:
 *  - zone: área livre para painéis (o card menos a foto nos layouts de lado/faixa)
 *  - cx0/cx1: colunas do conteúdo (fim exclusivo)
 *  - yMin/yMax: linhas disponíveis para o conteúdo (fim exclusivo), já contando os cantos
 */
export function contentArea({ cols, rows, R = rows, photo, layout, hasBottom }) {
  const zone = { x0: 0, y0: 0, x1: cols, y1: R };
  let cx0 = 1;
  let cx1 = cols - 1;
  let yMin = 2;
  let yMax = rows - (hasBottom ? 2 : 1);
  if (photo) {
    if (layout === 'left') { zone.x0 = photo.w; cx0 = photo.w; }
    if (layout === 'right') { zone.x1 = photo.x; cx1 = photo.x; }
    if (layout === 'top') { zone.y0 = photo.h; yMin = photo.h + 1; }
    if (layout === 'bottom') { zone.y1 = photo.y; yMax = Math.min(yMax, photo.y - 1); }
  }
  return { zone, cx0, cx1, yMin, yMax };
}

/** Painel mesclado da composição, dado o conteúdo (linha inicial `top`, `k` linhas de altura) */
export function compositionRect(name, { zone: Z, cx0, cx1 }, top, k) {
  if (!k) return null;
  const clampY = (y) => Math.max(Z.y0, Math.min(Z.y1, y));
  const rect = (x, y, x2, y2) => (x2 > x && y2 > y ? { x, y, w: x2 - x, h: y2 - y } : null);
  switch (name) {
    case 'panel-top': return rect(Z.x0, Z.y0, Z.x1 - 1, clampY(top + k + 1));
    case 'panel-bottom': return rect(Z.x0 + 1, clampY(top - 1), Z.x1, Z.y1);
    case 'panel-left': return rect(Z.x0, Z.y0, Math.min(Z.x1, cx1), Z.y1);
    case 'panel-right': return rect(Math.max(Z.x0, cx0), Z.y0, Z.x1, Z.y1);
    case 'band': return rect(Z.x0, clampY(top - 1), Z.x1, clampY(top + k + 1));
    case 'card': return rect(cx0, clampY(top - 1), cx1, clampY(top + k + 1));
    case 'inset': return rect(Z.x0 + 1, Z.y0 + 1, Z.x1 - 1, Z.y1 - 1);
    case 'solid': return rect(Z.x0, Z.y0, Z.x1, Z.y1);
    default: return null;
  }
}

/** Linha inicial do conteúdo: centralizado na área livre; se não couber, no card inteiro */
export function contentTop({ yMin, yMax }, rows, k) {
  const avail = yMax - yMin;
  return k <= avail ? yMin + Math.floor((avail - k) / 2) : Math.max(1, Math.floor((rows - k) / 2));
}
