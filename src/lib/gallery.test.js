import { describe, expect, it } from 'vitest';
import { captionFromFileName, searchTerm } from './gallery';

describe('searchTerm', () => {
  it('tira os curingas do ILIKE e espaços sobrando', () => {
    expect(searchTerm('  cloud%_practitioner\\ ')).toBe('cloud practitioner');
    expect(searchTerm('')).toBe('');
    expect(searchTerm(undefined)).toBe('');
  });
});

describe('captionFromFileName', () => {
  it('vira legenda legível a partir do nome do arquivo', () => {
    expect(captionFromFileName('aws-certified_cloud-practitioner.png')).toBe('aws certified cloud practitioner');
    expect(captionFromFileName('logo.final.webp')).toBe('logo.final');
    expect(captionFromFileName('')).toBe('');
  });
});
