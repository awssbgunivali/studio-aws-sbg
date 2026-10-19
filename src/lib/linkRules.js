// Regras dos links (endereço válido e situação do link num instante), sem nada do navegador nem do Supabase: o editor de
// links usa pelo links.js, e o servidor MCP (src/mcp) também, para o Claude criar e editar links com as mesmas regras.

/** Mesma checagem do banco (is_http_url): http(s), sem espaços, até 500 caracteres */
export function isHttpUrl(value) {
  return /^https?:\/\/[^\s<>"]+$/i.test(value?.trim() ?? '') && value.trim().length <= 500;
}

/**
 * Situação do link agora:
 *  off       desligado manualmente
 *  ended     já passou do "some em"
 *  scheduled ligado, mas ainda antes do "aparece em" (com contagem: travado; sem: oculto)
 *  live      no ar
 */
export function linkStatus(link, now = Date.now()) {
  if (!link.enabled) return 'off';
  if (link.ends_at && Date.parse(link.ends_at) <= now) return 'ended';
  if (link.starts_at && Date.parse(link.starts_at) > now) return 'scheduled';
  return 'live';
}
