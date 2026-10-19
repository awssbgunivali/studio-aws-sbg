import { describe, expect, it } from 'vitest';
import { COMPOSITIONS, compositionRect, contentArea, contentTop, photoRect } from './compositions';

// Post quadrado de 12 colunas × 12 linhas
const cols = 12;
const rows = 12;

describe('photoRect', () => {
  it('fundo inteiro e moldura', () => {
    expect(photoRect('full', 'third', cols, rows)).toEqual({ x: 0, y: 0, w: 12, h: 12 });
    expect(photoRect('frame', 'third', cols, rows)).toEqual({ x: 1, y: 1, w: 10, h: 10 });
  });
  it('lados e faixas pelo tamanho escolhido', () => {
    expect(photoRect('right', 'third', cols, rows)).toEqual({ x: 8, y: 0, w: 4, h: 12 });
    expect(photoRect('left', 'half', cols, rows)).toEqual({ x: 0, y: 0, w: 6, h: 12 });
    expect(photoRect('bottom', 'third', cols, rows)).toEqual({ x: 0, y: 8, w: 12, h: 4 });
  });
  it('a foto sempre deixa pelo menos 5 colunas livres', () => {
    expect(photoRect('right', 'two-thirds', cols, rows).w).toBe(7);
    expect(photoRect('right', 'two-thirds', 9, 11).w).toBe(4);
  });
  it('sem posição conhecida, sem foto', () => {
    expect(photoRect('nada', 'third', cols, rows)).toBeNull();
  });
});

describe('contentArea', () => {
  it('sem foto: igual ao layout de sempre (1 célula de margem, cantos reservados)', () => {
    const a = contentArea({ cols, rows, hasBottom: true });
    expect([a.cx0, a.cx1, a.yMin, a.yMax]).toEqual([1, 11, 2, 10]);
  });
  it('foto à direita: o texto vai até a borda da foto', () => {
    const photo = photoRect('right', 'third', cols, rows);
    const a = contentArea({ cols, rows, photo, layout: 'right', hasBottom: true });
    expect([a.cx0, a.cx1]).toEqual([1, 8]);
    expect(a.zone).toEqual({ x0: 0, y0: 0, x1: 8, y1: 12 });
  });
  it('faixa em cima: o texto começa uma linha abaixo da foto', () => {
    const photo = photoRect('top', 'third', cols, rows);
    const a = contentArea({ cols, rows, photo, layout: 'top', hasBottom: false });
    expect([a.yMin, a.yMax]).toEqual([5, 11]);
  });
  it('fundo inteiro não muda a área do texto', () => {
    const photo = photoRect('full', 'third', cols, rows);
    const a = contentArea({ cols, rows, photo, layout: 'full', hasBottom: true });
    expect([a.cx0, a.cx1, a.yMin, a.yMax]).toEqual([1, 11, 2, 10]);
  });
});

describe('contentTop', () => {
  it('centraliza na área livre', () => {
    expect(contentTop({ yMin: 2, yMax: 10 }, rows, 4)).toBe(4);
  });
  it('se não couber, centraliza no card inteiro', () => {
    expect(contentTop({ yMin: 5, yMax: 7 }, rows, 6)).toBe(3);
  });
});

describe('compositionRect', () => {
  const area = contentArea({ cols, rows, hasBottom: true });
  it('mantém as composições antigas iguais', () => {
    expect(compositionRect('panel-top', area, 4, 4)).toEqual({ x: 0, y: 0, w: 11, h: 9 });
    expect(compositionRect('panel-bottom', area, 4, 4)).toEqual({ x: 1, y: 3, w: 11, h: 9 });
    expect(compositionRect('open', area, 4, 4)).toBeNull();
  });
  it('faixa, cartão, moldura e liso', () => {
    expect(compositionRect('band', area, 4, 4)).toEqual({ x: 0, y: 3, w: 12, h: 6 });
    expect(compositionRect('card', area, 4, 4)).toEqual({ x: 1, y: 3, w: 10, h: 6 });
    expect(compositionRect('inset', area, 4, 4)).toEqual({ x: 1, y: 1, w: 10, h: 10 });
    expect(compositionRect('solid', area, 4, 4)).toEqual({ x: 0, y: 0, w: 12, h: 12 });
  });
  it('com foto à direita, o painel não cobre a foto', () => {
    const photo = photoRect('right', 'third', cols, rows);
    const a = contentArea({ cols, rows, photo, layout: 'right', hasBottom: true });
    for (const name of Object.keys(COMPOSITIONS)) {
      const r = compositionRect(name, a, 4, 4);
      if (r) expect(r.x + r.w).toBeLessThanOrEqual(photo.x);
    }
  });
  it('sem conteúdo medido ainda, sem painel', () => {
    expect(compositionRect('solid', area, 2, 0)).toBeNull();
  });
});
