import { describe, it, expect } from 'vitest';
import { eventDate, eventHasTime, isPastEvent, pickDefaultEvent, summary, withProfile } from './siteEvents';

describe('datas dos eventos do site', () => {
  it('corrige o formato antigo (meia-noite UTC) para o dia certo', () => {
    const d = eventDate('2026-08-31T00:00:00+00:00');
    expect([d.getFullYear(), d.getMonth() + 1, d.getDate()]).toEqual([2026, 8, 31]);
  });

  it('meia-noite local = sem horário; outro horário = com horário', () => {
    const local = new Date(2026, 9, 15).toISOString();
    expect(eventHasTime(local)).toBe(false);
    expect(eventHasTime(new Date(2026, 9, 15, 19, 0).toISOString())).toBe(true);
  });

  it('evento sem horário só passa no fim do dia', () => {
    const iso = new Date(2026, 9, 15).toISOString();
    expect(isPastEvent(iso, new Date(2026, 9, 15, 20, 0))).toBe(false);
    expect(isPastEvent(iso, new Date(2026, 9, 16, 0, 1))).toBe(true);
  });

  it('resume a descrição sem cortar palavra', () => {
    expect(summary('curto')).toBe('curto');
    const long = 'palavra '.repeat(60);
    const out = summary(long, 50);
    expect(out.endsWith('…')).toBe(true);
    expect(out.length).toBeLessThanOrEqual(51);
  });
});

describe('formatos de data', () => {
  it('capa da apresentação: "12 NOV 2026"', async () => {
    const { shortDate } = await import('./siteEvents');
    expect(shortDate(new Date(2026, 10, 12, 19).toISOString())).toBe('12 NOV 2026');
  });
});

describe('withProfile (palestrante vinculado a uma conta)', () => {
  const profiles = new Map([['u1', { id: 'u1', full_name: 'Ana Souza', headline: 'Arquiteta de Soluções', avatar_url: 'https://x/a.webp', linkedin: null }]]);
  it('usa os dados atuais do perfil e mantém o tema do evento', () => {
    const sp = withProfile({ profile_id: 'u1', name: 'Ana', role: 'antigo', topic: 'Serverless', linkedin: 'https://l/ana' }, profiles);
    expect(sp).toMatchObject({ name: 'Ana Souza', role: 'Arquiteta de Soluções', photo: 'https://x/a.webp', topic: 'Serverless', linkedin: 'https://l/ana' });
  });
  it('sem vínculo ou perfil não encontrado, fica como foi digitado', () => {
    expect(withProfile({ name: 'Bruno' }, profiles)).toEqual({ name: 'Bruno' });
    expect(withProfile({ profile_id: 'x', name: 'Carla' }, profiles)).toEqual({ profile_id: 'x', name: 'Carla' });
  });
});

describe('pickDefaultEvent (evento que preenche um projeto novo)', () => {
  const now = new Date('2026-10-01T12:00:00-03:00');
  const ev = (id, date) => ({ id, date });
  it('escolhe o próximo evento, mesmo com vários futuros fora de ordem', () => {
    const list = [ev('dez', '2026-12-05T12:00:00Z'), ev('out', '2026-10-10T22:00:00Z'), ev('set', '2026-09-05T22:00:00Z'), ev('nov', '2026-11-12T22:00:00Z')];
    expect(pickDefaultEvent(list, now).id).toBe('out');
  });
  it('sem evento futuro, fica com o que aconteceu por último', () => {
    expect(pickDefaultEvent([ev('ago', '2026-08-31T22:00:00Z'), ev('set', '2026-09-05T22:00:00Z')], now).id).toBe('set');
  });
  it('evento de hoje sem horário ainda conta como próximo', () => {
    expect(pickDefaultEvent([ev('hoje', '2026-10-01T03:00:00Z'), ev('set', '2026-09-05T22:00:00Z')], now).id).toBe('hoje');
  });
  it('sem eventos, nada', () => {
    expect(pickDefaultEvent([], now)).toBeNull();
    expect(pickDefaultEvent(null, now)).toBeNull();
  });
});
