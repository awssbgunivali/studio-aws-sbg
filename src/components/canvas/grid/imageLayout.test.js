import { describe, expect, it } from 'vitest';
import { layoutImages } from './imageLayout';

describe('layoutImages (grade menor: quadradinho = meia célula)', () => {
  const base = { colsSub: 20, baseSub: 4, maxSub: 16 };

  it('imagem pequena ocupa no mínimo 2x2 (uma célula) e fica centralizada', () => {
    const { items, heightSub } = layoutImages({ ...base, aspects: [1], scale: 0.3 });
    expect(items[0]).toEqual({ x: 9, y: 1, w: 2, h: 2 });
    expect(heightSub).toBe(4);
  });

  it('segue a proporção: larga ocupa mais quadradinhos na horizontal, alta na vertical', () => {
    const wide = layoutImages({ ...base, aspects: [2], scale: 1 }).items[0];
    const tall = layoutImages({ ...base, aspects: [0.5], scale: 1 }).items[0];
    expect(wide).toMatchObject({ w: 8, h: 4 });
    expect(tall).toMatchObject({ w: 2, h: 4 });
  });

  it('aumentar o tamanho aumenta a área (e a faixa) em quadradinhos inteiros', () => {
    const small = layoutImages({ ...base, aspects: [1], scale: 1 });
    const big = layoutImages({ ...base, aspects: [1], scale: 2 });
    expect(big.items[0].w).toBeGreaterThan(small.items[0].w);
    expect(big.heightSub).toBeGreaterThan(small.heightSub);
  });

  it('a altura da faixa é sempre de células inteiras (par)', () => {
    for (const scale of [0.3, 0.7, 1, 1.3, 2.2, 5]) {
      for (const a of [0.4, 1, 1.7, 3]) {
        expect(layoutImages({ ...base, aspects: [a, 1], scale }).heightSub % 2).toBe(0);
      }
    }
  });

  it('nunca passa da largura: limita e mantém a proporção', () => {
    const { items } = layoutImages({ ...base, aspects: [10], scale: 3 });
    expect(items[0].x).toBeGreaterThanOrEqual(0);
    expect(items[0].x + items[0].w).toBeLessThanOrEqual(20);
    expect(items[0].w).toBe(18);
  });

  it('várias imagens: 1 quadradinho entre elas, quebrando linha quando não cabem', () => {
    const { items } = layoutImages({ ...base, aspects: [1, 1, 1, 1], scale: 1.5 });
    expect(items[1].x - (items[0].x + items[0].w)).toBe(1);
    expect(items[3].y).toBeGreaterThan(items[0].y);
  });

  it('alinhamento no início e no fim respeita a margem de 1 quadradinho', () => {
    expect(layoutImages({ ...base, aspects: [1], align: 'flex-start' }).items[0].x).toBe(1);
    const end = layoutImages({ ...base, aspects: [1], align: 'flex-end' }).items[0];
    expect(end.x + end.w).toBe(19);
  });

  it('sem imagens, faixa vazia', () => {
    expect(layoutImages({ ...base, aspects: [] })).toEqual({ items: [], heightSub: 0 });
  });
});
