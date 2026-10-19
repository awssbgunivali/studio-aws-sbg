import { describe, expect, it } from 'vitest';
import { hasFixedHeight, kindLabel, TEXT_SIZES, MIN_SIZE, MAX_ELEMENTS, addCopyTo, cellsCovered, clampElement, createElement, drawnRect, elementIconColor, elementsOf, moveElementBy, reorder, resizeFromCorner } from './freeElements';
import { gridMetrics } from '../utils/gridMetrics';

const M = { cols: 12, R: 15 };

describe('gridMetrics', () => {
  it('posts: 12 colunas (compacta) ou 9 (kit); banners têm colunas fixas', () => {
    expect(gridMetrics('content', 'compact')).toMatchObject({ W: 1080, H: 1350, cols: 12, cell: 90, rows: 15, R: 15 });
    expect(gridMetrics('content', 'kit').cols).toBe(9);
    expect(gridMetrics('club', 'compact').cols).toBe(10);
    expect(gridMetrics('presentation', 'compact').cols).toBe(20);
  });
});

describe('clampElement', () => {
  it('encaixa em múltiplos de meia célula e mantém dentro do card', () => {
    expect(clampElement({ x: 1.3, y: 2.74, w: 2, h: 2 }, M)).toMatchObject({ x: 1.5, y: 2.5, w: 2, h: 2 });
    expect(clampElement({ x: 11, y: 14, w: 4, h: 4 }, M)).toMatchObject({ x: 8, y: 11 });
    expect(clampElement({ x: -3, y: -1, w: 2, h: 2 }, M)).toMatchObject({ x: 0, y: 0 });
  });

  it('tamanho mínimo de meia célula e máximo do card; dados ruins viram padrão', () => {
    expect(clampElement({ x: 0, y: 0, w: 0, h: -2 }, M)).toMatchObject({ w: MIN_SIZE, h: MIN_SIZE });
    expect(clampElement({ x: 0, y: 0, w: 50, h: 50 }, M)).toMatchObject({ w: 12, h: 15 });
    expect(clampElement({ x: 'a', y: null, w: undefined, h: NaN }, M)).toMatchObject({ x: 0, y: 0, w: 2, h: 2 });
  });
});

describe('createElement / elementsOf', () => {
  it('ícone novo: 2×2, no centro, cor automática', () => {
    const el = createElement('icon', M);
    expect(el).toMatchObject({ kind: 'icon', icon: 'bolt', color: '', x: 5, y: 6.5, w: 2, h: 2 });
    expect(typeof el.id).toBe('string');
  });

  it('imagem nova: 4×4; "at" posiciona', () => {
    expect(createElement('image', M, { at: { x: 1, y: 3 } })).toMatchObject({ kind: 'image', x: 1, y: 3, w: 4, h: 4, fit: 'contain' });
  });

  it('lê com segurança: ignora lixo, limita a quantidade e corrige posições', () => {
    const slide = { elements: [null, { id: 'a', kind: 'icon', x: 99, y: 99, w: 2, h: 2 }, { kind: 'icon' }, { id: 'b', kind: 'video' }, 'x'] };
    const list = elementsOf(slide, M);
    expect(list).toHaveLength(1);
    expect(list[0]).toMatchObject({ id: 'a', x: 10, y: 13 });
    expect(elementsOf({}, M)).toEqual([]);
    expect(elementsOf({ elements: Array.from({ length: 40 }, (_, i) => ({ id: `e${i}`, kind: 'icon' })) }, M)).toHaveLength(24);
  });
});

describe('mover, camadas e redimensionar', () => {
  const el = { id: 'a', kind: 'icon', x: 4, y: 4, w: 2, h: 2 };

  it('moveElementBy anda em passos e para na borda', () => {
    expect(moveElementBy(el, 0.5, -1, M)).toMatchObject({ x: 4.5, y: 3 });
    expect(moveElementBy(el, 100, 100, M)).toMatchObject({ x: 10, y: 13 });
  });

  it('reorder: sobe, desce e vai ao fim', () => {
    const list = [{ id: 'a' }, { id: 'b' }, { id: 'c' }];
    expect(reorder(list, 'a', 1).map((e) => e.id)).toEqual(['b', 'a', 'c']);
    expect(reorder(list, 'c', -1).map((e) => e.id)).toEqual(['a', 'c', 'b']);
    expect(reorder(list, 'a', 'front').map((e) => e.id)).toEqual(['b', 'c', 'a']);
    expect(reorder(list, 'c', 'back').map((e) => e.id)).toEqual(['c', 'a', 'b']);
    expect(reorder(list, 'c', 1)).toBe(list);
  });

  it('resizeFromCorner: o canto oposto fica parado', () => {
    expect(resizeFromCorner(el, 'se', 2, 1, M)).toMatchObject({ x: 4, y: 4, w: 4, h: 3 });
    expect(resizeFromCorner(el, 'nw', -1, -1.5, M)).toMatchObject({ x: 3, y: 2, w: 3, h: 3.5 });
    expect(resizeFromCorner(el, 'ne', 1, -1, M)).toMatchObject({ x: 4, y: 3, w: 3, h: 3 });
    expect(resizeFromCorner(el, 'sw', -2, 2, M)).toMatchObject({ x: 2, y: 4, w: 4, h: 4 });
  });

  it('resizeFromCorner: não inverte nem passa do mínimo', () => {
    expect(resizeFromCorner(el, 'nw', 10, 10, M)).toMatchObject({ x: 5, y: 5, w: 0.5, h: 0.5 });
    expect(resizeFromCorner(el, 'se', -10, -10, M)).toMatchObject({ x: 4, y: 4, w: 0.5, h: 0.5 });
  });
});

describe('elementIconColor / cellsCovered', () => {
  it('cor: a escolhida; senão a oficial igual ao destaque; senão pelo tema', () => {
    expect(elementIconColor('blue', '#00E582', true)).toBe('blue');
    expect(elementIconColor('', '#00e582', true)).toBe('mint');
    expect(elementIconColor('', '#123456', true)).toBe('white');
    expect(elementIconColor('', '#123456', false)).toBe('grey-850');
  });

  it('células cobertas: arredonda para fora', () => {
    expect(cellsCovered({ x: 1.5, y: 2, w: 2, h: 1.5 })).toEqual({ x: 1, y: 2, w: 3, h: 2 });
    expect(cellsCovered({ x: 0, y: 0, w: 2, h: 2 })).toEqual({ x: 0, y: 0, w: 2, h: 2 });
  });
});

describe('setas em elementos de meia célula', () => {
  it('andam uma célula por vez, nos dois sentidos', () => {
    const el = { x: 3, y: 3, w: 0.5, h: 0.5 };
    expect(moveElementBy(el, 0.5, 0, M)).toMatchObject({ x: 4, y: 3 });
    expect(moveElementBy(el, -0.5, 0, M)).toMatchObject({ x: 2, y: 3 });
    expect(moveElementBy(el, 0, -1, M)).toMatchObject({ x: 3, y: 2 });
  });
});

describe('elementos de meia célula: centralizados na célula (no meio dos quatro quadradinhos)', () => {
  it('a posição vira uma célula inteira e o desenho fica no centro dela', () => {
    const el = clampElement({ id: 'a', kind: 'icon', x: 1.5, y: 0.5, w: 0.5, h: 0.5 }, M);
    expect(el).toMatchObject({ x: 2, y: 1, w: 0.5, h: 0.5 });
    expect(drawnRect(el)).toEqual({ x: 2.25, y: 1.25, w: 0.5, h: 0.5 });
    expect(cellsCovered(el)).toEqual({ x: 2, y: 1, w: 1, h: 1 });
  });

  it('só a direção pequena centraliza: 0,5 de largura × 2 de altura', () => {
    const el = clampElement({ x: 3, y: 4.5, w: 0.5, h: 2 }, M);
    expect(drawnRect(el)).toEqual({ x: 3.25, y: 4.5, w: 0.5, h: 2 });
  });

  it('elementos de uma célula ou mais não mudam', () => {
    expect(drawnRect({ x: 1.5, y: 2, w: 1, h: 2 })).toEqual({ x: 1.5, y: 2, w: 1, h: 2 });
  });

  it('as bordas do card valem para a célula (a última coluna e a última linha)', () => {
    expect(clampElement({ x: 99, y: 99, w: 0.5, h: 0.5 }, M)).toMatchObject({ x: 11, y: 14 });
  });

  it('reduzir um elemento até meia célula leva ele para a célula do centro', () => {
    const big = { id: 'a', kind: 'icon', x: 4, y: 4, w: 2, h: 2 };
    expect(resizeFromCorner(big, 'se', -1.5, -1.5, M)).toMatchObject({ x: 4, y: 4, w: 0.5, h: 0.5 });
  });
});

describe('tamanho quebrado em um eixo (ex.: 3,5 × 0,5)', () => {
  it('centraliza nas células cobertas, nos dois eixos', () => {
    const el = clampElement({ x: 1, y: 2, w: 3.5, h: 0.5 }, M);
    expect(drawnRect(el)).toEqual({ x: 1.25, y: 2.25, w: 3.5, h: 0.5 });
    expect(cellsCovered(el)).toEqual({ x: 1, y: 2, w: 4, h: 1 });
  });

  it('não passa da borda do card contando as células inteiras', () => {
    expect(clampElement({ x: 11, y: 0, w: 3.5, h: 1 }, M).x).toBe(8);
  });
});

describe('addCopyTo (copiar elemento para outro slide)', () => {
  const el = { id: 'a', kind: 'image', src: 'x.png', fit: 'contain', x: 1, y: 2, w: 4, h: 4 };

  it('acrescenta na mesma posição, com id novo', () => {
    expect(addCopyTo([], el, 'b')).toEqual([{ ...el, id: 'b' }]);
  });

  it('não repete o que já está igual no slide', () => {
    const list = [{ ...el, id: 'z' }];
    expect(addCopyTo(list, el, 'b')).toBe(list);
  });

  it('respeita o limite por slide', () => {
    const full = Array.from({ length: MAX_ELEMENTS }, (_, i) => ({ ...el, id: `i${i}`, x: i % 3 }));
    expect(addCopyTo(full, { ...el, x: 9 }, 'b')).toBe(full);
  });
});

describe('texto, bloco e QR Code', () => {
  it('nascem no centro, com valores padrão', () => {
    expect(createElement('text', M)).toMatchObject({ kind: 'text', text: 'Seu texto aqui', size: 'm', w: 6, h: 1 });
    expect(createElement('shape', M)).toMatchObject({ kind: 'shape', color: 'purple', style: 'solid', w: 2, h: 2 });
    expect(createElement('qr', M)).toMatchObject({ kind: 'qr', w: 3, h: 3 });
  });

  it('o slide guarda e relê esses tipos', () => {
    const els = [createElement('text', M), createElement('shape', M), createElement('qr', M)];
    expect(elementsOf({ elements: els }, M).map((e) => e.kind)).toEqual(['text', 'shape', 'qr']);
    expect(elementsOf({ elements: [{ id: 'x', kind: 'nada' }] }, M)).toEqual([]);
  });

  it('nome para listas', () => {
    expect(kindLabel({ kind: 'text', text: '  Olá\nmundo ' })).toBe('Texto: Olá mundo');
    expect(kindLabel({ kind: 'text', text: '' })).toBe('Texto: vazio');
    expect(kindLabel({ kind: 'qr' })).toBe('QR Code');
    expect(kindLabel({ kind: 'tags' })).toBe('Hashtags');
  });

  it('tamanhos de texto crescem em ordem', () => {
    const sizes = Object.values(TEXT_SIZES).map((x) => x.size);
    expect([...sizes].sort((a, b) => a - b)).toEqual(sizes);
  });

  it('copiar para outro slide compara o conteúdo todo', () => {
    const a = { ...createElement('text', M), id: 'a', text: 'A' };
    expect(addCopyTo([a], { ...a, id: 'b' }, 'c')).toHaveLength(1); // igual: não repete
    expect(addCopyTo([a], { ...a, id: 'b', text: 'B' }, 'c')).toHaveLength(2);
  });
});

describe('selo, data/local, seta e linha', () => {
  it('chip e selo têm sempre 1 célula de altura', () => {
    const chip = clampElement({ ...createElement('chip', M), h: 4 }, M);
    expect(chip.h).toBe(1);
    expect(createElement('badge', M)).toMatchObject({ kind: 'badge', h: 1, w: 3 });
    expect(hasFixedHeight(chip)).toBe(true);
    expect(hasFixedHeight(createElement('arrow', M))).toBe(false);
  });

  it('só esticam pelos lados', () => {
    const chip = { ...createElement('chip', M), x: 2, y: 3 };
    const out = resizeFromCorner(chip, 'se', 2, 3, M);
    expect(out.h).toBe(1);
    expect(out.w).toBe(chip.w + 2);
  });

  it('seta e linha nascem com valores padrão', () => {
    expect(createElement('arrow', M)).toMatchObject({ dir: 'right', w: 2, h: 2 });
    expect(createElement('line', M)).toMatchObject({ w: 6, h: 1 });
    expect(kindLabel({ kind: 'badge', text: 'NOVO' })).toBe('Selo: NOVO');
  });
});
