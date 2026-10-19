// Login único entre o site e o Studio. Mesmo arquivo em site-aws-sbg/src/lib/sharedSession.ts.
//
// O Supabase guarda a sessão no localStorage, que é separado por domínio: logar no site não
// logava no Studio. Com VITE_AUTH_COOKIE_DOMAIN (ex.: grupo.exemplo.org), a sessão vai para
// um cookie visível no domínio e em todos os subdomínios dele, então os dois apps (ex.:
// grupo.exemplo.org e studio.grupo.exemplo.org) compartilham o mesmo login e o mesmo
// "Sair". Sem a variável, nada muda (localStorage, como antes).
//
// Use o domínio MAIS específico que cobre os dois apps: qualquer site nesse domínio consegue ler
// o cookie. Não use um domínio compartilhado com sites de terceiros.

export const COOKIE_DOMAIN = (import.meta.env.VITE_AUTH_COOKIE_DOMAIN || '').trim().replace(/^\./, '');

// Cookies passam de ~4 KB e a sessão (com os dados do usuário) é maior: vai em pedaços
const CHUNK = 1200;
const MAX_AGE = 60 * 60 * 24 * 400;

/** Mesma chave nos dois apps, para os dois lerem o mesmo cookie */
export const storageKeyFor = (url) => {
  try {
    return `sb-${new URL(url).hostname.split('.')[0]}-auth-token`;
  } catch {
    return 'sb-auth-token';
  }
};

const escapeRe = (s) => s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');

function readCookie(name) {
  const m = document.cookie.match(new RegExp(`(?:^|; )${escapeRe(name)}=([^;]*)`));
  return m ? decodeURIComponent(m[1]) : null;
}

/**
 * Atributo domain só quando a página está dentro do domínio configurado. Fora dele (ex.: rodando
 * em localhost com o .env de produção) o navegador RECUSA o cookie e a sessão nunca seria salva,
 * então grava sem domain (cookie do próprio host: no localhost vale para todas as portas, e os dois
 * apps também compartilham o login por lá).
 */
function domainAttr() {
  const host = window.location.hostname;
  const inDomain = host === COOKIE_DOMAIN || host.endsWith(`.${COOKIE_DOMAIN}`);
  const bareHost = host === 'localhost' || /^[\d.]+$/.test(host) || host.includes(':');
  return inDomain && !bareHost ? `; domain=${COOKIE_DOMAIN}` : '';
}

function writeCookie(name, value, maxAge = MAX_AGE) {
  const secure = window.location.protocol === 'https:' ? '; secure' : '';
  document.cookie = `${name}=${encodeURIComponent(value)}; path=/${domainAttr()}; max-age=${maxAge}; samesite=lax${secure}`;
}

function safeLocal(fn) {
  try {
    return fn(window.localStorage);
  } catch {
    return null;
  }
}

/** Storage para o `auth.storage` do supabase-js */
export const cookieStorage = {
  getItem(key) {
    let value = '';
    for (let i = 0; ; i++) {
      const part = readCookie(`${key}.${i}`);
      if (part === null) break;
      value += part;
    }
    if (value) return value;
    // Quem já estava logado antes (sessão no localStorage) continua logado: o Supabase regrava
    // a sessão no cookie na próxima renovação
    return safeLocal((ls) => ls.getItem(key));
  },
  setItem(key, value) {
    cookieStorage.removeItem(key);
    for (let i = 0; i * CHUNK < value.length; i++) writeCookie(`${key}.${i}`, value.slice(i * CHUNK, (i + 1) * CHUNK));
  },
  removeItem(key) {
    for (let i = 0; readCookie(`${key}.${i}`) !== null; i++) writeCookie(`${key}.${i}`, '', 0);
    safeLocal((ls) => ls.removeItem(key));
  },
};

/** Opções de auth do createClient: cookie compartilhado quando configurado */
export function authOptions(url) {
  return COOKIE_DOMAIN ? { storage: cookieStorage, storageKey: storageKeyFor(url) } : {};
}

/**
 * Quando a pessoa volta para a aba, confere se o login mudou no outro app (entrou, saiu ou o
 * token foi renovado) e atualiza este sem recarregar a página.
 */
export function keepSessionInSync(client, url) {
  if (!COOKIE_DOMAIN || !client) return;
  const key = storageKeyFor(url);
  let current = null;
  client.auth.onAuthStateChange((_event, session) => { current = session?.access_token ?? null; });

  const check = async () => {
    if (document.visibilityState !== 'visible') return;
    let stored = null;
    try {
      const raw = cookieStorage.getItem(key);
      stored = raw ? JSON.parse(raw) : null;
    } catch {
      stored = null;
    }
    const token = stored?.access_token ?? null;
    if (token === current) return;
    if (token && stored.refresh_token) await client.auth.setSession({ access_token: token, refresh_token: stored.refresh_token });
    else if (!token && current) await client.auth.signOut({ scope: 'local' });
  };
  document.addEventListener('visibilitychange', check);
  window.addEventListener('focus', check);
}
