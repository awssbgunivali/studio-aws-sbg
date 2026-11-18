import { defineConfig, loadEnv } from 'vite'
import react from '@vitejs/plugin-react'
import tailwindcss from '@tailwindcss/vite'


// Build da Cloudflare (WORKERS_CI/CF_PAGES) sem as chaves do Supabase gera um app mudo que "deploya com sucesso" mas não lista nada.
// Falha aqui para o erro aparecer no log do build. Defina as variáveis em Settings > Build > Variables and secrets.
function requireEnv(env) {
  if (!process.env.WORKERS_CI && !process.env.CF_PAGES) return
  const miss = ['VITE_SUPABASE_URL'].filter((k) => !env[k]?.trim())
  if (!env.VITE_SUPABASE_PUBLISHABLE_KEY?.trim() && !env.VITE_SUPABASE_ANON_KEY?.trim()) miss.push('VITE_SUPABASE_PUBLISHABLE_KEY')
  if (miss.length) throw new Error(`Faltam variáveis de build na Cloudflare: ${miss.join(', ')}`)
}

// https://vite.dev/config/
export default defineConfig(({ mode }) => {
  // Ícones do Studio (favicon) ficam no bucket "brand" do Supabase, não no repositório
  const env = loadEnv(mode, process.cwd(), 'VITE_')
  requireEnv(env)
  const url = env.VITE_SUPABASE_URL?.trim() ?? ''
  const brand = url ? `${url.replace(/\/$/, '')}/storage/v1/object/public/brand` : ''
  return {
  plugins: [react(), tailwindcss(), { name: 'brand-url', transformIndexHtml: (html) => html.replaceAll('__BRAND_URL__', brand) }],
  test: {
    environment: 'jsdom',
    // O app exige o Supabase configurado; nos testes uma URL de mentira basta para montar os endereços do bucket de marca
    env: { VITE_SUPABASE_URL: 'https://teste.supabase.co' },
  },
}
})
