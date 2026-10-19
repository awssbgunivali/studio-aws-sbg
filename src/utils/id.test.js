import { describe, it, expect } from 'vitest';
import { generateId } from './id';

describe('generateId', () => {
  it('gera um id com o prefixo esperado', () => {
    expect(generateId()).toMatch(/^slide_[0-9a-z]+_[0-9a-z]+$/);
  });

  it('gera ids diferentes em chamadas sucessivas', () => {
    const ids = new Set(Array.from({ length: 20 }, () => generateId()));
    expect(ids.size).toBe(20);
  });
});
