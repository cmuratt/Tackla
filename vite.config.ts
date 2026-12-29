import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'
import tailwindcss from '@tailwindcss/vite'

// https://vite.dev/config/
export default defineConfig({
  // GitHub Pages: https://cmuratt.github.io/Tackla/
  base: '/Tackla/',
  // Yapay zekâ araçlarının worker'ları modül olarak yüklenir
  worker: { format: 'es' },
  optimizeDeps: { exclude: ['onnxruntime-web'] },
  plugins: [
    tailwindcss(),
    react(),
  ],
})
