import { describe, it, expect } from 'vitest';
import { buildCaption, collectHashtags, countHashtags } from './caption';

describe('legenda', () => {
  const slides = [
    { type: 'cover', title: 'Meetup AWS', content: 'Venha aprender.', date: '10/10 • 19h', location: 'Univali', tags: '#AWS #Meetup' },
    { type: 'speaker', title: 'Serverless', speakerName: 'Ana', speakerRole: 'Dev', tags: '#aws #Palestra' },
    { type: 'backcover', title: 'Garanta sua vaga!', content: 'Link na bio.', tags: '#Meetup' },
  ];

  it('junta as hashtags dos slides sem repetir (ignora maiúsculas)', () => {
    expect(collectHashtags(slides)).toEqual(['#AWS', '#Meetup', '#Palestra']);
  });

  it('monta a legenda do evento com data, local, palestrante, chamada e hashtags', () => {
    const c = buildCaption(slides, 'event');
    expect(c.startsWith('Meetup AWS\n\nVenha aprender.')).toBe(true);
    expect(c).toContain('📅 10/10 • 19h');
    expect(c).toContain('📍 Univali');
    expect(c).toContain('🎤 Ana (Dev): Serverless');
    expect(c).toContain('Garanta sua vaga!');
    expect(c.endsWith('#AWS #Meetup #Palestra')).toBe(true);
  });

  it('conta hashtags com acento', () => {
    expect(countHashtags('oi #Computação #AWS_Lambda #1')).toBe(3);
  });
});
