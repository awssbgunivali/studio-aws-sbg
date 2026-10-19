import { describe, expect, it } from 'vitest';
import { componentsFor, defaultComponents, tagsWidth, upgradeLegacyProject } from './components';
import { createSlide } from './slideTypes';
import { AWS_LOGO_URL } from './theme';

const kinds = (slide) => slide.elements.map((e) => e.kind + (e.kind === 'image' ? ':logo' : ''));

describe('componentes de cada tipo de slide', () => {
  it('mesmas regras de quando eram fixos, sem o logo da AWS (não vem mais por padrão)', () => {
    expect(componentsFor('cover', 'content')).toEqual(['tags']);
    expect(componentsFor('content', 'content')).toEqual(['tags', 'counter', 'swipe']);
    expect(componentsFor('backcover', 'event')).toEqual(['tags', 'swipe']);
    expect(componentsFor('club', 'club')).toEqual([]);
    expect(componentsFor('certificate', 'certificate')).toEqual([]);
    expect(componentsFor('deck-bullets', 'presentation')).toEqual(['tags', 'counter']);
    expect(componentsFor('deck-title', 'presentation')).toEqual(['tags']);
  });

  it('slide novo já nasce com eles, cada um no seu canto, dentro da grade', () => {
    const s = createSlide('content', 'content');
    expect(kinds(s)).toEqual(['tags', 'counter', 'swipe']);
    const [tags, counter, swipe] = s.elements;
    expect(counter).toMatchObject({ x: 12 - 1 - 2, y: 1 });
    expect(tags).toMatchObject({ x: 1, y: 15 - 2 });
    expect(swipe).toMatchObject({ x: 12 - 1 - 3, y: 13 });
  });

  it('ids únicos', () => {
    const ids = defaultComponents('content', 'content').map((e) => e.id);
    expect(new Set(ids).size).toBe(ids.length);
  });
});

describe('tagsWidth', () => {
  it('cresce com o texto, com mínimo de 3 células e sem passar da grade', () => {
    expect(tagsWidth('#AWS', 12)).toBe(3);
    expect(tagsWidth('#AWS #AWSSBGUnivali', 12)).toBeGreaterThan(3);
    expect(tagsWidth('#' + 'x'.repeat(200), 12)).toBe(10);
  });
});

describe('upgradeLegacyProject', () => {
  const slides = [{ id: 'a', type: 'cover', tags: '#AWS' }, { id: 'b', type: 'content', tags: '' }];

  it('empilha o que dividia o mesmo canto', () => {
    const { slides: out } = upgradeLegacyProject({ mode: 'content', slides, globalSettings: { positions: { logo: 'top-left', tags: 'top-left' } } });
    const [logo, tags] = out[0].elements;
    expect(logo).toMatchObject({ kind: 'image', x: 1, y: 1 });
    expect(tags).toMatchObject({ kind: 'tags', x: 1, y: 2 });
  });

  it('logo parceira vira outra imagem; hashtags vazias não viram elemento', () => {
    const { slides: out } = upgradeLegacyProject({ mode: 'content', slides, globalSettings: { partnerLogoUrl: 'https://x/p.png' } });
    expect(out[0].elements.filter((e) => e.kind === 'image').map((e) => e.src)).toEqual([AWS_LOGO_URL, 'https://x/p.png']);
    expect(out[1].elements.some((e) => e.kind === 'tags')).toBe(false);
  });

  it('mantém os elementos livres que já existiam e tira os campos antigos', () => {
    const own = { id: 'z', kind: 'icon', icon: 'bolt', x: 5, y: 5, w: 2, h: 2 };
    const { slides: out, globalSettings } = upgradeLegacyProject({ mode: 'content', slides: [{ ...slides[0], elements: [own] }], globalSettings: { logoUrl: AWS_LOGO_URL, theme: 'x' } });
    expect(out[0].elements[0]).toEqual(own);
    expect(globalSettings).toEqual({ theme: 'x', freeComponents: true });
  });

  it('não converte duas vezes', () => {
    const once = upgradeLegacyProject({ mode: 'content', slides, globalSettings: {} });
    const twice = upgradeLegacyProject({ mode: 'content', ...once });
    expect(twice.slides).toBe(once.slides);
  });
});
