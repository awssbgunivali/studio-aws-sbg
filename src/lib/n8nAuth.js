import { supabase } from './supabase';

// Os webhooks do n8n (gerar carrossel, legenda, publicar) só atendem quem está logado no Studio: cada chamada leva o
// token de login do Supabase (JWT) no cabeçalho Authorization, e o n8n confere com o próprio Supabase se ele é válido
// e se a pessoa tem cargo no estúdio. Sem isso, qualquer um com o endereço poderia gastar a IA ou disparar publicações.

/** Cabeçalhos de uma chamada ao n8n: JSON + o token da sessão atual */
export async function n8nHeaders(extra = {}) {
  const { data } = (await supabase?.auth.getSession()) ?? { data: null };
  const token = data?.session?.access_token;
  return { 'Content-Type': 'application/json', ...(token ? { Authorization: `Bearer ${token}` } : {}), ...extra };
}

/** Mensagem amigável para as respostas de erro de acesso do n8n */
export const n8nAccessMessage = (status) => (status === 401 || status === 403 ? 'sua sessão expirou ou você não tem acesso: entre de novo no Studio' : null);
