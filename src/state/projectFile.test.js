import { describe, it, expect } from 'vitest';
import { parseProjectFile } from './AppStateContext';
import { MODES } from '../data/modes';
import { AWS_LOGO_URL } from '../data/theme';
import { setCurrentGroup } from '../lib/group';

describe('parseProjectFile', () => {
  const valid = { mode: 'event', slides: MODES.event.getDefaultSlides(), globalSettings: { theme: 'sbg-light' } };

  it('aceita um projeto válido, gera ids novos e completa campos faltando', () => {
    const out = parseProjectFile({ ...valid, slides: [{ type: 'cover', title: 'Meu evento' }] });
    expect(out.mode).toBe('event');
    expect(out.slides[0].title).toBe('Meu evento');
    expect(out.slides[0].id).toMatch(/^slide_/);
    expect(out.slides[0].color).toBeTruthy();
    expect(out.globalSettings.theme).toBe('sbg-light');
  });

  it('troca configurações desconhecidas pelos padrões', () => {
    expect(parseProjectFile({ ...valid, globalSettings: { theme: 'neon' } }).globalSettings.theme).toBe('sbg-dark');
  });

  it('rejeita arquivos inválidos', () => {
    expect(() => parseProjectFile(null)).toThrow();
    expect(() => parseProjectFile({ ...valid, mode: 'x' })).toThrow(/desconhecido/);
    expect(() => parseProjectFile({ ...valid, slides: [] })).toThrow(/slides/);
    expect(() => parseProjectFile({ ...valid, slides: [{ type: 'hack' }] })).toThrow(/tipo de slide/);
  });
});

describe('projetos de antes dos componentes livres', () => {
  const strip = (list) => list.map((s) => { const c = { ...s }; delete c.elements; return c; });
  const find = (slide, kind) => (slide.elements || []).filter((e) => e.kind === kind);

  it('a logo e os cantos viram elementos do slide, sem duplicar os padrões', () => {
    const old = { mode: 'content', slides: strip(MODES.content.getDefaultSlides()), globalSettings: { positions: { logo: 'bottom-left' } } };
    const parsed = parseProjectFile(old);
    const cover = parsed.slides[0];
    expect(find(cover, 'image')).toHaveLength(1);
    expect(find(cover, 'image')[0]).toMatchObject({ src: AWS_LOGO_URL, invert: true, x: 1 });
    expect(parsed.globalSettings.freeComponents).toBe(true);
    expect(parsed.globalSettings.logoUrl).toBeUndefined();
    expect(parsed.globalSettings.positions).toBeUndefined();
  });

  it('troca a logo antiga (seta laranja) pela de uma cor só', () => {
    const old = { mode: 'event', slides: strip(MODES.event.getDefaultSlides()), globalSettings: { logoUrl: 'https://upload.wikimedia.org/wikipedia/commons/9/93/Amazon_Web_Services_Logo.svg' } };
    expect(parseProjectFile(old).slides[0].elements.find((e) => e.kind === 'image').src).toBe(AWS_LOGO_URL);
  });

  it('não mexe numa logo que a pessoa escolheu, nem recria a que ela apagou', () => {
    const mine = { mode: 'event', slides: strip(MODES.event.getDefaultSlides()), globalSettings: { logoUrl: 'https://exemplo.com/minha.png', logoInvert: false } };
    expect(parseProjectFile(mine).slides[0].elements.find((e) => e.kind === 'image')).toMatchObject({ src: 'https://exemplo.com/minha.png', invert: false });
    const none = { ...mine, globalSettings: { logoUrl: '' } };
    expect(parseProjectFile(none).slides[0].elements.some((e) => e.kind === 'image')).toBe(false);
  });

  it('projeto já no formato novo abre sem mudar nada', () => {
    const slides = MODES.event.getDefaultSlides();
    const parsed = parseProjectFile({ mode: 'event', slides, globalSettings: { freeComponents: true } });
    expect(parsed.slides[0].elements).toEqual(slides[0].elements);
  });
});

describe('mascote e logo do certificado por padrão (só em material novo)', () => {
  it('slide novo nasce com o mascote; arquivo salvo antes continua sem', async () => {
    const { createSlide } = await import('../data/slideTypes');
    const { parseProjectFile } = await import('./AppStateContext');
    // O mascote vem do grupo em uso (cadastrado no site), não do código
    const MASCOT_URL = 'https://x.supabase.co/storage/v1/object/public/gallery/g1/mascote.webp';
    setCurrentGroup({ id: 'g1', slug: 'g', name: 'Grupo', short_name: 'G', mascot: { image: MASCOT_URL } });
    expect(createSlide('backcover', 'content')).toMatchObject({ mascotUrl: MASCOT_URL, mascotScale: 150 });
    expect(createSlide('certificate', 'certificate').badge).toBe('mascot');
    const old = parseProjectFile({ mode: 'content', globalSettings: { freeComponents: true }, slides: [{ type: 'backcover', title: 'Curtiu?' }] });
    expect(old.slides[0].mascotUrl).toBe('');
    const oldCert = parseProjectFile({ mode: 'certificate', globalSettings: { freeComponents: true }, slides: [{ type: 'certificate' }] });
    expect(oldCert.slides[0].badge).toBe('none');
    const kept = parseProjectFile({ mode: 'content', globalSettings: { freeComponents: true }, slides: [{ type: 'backcover', mascotUrl: MASCOT_URL }] });
    expect(kept.slides[0].mascotUrl).toBe(MASCOT_URL);
  });
});
