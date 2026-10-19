import { supabase } from './supabase';
import { gid } from './group';

// Tokens pessoais para o Claude usar o Studio (servidor MCP: código em src/mcp, publicado como a função "studio-mcp" do repositório supabase-aws-sbg).
// Cada token vale para UM grupo (o grupo em uso quando foi gerado).
// O token é gerado aqui no navegador e aparece uma vez só; o banco guarda apenas o hash SHA-256
// (tabela studio_mcp_tokens, migration 20261110000000_studio.sql no repositório supabase-aws-sbg).

const SUPABASE_URL = (import.meta.env.VITE_SUPABASE_URL || '').replace(/\/$/, '');
/** Endereço do servidor MCP (a Edge Function); VITE_MCP_URL troca, se a função estiver em outro lugar */
export const MCP_URL = (import.meta.env.VITE_MCP_URL || (SUPABASE_URL ? `${SUPABASE_URL}/functions/v1/studio-mcp` : '')).replace(/\/$/, '');

/** Abre o diálogo "Conectar ao Claude" de qualquer lugar (o menu da conta fecha ao clicar; o diálogo fica no App) */
export const openClaudeConnect = () => window.dispatchEvent(new CustomEvent('studio:claude-connect'));

let tokensOk = null;
export const tokensAvailable = () => tokensOk !== false;
const missingTable = (err) => /studio_mcp_tokens/i.test(err?.message || '') || err?.code === '42P01' || err?.code === 'PGRST205';

/** Mesmo hash do servidor (server.js > hashToken) */
export async function hashToken(token) {
  const bytes = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(token));
  return [...new Uint8Array(bytes)].map((b) => b.toString(16).padStart(2, '0')).join('');
}

/** "sbg_" + 32 bytes aleatórios em base64url */
export function newToken() {
  const bytes = crypto.getRandomValues(new Uint8Array(32));
  return `sbg_${btoa(String.fromCharCode(...bytes)).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '')}`;
}

/** Endereço para o conector do claude.ai (o token vai na URL, porque lá não dá para mandar cabeçalho) */
export const connectorUrl = (token) => `${MCP_URL}?token=${encodeURIComponent(token)}`;

/** Comando para o Claude Code (o token vai no cabeçalho) */
export const claudeCodeCommand = (token) => `claude mcp add --transport http estudio-sbg ${MCP_URL} --header "Authorization: Bearer ${token}"`;

export async function listTokens() {
  const { data, error } = await supabase.from('studio_mcp_tokens').select('id, name, created_at, last_used_at, revoked_at').eq('group_id', gid()).order('created_at', { ascending: false });
  if (error) {
    if (missingTable(error)) { tokensOk = false; return []; }
    throw error;
  }
  tokensOk = true;
  return data ?? [];
}

/** Cria o token e devolve { row, token } (o token em si não fica salvo em lugar nenhum) */
export async function createToken(name) {
  const token = newToken();
  const { data, error } = await supabase
    .from('studio_mcp_tokens')
    .insert({ group_id: gid(), name: (name || '').trim().slice(0, 60) || 'Claude', token_hash: await hashToken(token) })
    .select('id, name, created_at, last_used_at, revoked_at')
    .single();
  if (error) throw error;
  return { row: data, token };
}

export async function revokeToken(id) {
  const { error } = await supabase.from('studio_mcp_tokens').update({ revoked_at: new Date().toISOString() }).eq('id', id);
  if (error) throw error;
}
