import { defineConfig, loadEnv } from 'vite'
import react from '@vitejs/plugin-react'
import tailwindcss from '@tailwindcss/vite'

// https://vite.dev/config/
export default defineConfig(({ mode }) => {
  // Ícones do Studio (favicon) ficam no bucket "brand" do Supabase, não no repositório
  const url = loadEnv(mode, process.cwd(), 'VITE_').VITE_SUPABASE_URL?.trim() ?? ''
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
