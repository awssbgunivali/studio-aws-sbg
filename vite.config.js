import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'
import tailwindcss from '@tailwindcss/vite'

// https://vite.dev/config/
export default defineConfig({
  plugins: [react(), tailwindcss()],
  test: {
    environment: 'jsdom',
    // O app exige o Supabase configurado; nos testes uma URL de mentira basta para montar os endereços do bucket de marca
    env: { VITE_SUPABASE_URL: 'https://teste.supabase.co' },
  },
})
