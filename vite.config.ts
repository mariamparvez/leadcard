import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'
import { viteSingleFile } from 'vite-plugin-singlefile'

// SINGLE=1 builds one self-contained HTML file for previews.
// BASE=/leadcard/ for GitHub Pages (https://<user>.github.io/leadcard/).
export default defineConfig({
  base: process.env.BASE ?? '/',
  plugins: [react(), ...(process.env.SINGLE ? [viteSingleFile()] : [])],
})
