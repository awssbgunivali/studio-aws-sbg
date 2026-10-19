import { describe, expect, it } from 'vitest';
import { fromLocalInput, isHttpUrl, linkKind, linkStatus, moveGroup, moveWithinGroup, orderByGroups, publicView, toLocalInput } from './links';

const NOW = Date.parse('2026-10-01T22:00:00Z');
const at = (min) => new Date(NOW + min * 60_000).toISOString();

describe('linkStatus', () => {
  it('desligado vence qualquer horário', () => {
    expect(linkStatus({ enabled: false, starts_at: at(-10) }, NOW)).toBe('off');
  });
  it('agendado antes de abrir, no ar depois', () => {
    expect(linkStatus({ enabled: true, starts_at: at(5) }, NOW)).toBe('scheduled');
    expect(linkStatus({ enabled: true, starts_at: at(-5) }, NOW)).toBe('live');
    expect(linkStatus({ enabled: true }, NOW)).toBe('live');
  });
  it('encerrado depois do "some em"', () => {
    expect(linkStatus({ enabled: true, starts_at: at(-60), ends_at: at(-1) }, NOW)).toBe('ended');
    expect(linkStatus({ enabled: true, ends_at: at(1) }, NOW)).toBe('live');
  });
});

describe('datetime-local', () => {
  it('ida e volta preserva o instante (sem segundos)', () => {
    const iso = '2026-10-01T22:30:00.000Z';
    expect(fromLocalInput(toLocalInput(iso))).toBe(iso);
  });
  it('vazio vira null', () => {
    expect(fromLocalInput('')).toBeNull();
    expect(toLocalInput(null)).toBe('');
  });
});

describe('isHttpUrl', () => {
  it('aceita só http(s)', () => {
    expect(isHttpUrl('https://forms.gle/abc')).toBe(true);
    expect(isHttpUrl('javascript:alert(1)')).toBe(false);
    expect(isHttpUrl('forms.gle/abc')).toBe(false);
  });
});

describe('publicView (mesma regra do get_public_links)', () => {
  const rows = [
    { id: 'live', enabled: true },
    { id: 'off', enabled: false },
    { id: 'soon', enabled: true, countdown: true, starts_at: at(10) },
    { id: 'hidden', enabled: true, countdown: false, starts_at: at(10) },
    { id: 'ended', enabled: true, ends_at: at(-1) },
  ];
  it('filtra e marca o que já abriu', () => {
    expect(publicView(rows, NOW).map((l) => [l.id, l.live])).toEqual([['live', true], ['soon', false]]);
  });
  it('no horário de abertura, o oculto aparece', () => {
    expect(publicView(rows, NOW + 11 * 60_000).map((l) => l.id)).toEqual(['live', 'soon', 'hidden']);
  });
});

describe('linkKind', () => {
  it('reconhece formulários e redes', () => {
    expect(linkKind('https://forms.gle/x')).toBe('form');
    expect(linkKind('https://docs.google.com/forms/d/1')).toBe('form');
    expect(linkKind('https://chat.whatsapp.com/x')).toBe('whatsapp');
    expect(linkKind('https://exemplo.com')).toBe('web');
  });
});

describe('ordem dos grupos', () => {
  const L = (id, group_label) => ({ id, group_label });
  // Intercalados de propósito: a página agrupa pela primeira aparição de cada grupo
  const links = [L('c1', 'Comunidade'), L('n1', 'Novidades'), L('c2', 'Comunidade'), L('s1', null), L('n2', ' Novidades ')];
  const ids = (list) => list.map((l) => l.id);

  it('orderByGroups junta cada grupo num bloco, na ordem da página', () => {
    expect(ids(orderByGroups(links))).toEqual(['c1', 'c2', 'n1', 'n2', 's1']);
  });

  it('moveGroup troca o grupo inteiro com o vizinho', () => {
    expect(ids(moveGroup(links, 'Novidades', -1))).toEqual(['n1', 'n2', 'c1', 'c2', 's1']);
    expect(ids(moveGroup(links, 'Novidades', 1))).toEqual(['c1', 'c2', 's1', 'n1', 'n2']);
    expect(ids(moveGroup(links, null, -1))).toEqual(['c1', 'c2', 's1', 'n1', 'n2']);
  });

  it('moveGroup nas pontas não muda nada', () => {
    expect(ids(moveGroup(links, 'Comunidade', -1))).toEqual(['c1', 'c2', 'n1', 'n2', 's1']);
    expect(ids(moveGroup(links, 'Inexistente', 1))).toEqual(['c1', 'c2', 'n1', 'n2', 's1']);
  });

  it('moveWithinGroup só mexe dentro do grupo', () => {
    expect(ids(moveWithinGroup(links, 'c2', -1))).toEqual(['c2', 'c1', 'n1', 'n2', 's1']);
    expect(ids(moveWithinGroup(links, 'n2', 1))).toEqual(['c1', 'c2', 'n1', 'n2', 's1']);
  });
});
