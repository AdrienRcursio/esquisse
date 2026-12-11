import react from '@vitejs/plugin-react'
import { defineConfig } from 'vite'
import { viteSingleFile } from 'vite-plugin-singlefile'

export default defineConfig({
  base: './',
  plugins: [react(), viteSingleFile()],
  // Notices des bibliothèques incluses dans le fichier (exigées par leurs licences).
  build: { license: { fileName: 'licenses.md' } },
})
