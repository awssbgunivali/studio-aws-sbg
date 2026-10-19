import { describe, expect, it } from 'vitest';
import { gridPieces, mergeCells } from './gridClear';

const M = { cols: 6, R: 6 };

describe('mergeCells', () => {
  it('une retângulos que se sobrepõem sem repetir células', () => {
    const out = mergeCells([{ x: 1, y: 1, w: 2, h: 2 }, { x: 2, y: 1, w: 2, h: 2 }], M);
    expect(out).toEqual([{ x: 1, y: 1, w: 3, h: 2 }]);
  });

  it('mantém separados os que não se tocam e ignora o que está fora do card', () => {
    const out = mergeCells([{ x: 0, y: 0, w: 1, h: 1 }, { x: 4, y: 4, w: 5, h: 5 }], M);
    expect(out).toEqual([{ x: 0, y: 0, w: 1, h: 1 }, { x: 4, y: 4, w: 2, h: 2 }]);
  });
});

describe('gridPieces', () => {
  it('sem retângulos não há o que esconder', () => {
    expect(gridPieces([], M)).toBeNull();
  });

  it('o resto da grade vira retângulos que não tocam na área limpa', () => {
    const { grid } = gridPieces([{ x: 1, y: 1, w: 2, h: 2 }], M);
    const covered = (x, y) => grid.some((r) => x >= r.x && x < r.x + r.w && y >= r.y && y < r.y + r.h);
    for (let y = 0; y < 6; y++) for (let x = 0; x < 6; x++) {
      const inHole = x >= 1 && x < 3 && y >= 1 && y < 3;
      expect(covered(x, y)).toBe(!inHole);
    }
    // sem sobreposição
    const cells = grid.flatMap((r) => Array.from({ length: r.w * r.h }, (_, i) => `${r.x + (i % r.w)},${r.y + Math.floor(i / r.w)}`));
    expect(new Set(cells).size).toBe(cells.length);
  });

  it('contorno: faixa na borda de cima e na da esquerda, só onde a área limpa começa', () => {
    const { top, left } = gridPieces([{ x: 1, y: 1, w: 2, h: 2 }], M);
    expect(top).toEqual([{ x: 1, y: 1, w: 2, h: 1 }]);
    expect(left).toEqual([{ x: 1, y: 1, w: 1, h: 2 }]);
  });

  it('áreas vizinhas formando um L não ganham linha no meio', () => {
    const { top, left } = gridPieces([{ x: 1, y: 1, w: 2, h: 1 }, { x: 1, y: 2, w: 1, h: 1 }], M);
    expect(top).toEqual([{ x: 1, y: 1, w: 2, h: 1 }]);
    expect(left).toEqual([{ x: 1, y: 1, w: 1, h: 2 }]);
  });
});
