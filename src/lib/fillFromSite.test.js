import { describe, it, expect } from 'vitest';
import { applyEventToSlides, personalizeSlides } from './fillFromSite';
import { MODES } from '../data/modes';

const event = {
  id: 'e1',
  title: 'Meetup #04 - Serverless',
  description: 'Uma noite sobre serverless na AWS.',
  date: new Date(2026, 9, 15, 19, 0).toISOString(),
  location: 'Univali · Itajaí',
  agenda: '19:00 - Recepção\n19:30 - Palestras',
  speakers: [
    { name: 'Ana Souza', role: 'Dev · Empresa X', topic: 'Lambda na prática', linkedin: 'https://www.linkedin.com/in/ana/', photo: 'https://x.supabase.co/storage/v1/object/public/speakers/events/a.webp' },
    { name: 'Bruno Lima', topic: 'Step Functions' },
  ],
};

describe('applyEventToSlides', () => {
  it('liga o slide de apoiadores aos apoiadores do evento', () => {
    const slides = MODES.event.getDefaultSlides();
    const { slides: out, changes } = applyEventToSlides('event', slides, { ...event, sponsor_ids: ['s1', 's2'] }, null);
    const sp = out.find((s) => s.type === 'sponsors');
    expect(sp.sponsorsFromSite).toBe(true);
    expect(sp.sponsorIds).toEqual(['s1', 's2']);
    expect(changes).toContain('2 apoiadores');
  });
  it('evento sem apoiadores vinculados não mexe no slide de apoiadores', () => {
    const slides = MODES.event.getDefaultSlides();
    const { slides: out } = applyEventToSlides('event', slides, event, null);
    expect(out.find((s) => s.type === 'sponsors').sponsorIds).toBeUndefined();
  });

  it('preenche o carrossel de evento: capa, um slide por palestrante e agenda', () => {
    const slides = MODES.event.getDefaultSlides();
    const { slides: out, changes } = applyEventToSlides('event', slides, event, null);
    const cover = out.find((s) => s.type === 'cover');
    expect(cover.title).toBe(event.title);
    expect(cover.date).toContain('19:00');
    expect(cover.location).toBe('Univali · Itajaí');
    const speakers = out.filter((s) => s.type === 'speaker');
    expect(speakers.map((s) => s.speakerName)).toEqual(['Ana Souza', 'Bruno Lima']);
    expect(speakers[0].title).toBe('Lambda na prática');
    expect(speakers[0].speakerLinkedin).toBe('/in/ana');
    expect(speakers[0].speakerImg).toContain('/speakers/events/a.webp');
    // os palestrantes ficam juntos, logo depois da capa
    expect(out.map((s) => s.type).slice(0, 3)).toEqual(['cover', 'speaker', 'speaker']);
    expect(out.find((s) => s.type === 'agenda').agendaText).toBe(event.agenda);
    expect(changes).toContain('2 palestrantes');
    // não altera o array original
    expect(slides.filter((s) => s.type === 'speaker')).toHaveLength(1);
  });

  it('na apresentação usa o tema de quem está logado, se for palestrante do evento', () => {
    const slides = MODES.presentation.getDefaultSlides();
    const { slides: out } = applyEventToSlides('presentation', slides, event, { name: 'ana souza' });
    const title = out.find((s) => s.type === 'deck-title');
    expect(title.event).toBe(event.title);
    expect(title.title).toBe('Lambda na prática');
    expect(title.date).toMatch(/2026/);
  });
});

describe('personalizeSlides', () => {
  it('preenche só campos vazios ou de exemplo com o perfil', () => {
    const profile = { name: 'Ana Souza', headline: 'Cloud Engineer', avatarUrl: 'https://x/a.webp', linkedin: 'https://linkedin.com/in/ana', email: 'ana@x.dev', github: '', website: '' };
    const out = personalizeSlides(MODES.presentation.getDefaultSlides(), profile);
    const title = out.find((s) => s.type === 'deck-title');
    expect(title.speakerName).toBe('Ana Souza');
    expect(title.speakerRole).toBe('Cloud Engineer');
    expect(title.speakerImg).toBe('https://x/a.webp');
    const end = out.find((s) => s.type === 'deck-end');
    expect(end.linkedin).toBe('https://linkedin.com/in/ana');
    expect(end.email).toBe('ana@x.dev');

    const custom = personalizeSlides([{ ...title, speakerName: 'Outra Pessoa' }], profile);
    expect(custom[0].speakerName).toBe('Outra Pessoa');
  });
});

describe('achados da bateria de casos de uso', () => {
  it('LinkedIn do palestrante com acento legível', async () => {
    const { linkedinPath } = await import('./fillFromSite');
    expect(linkedinPath('https://www.linkedin.com/in/jos%C3%A9-henrique/')).toBe('/in/josé-henrique');
    expect(linkedinPath('https://linkedin.com/company/x')).toBe('/company/x');
    expect(linkedinPath('https://www.linkedin.com/in/%E0%A4%A')).toBe('/in/%E0%A4%A');
  });

  it('banner do Meetup: resumo curto da descrição (cabe com os apoiadores)', async () => {
    const { applyEventToSlides, MEETUP_SUMMARY } = await import('./fillFromSite');
    const { createSlide } = await import('../data/slideTypes');
    const description = 'Desta vez, preparamos uma agenda que conecta o próximo grande passo da sua carreira no mercado internacional, inovação acadêmica com pesquisas espaciais e IA.';
    const { slides } = applyEventToSlides('meetup', [createSlide('meetup', 'meetup')], { title: 'M', date: '2026-10-14T22:00:00Z', description }, null);
    expect(slides[0].content.length).toBeLessThanOrEqual(MEETUP_SUMMARY + 1);
  });
});
