import { describe, expect, it } from 'vitest';
import { MAX_TITLE, projectTitleOf, relativeTime } from './projectTitle';

const slides = [{ title: '  ' }, { title: 'Meetup   AWS' }];

describe('projectTitleOf', () => {
  it('o nome escrito pela pessoa vale mais que o texto dos slides', () => {
    expect(projectTitleOf({ slides, globalSettings: { projectTitle: '  Evento de outubro ' }, modeLabel: 'Evento' })).toBe('Evento de outubro');
  });

  it('sem nome próprio usa o primeiro título preenchido, com espaços arrumados', () => {
    expect(projectTitleOf({ slides, globalSettings: { projectTitle: '' }, modeLabel: 'Evento' })).toBe('Meetup AWS');
  });

  it('sem nada usa o nome do formato', () => {
    expect(projectTitleOf({ slides: [{ title: '' }], globalSettings: {}, modeLabel: 'Conteúdo' })).toBe('Conteúdo');
  });

  it('limita o tamanho', () => {
    expect(projectTitleOf({ slides, globalSettings: { projectTitle: 'x'.repeat(300) }, modeLabel: 'E' })).toHaveLength(MAX_TITLE);
  });
});

describe('relativeTime', () => {
  const now = Date.parse('2026-10-10T12:00:00Z');
  const ago = (ms) => new Date(now - ms).toISOString();
  it('escala de minutos a dias', () => {
    expect(relativeTime(ago(10_000), now)).toBe('agora');
    expect(relativeTime(ago(5 * 60_000), now)).toBe('há 5 min');
    expect(relativeTime(ago(3 * 3600_000), now)).toBe('há 3 h');
    expect(relativeTime(ago(30 * 3600_000), now)).toBe('ontem');
    expect(relativeTime(ago(4 * 86400_000), now)).toBe('há 4 dias');
  });
  it('data inválida vira vazio', () => {
    expect(relativeTime('nada', now)).toBe('');
  });
});
