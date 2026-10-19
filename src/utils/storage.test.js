import { describe, it, expect, beforeEach } from 'vitest';
import { loadState, saveState, clearStoredState } from './storage';

describe('storage', () => {
  beforeEach(() => {
    localStorage.clear();
  });

  it('retorna null quando não há projeto salvo', () => {
    expect(loadState()).toBeNull();
  });

  it('salva e recupera um estado válido', () => {
    const state = { slides: [{ id: '1' }] };
    expect(saveState(state)).toBe(true);
    expect(loadState()).toEqual(state);
  });

  it('trata JSON inválido como ausência de projeto salvo', () => {
    localStorage.setItem('eventBuilderHub_react_v1', '{not json');
    expect(loadState()).toBeNull();
  });

  it('trata slides vazio ou ausente como ausência de projeto salvo', () => {
    localStorage.setItem('eventBuilderHub_react_v1', JSON.stringify({ slides: [] }));
    expect(loadState()).toBeNull();
    localStorage.setItem('eventBuilderHub_react_v1', JSON.stringify({}));
    expect(loadState()).toBeNull();
  });

  it('limpa o estado salvo', () => {
    saveState({ slides: [{ id: '1' }] });
    clearStoredState();
    expect(loadState()).toBeNull();
  });
});

describe('storage por usuário', () => {
  beforeEach(() => localStorage.clear());

  it('separa os projetos de cada pessoa', () => {
    saveState({ slides: [{ id: 'a' }] }, 'user-a');
    saveState({ slides: [{ id: 'b' }] }, 'user-b');
    expect(loadState('user-a').slides[0].id).toBe('a');
    expect(loadState('user-b').slides[0].id).toBe('b');
    clearStoredState('user-a');
    expect(loadState('user-a')).toBeNull();
    expect(loadState('user-b')).not.toBeNull();
  });

  it('só abre o projeto de antes do login quando pedido', () => {
    saveState({ slides: [{ id: 'old' }] });
    expect(loadState('user-a')).toBeNull();
    expect(loadState('user-a', { legacyFallback: true }).slides[0].id).toBe('old');
  });
});
