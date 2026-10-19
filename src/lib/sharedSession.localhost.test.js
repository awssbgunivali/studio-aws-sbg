// @vitest-environment jsdom
// @vitest-environment-options { "url": "http://localhost:5173/" }
import { beforeAll, describe, expect, it, vi } from 'vitest';

let cookieStorage;
beforeAll(async () => {
  // O .env de produção (domínio de cookie do site) rodando em localhost
  vi.stubEnv('VITE_AUTH_COOKIE_DOMAIN', 'univali.awssbg.com.br');
  ({ cookieStorage } = await import('./sharedSession'));
});

describe('login rodando em localhost com o domínio de produção no .env', () => {
  it('a sessão é salva e lida (o navegador recusaria um cookie com o domínio de produção)', () => {
    const session = JSON.stringify({ access_token: 'x'.repeat(2500), user: { id: 'u1' } });
    cookieStorage.setItem('sb-teste-auth-token', session);
    expect(cookieStorage.getItem('sb-teste-auth-token')).toBe(session);
  });

  it('sair apaga a sessão', () => {
    cookieStorage.setItem('sb-teste-auth-token', 'abc');
    cookieStorage.removeItem('sb-teste-auth-token');
    expect(cookieStorage.getItem('sb-teste-auth-token')).toBeNull();
  });
});
