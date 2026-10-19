import { describe, expect, it } from 'vitest';
import { reviewProject } from './review';

const slide = (o) => ({ id: 'a', type: 'content', title: 'Título', ...o });

describe('reviewProject', () => {
  it('projeto em ordem não tem avisos', () => {
    expect(reviewProject({ slides: [slide({ type: 'cover', date: '15/10', location: 'Campus', tags: '#AWS' })], mode: 'event', caption: 'Texto #AWS' })).toEqual([]);
  });

  it('aponta slide vazio e sem título', () => {
    const out = reviewProject({ slides: [slide({ title: '' }), slide({ title: '', content: 'texto' })], mode: 'content', caption: '#x' });
    expect(out[0]).toMatch(/Slide 1.*vazio/);
    expect(out[1]).toMatch(/Slide 2.*sem título/);
  });

  it('capa de evento sem data e local', () => {
    const out = reviewProject({ slides: [slide({ type: 'cover', tags: '#a' })], mode: 'event', caption: '#a' });
    expect(out).toEqual(['A capa do evento está sem data.', 'A capa do evento está sem local.']);
  });

  it('imagem livre sem arquivo e hashtag repetida', () => {
    const out = reviewProject({ slides: [slide({ elements: [{ kind: 'image', src: '' }] })], mode: 'content', caption: '#AWS #aws' });
    expect(out.some((m) => /imagem livre sem arquivo/.test(m))).toBe(true);
    expect(out.some((m) => m.startsWith('Hashtags repetidas'))).toBe(true);
  });
});

describe('aprovação', () => {
  const ok = { slides: [{ id: 'a', type: 'cover', title: 'T', date: 'd', location: 'l', tags: '#a' }], mode: 'event', caption: '#a' };
  it('avisa quando o arquivo não foi aprovado pelo líder', () => {
    expect(reviewProject({ ...ok, approval: 'draft' })).toEqual(['Este arquivo ainda é um rascunho: o líder não aprovou.']);
    expect(reviewProject({ ...ok, approval: 'review' })[0]).toMatch(/em revisão/);
  });
  it('aprovado ou sem aprovação (fora da equipe) não avisa', () => {
    expect(reviewProject({ ...ok, approval: 'approved' })).toEqual([]);
    expect(reviewProject({ ...ok, approval: null })).toEqual([]);
  });
});
