import { MODES } from '../data/modes';
import { GRID_COLS } from '../data/gridPatterns';
import { GRID_SIZES } from '../data/theme';

/**
 * Medidas da grade de um formato: tamanho do card, colunas, lado da célula e linhas. `rows` conta só as
 * linhas inteiras; `R` conta também a última, parcial, quando a altura não é múltipla da célula.
 * Banners e apresentação têm colunas fixas; os posts usam o tamanho de grade escolhido.
 */
export function gridMetrics(mode, gridSize) {
  const { width: W, height: H } = MODES[mode].canvasSize;
  const cols = GRID_COLS[mode] ?? GRID_SIZES[gridSize]?.cols ?? 12;
  const cell = W / cols;
  return { W, H, cols, cell, rows: Math.floor(H / cell + 0.001), R: Math.ceil(H / cell - 0.001) };
}
