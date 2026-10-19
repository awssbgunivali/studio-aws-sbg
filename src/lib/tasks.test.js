import { describe, expect, it } from 'vitest';
import { checkImage, dueState, formatDue, groupByStatus, nextMoves } from './tasks';

const targets = (status, leader) => nextMoves(status, leader).map(([s]) => s);

describe('nextMoves', () => {
  it('a equipe anda entre aguardando, em andamento e em aprovação', () => {
    expect(targets('todo', false)).toEqual(['doing']);
    expect(targets('doing', false)).toEqual(['review', 'todo']);
    expect(targets('review', false)).toEqual(['doing']);
  });
  it('só o líder aprova e reabre', () => {
    expect(targets('review', false)).not.toContain('done');
    expect(targets('review', true)).toEqual(['done', 'doing']);
    expect(targets('done', false)).toEqual([]);
    expect(targets('done', true)).toEqual(['doing']);
  });
});

describe('groupByStatus', () => {
  it('separa por situação: prioridade alta primeiro, depois o prazo mais perto', () => {
    const g = groupByStatus([
      { id: 'a', status: 'todo', priority: 'medium', updated_at: '2026-10-03T10:00:00Z' },
      { id: 'b', status: 'todo', priority: 'medium', due_date: '2026-10-12', updated_at: '2026-10-01T10:00:00Z' },
      { id: 'c', status: 'todo', priority: 'high', updated_at: '2026-10-01T10:00:00Z' },
      { id: 'd', status: 'todo', priority: 'low', due_date: '2026-10-11', updated_at: '2026-10-05T10:00:00Z' },
      { id: 'e', status: 'done', priority: 'low', updated_at: '2026-10-02T10:00:00Z' },
      { id: 'f', status: 'done', priority: 'high', updated_at: '2026-10-01T10:00:00Z' },
    ]);
    expect(Object.keys(g)).toEqual(['todo', 'doing', 'review', 'done']);
    expect(g.todo.map((t) => t.id)).toEqual(['c', 'b', 'a', 'd']);
    expect(g.doing).toEqual([]);
    // Finalizadas: só as mais recentes primeiro
    expect(g.done.map((t) => t.id)).toEqual(['e', 'f']);
  });
});

describe('dueState', () => {
  const today = '2026-10-10';
  it('vencido, hoje, em breve ou nada', () => {
    expect(dueState({ status: 'doing', due_date: '2026-10-09' }, today)).toBe('late');
    expect(dueState({ status: 'doing', due_date: '2026-10-10' }, today)).toBe('today');
    expect(dueState({ status: 'todo', due_date: '2026-10-12' }, today)).toBe('soon');
    expect(dueState({ status: 'todo', due_date: '2026-10-20' }, today)).toBeNull();
    expect(dueState({ status: 'todo' }, today)).toBeNull();
  });
  it('tarefa finalizada não fica atrasada', () => {
    expect(dueState({ status: 'done', due_date: '2026-01-01' }, today)).toBeNull();
  });
  it('mostra o ano só se não for o atual', () => {
    expect(formatDue('2026-10-12', today)).not.toMatch(/2026/);
    expect(formatDue('2027-01-05', today)).toMatch(/2027/);
  });
});

describe('checkImage', () => {
  it('aceita imagens até 10 MB', () => {
    expect(checkImage({ name: 'print.png', type: 'image/png', size: 1024 })).toBe('');
    expect(checkImage({ name: 'doc.pdf', type: 'application/pdf', size: 1024 })).toMatch(/não é/);
    expect(checkImage({ name: 'grande.jpg', type: 'image/jpeg', size: 11 * 1024 * 1024 })).toMatch(/10 MB/);
  });
});
