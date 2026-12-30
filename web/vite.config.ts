import tailwindcss from '@tailwindcss/vite'
import react from '@vitejs/plugin-react'
import { defineConfig } from 'vite'

// https://vite.dev/config/
export default defineConfig({
  plugins: [react(), tailwindcss()],
  // Three.js alone is about 600 kB. It loads after the title screen, so a bigger limit is fine here.
  build: { chunkSizeWarningLimit: 900 },
})
