import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'
import tailwindcss from '@tailwindcss/vite'

// https://vite.dev/config/
export default defineConfig({
  // GitHub Pages: https://cmuratt.github.io/Tackla/
  base: '/Tackla/',
  plugins: [
    tailwindcss(),
    react(),
  ],
})
