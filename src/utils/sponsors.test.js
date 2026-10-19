import { describe, it, expect } from 'vitest';
import { normalizeSponsor, normalizeSponsors } from './sponsors';

describe('normalizeSponsor', () => {
  it('converte uma string legada em objeto { url, scale: 100 }', () => {
    expect(normalizeSponsor('https://example.com/logo.png')).toEqual({
      url: 'https://example.com/logo.png',
      scale: 100,
    });
  });

  it('preserva objetos já no formato novo', () => {
    expect(normalizeSponsor({ url: 'https://example.com/logo.png', scale: 50 })).toEqual({
      url: 'https://example.com/logo.png',
      scale: 50,
    });
  });

  it('usa scale padrão 100 quando ausente no objeto', () => {
    expect(normalizeSponsor({ url: 'https://example.com/logo.png' })).toEqual({
      url: 'https://example.com/logo.png',
      scale: 100,
    });
  });

  it('trata entrada nula/indefinida sem lançar erro', () => {
    expect(normalizeSponsor(undefined)).toEqual({ url: '', scale: 100 });
    expect(normalizeSponsor(null)).toEqual({ url: '', scale: 100 });
  });
});

describe('normalizeSponsors', () => {
  it('normaliza uma lista mista de strings e objetos', () => {
    const result = normalizeSponsors(['https://a.png', { url: 'https://b.png', scale: 75 }]);
    expect(result).toEqual([
      { url: 'https://a.png', scale: 100 },
      { url: 'https://b.png', scale: 75 },
    ]);
  });

  it('retorna array vazio para entrada nula/indefinida', () => {
    expect(normalizeSponsors(undefined)).toEqual([]);
    expect(normalizeSponsors(null)).toEqual([]);
  });
});
