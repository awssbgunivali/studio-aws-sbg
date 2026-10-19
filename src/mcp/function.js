// Ponto de entrada da Edge Function "studio-mcp" (repositório supabase-aws-sbg). `npm run build:mcp` empacota
// este arquivo, com tudo o que ele importa (o servidor MCP e as regras de projeto, tarefas e links do Studio), num
// arquivo só: supabase/functions/studio-mcp/studioMcp.js do repositório do Supabase. O index.ts de lá só liga ao banco.
import * as project from './project';

export { project };
export { createMcpHandler, supabaseRepo } from './server/server.js';
