import { describe, it, expect } from 'vitest';
import { slugify } from './download';

describe('slugify', () => {
  it('gera um nome de arquivo seguro, sem acentos nem símbolos', () => {
    expect(slugify('Cloud Bootcamp SGB!')).toBe('cloud-bootcamp-sgb');
    expect(slugify('  Programação & Café ')).toBe('programacao-cafe');
  });

  it('lida com vazio e limita o tamanho', () => {
    expect(slugify('')).toBe('');
    expect(slugify(undefined)).toBe('');
    expect(slugify('a'.repeat(200)).length).toBe(60);
  });
});
