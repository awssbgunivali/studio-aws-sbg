// Tokens do layout "Grade AWS SBG": mesmas fontes, cores e medidas do site (site-aws-sbg/src/index.css).

// Títulos, rótulos e botões em mono (como .display/.label/.gbtn do site); texto corrido na
// fonte global do card (Amazon Ember Display por padrão, a mesma do site).
export const MONO = "'Amazon Ember Mono', 'IBM Plex Mono', ui-monospace, SFMono-Regular, Menlo, monospace";

/**
 * Espessura das linhas da grade/painéis. É 1px no card de verdade (e na exportação), mas o palco
 * do editor define `--hl` = 1/zoom: reduzido a 33%, uma linha de 1px viraria 1/3 de pixel e o
 * navegador não desenharia — assim ela continua com 1px na tela em qualquer zoom.
 */
export const HL = 'var(--hl, 1px)';
export const HL_NEG = 'calc(-1 * var(--hl, 1px))';

export const INK = '#161d26';
export const PAPER = '#ffffff';

/** Texto legível sobre uma cor de preenchimento (tinta nas cores claras, branco nas escuras) */
export function readableOn(hex) {
  const m = /^#?([0-9a-f]{6})$/i.exec(hex || '');
  if (!m) return INK;
  const n = parseInt(m[1], 16);
  const [r, g, b] = [(n >> 16) & 255, (n >> 8) & 255, n & 255].map((v) => {
    const c = v / 255;
    return c <= 0.03928 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4;
  });
  return 0.2126 * r + 0.7152 * g + 0.0722 * b > 0.3 ? INK : PAPER;
}

/**
 * Painel = células mescladas: fundo sólido (cobre as linhas de dentro; branco nos temas em
 * degradê) e a linha de 1px nas bordas, caindo em cima das linhas da grade — o .panel do site.
 */
export const panelStyle = (t) => ({ backgroundColor: t.panel, boxShadow: `inset 0 0 0 ${HL} ${t.line}` });

/** Título mono com altura de linha = 1 célula quando a fonte é grande (as linhas batem com a grade) */
export function titleStyle(t, size, cell) {
  return {
    fontFamily: MONO,
    fontWeight: 400,
    letterSpacing: '-0.02em',
    fontSize: size,
    lineHeight: `${size >= cell * 0.6 ? cell : Math.round(size * 1.25)}px`,
    color: t.fg,
  };
}

export const eyebrowStyle = (color, u = 90) => ({
  fontFamily: MONO,
  fontSize: Math.round(u * 0.22),
  fontWeight: 500,
  letterSpacing: '0.2em',
  textTransform: 'uppercase',
  color,
});
