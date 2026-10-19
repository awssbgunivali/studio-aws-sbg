import { describe, it, expect } from 'vitest';
import { autoTitleSize } from './text';

describe('autoTitleSize', () => {
  it('mantém o tamanho base para títulos curtos', () => {
    expect(autoTitleSize('Cloud Bootcamp', 80)).toBe(80);
  });

  it('reduz proporcionalmente conforme o título cresce', () => {
    const short = autoTitleSize('a'.repeat(20), 80);
    const medium = autoTitleSize('a'.repeat(40), 80);
    const long = autoTitleSize('a'.repeat(100), 80);
    expect(short).toBeGreaterThan(medium);
    expect(medium).toBeGreaterThan(long);
  });

  it('trata texto vazio ou nulo como tamanho base', () => {
    expect(autoTitleSize('', 80)).toBe(80);
    expect(autoTitleSize(undefined, 80)).toBe(80);
  });

  it('ignora espaços em branco nas pontas ao medir o tamanho', () => {
    expect(autoTitleSize('   curto   ', 80)).toBe(autoTitleSize('curto', 80));
  });
});
