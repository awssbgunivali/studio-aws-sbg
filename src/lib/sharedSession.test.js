// @vitest-environment jsdom
// @vitest-environment-options { "url": "https://studio.univali.test/" }
import { beforeAll, describe, expect, it, vi } from 'vitest';

let cookieStorage;
let storageKeyFor;
beforeAll(async () => {
  vi.stubEnv('VITE_AUTH_COOKIE_DOMAIN', 'univali.test');
  ({ cookieStorage, storageKeyFor } = await import('./sharedSession'));
});

const names = () => document.cookie.split('; ').filter(Boolean).map((c) => c.split('=')[0]);

describe('cookieStorage (login único site + Studio)', () => {
  it('usa a mesma chave do supabase-js para o projeto', () => {
    expect(storageKeyFor('https://abc123.supabase.co')).toBe('sb-abc123-auth-token');
  });

  it('divide uma sessão grande em pedaços e remonta igual', () => {
    const big = JSON.stringify({ access_token: 'x'.repeat(1500), user: { name: 'Ação "com" acentos ç', meta: 'y'.repeat(2000) } });
    cookieStorage.setItem('k', big);
    expect(names().filter((n) => n.startsWith('k.')).length).toBeGreaterThan(1);
    expect(cookieStorage.getItem('k')).toBe(big);
  });

  it('regravar uma sessão menor não deixa pedaços velhos', () => {
    cookieStorage.setItem('k', 'curta');
    expect(names().filter((n) => n.startsWith('k.'))).toEqual(['k.0']);
    expect(cookieStorage.getItem('k')).toBe('curta');
  });

  it('remover apaga tudo, inclusive a sessão antiga do localStorage', () => {
    localStorage.setItem('k', 'antiga');
    cookieStorage.removeItem('k');
    expect(cookieStorage.getItem('k')).toBeNull();
    expect(localStorage.getItem('k')).toBeNull();
  });

  it('quem já estava logado (sessão no localStorage) continua logado', () => {
    localStorage.setItem('old', '{"access_token":"a"}');
    expect(cookieStorage.getItem('old')).toBe('{"access_token":"a"}');
  });
});
