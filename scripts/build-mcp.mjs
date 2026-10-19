// Empacota o servidor MCP do Studio (src/mcp/function.js: o servidor, as ferramentas e as regras de projeto, tarefas e
// links do Studio) num arquivo só, para a Edge Function "studio-mcp" do repositório do Supabase, que centraliza o banco
// e as funções do site e do Studio:
//   ../supabase-aws-sbg/supabase/functions/studio-mcp/studioMcp.js
// MCP_OUT troca o destino (o CI usa uma pasta temporária só para conferir que empacota).
// Depois de mudar formatos, slides, estilos ou o MCP:  npm run build:mcp  e publique pelo repositório do Supabase.
import { existsSync } from 'node:fs';
import { dirname, resolve } from 'node:path';
import { build } from 'rolldown';

const out = resolve(process.env.MCP_OUT || '../supabase-aws-sbg/supabase/functions/studio-mcp/studioMcp.js');
if (!process.env.MCP_OUT && !existsSync(dirname(out))) {
  console.error(`Não achei ${dirname(out)}: clone o repositório supabase-aws-sbg ao lado deste (ou defina MCP_OUT).`);
  process.exit(1);
}
await build({
  input: 'src/mcp/function.js',
  platform: 'neutral',
  // brand.js lê a URL do Supabase do Vite; no servidor ela não é usada (só monta links de ícones)
  transform: { define: { 'import.meta.env.VITE_SUPABASE_URL': '""', 'import.meta.env': '{}' } },
  output: {
    file: out,
    format: 'esm',
    banner: '// GERADO pelo repositório do Studio (studio-aws-sbg): scripts/build-mcp.mjs a partir de src/mcp/function.js.\n// Não edite aqui: mude lá e rode `npm run build:mcp`.',
  },
  logLevel: 'warn',
});
console.log(`MCP: ${out} atualizado.`);
