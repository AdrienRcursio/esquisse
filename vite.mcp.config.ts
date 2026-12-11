// Construction du connecteur MCP : un seul fichier Node, mcp-dist/esquisse-mcp.mjs (dépendances incluses).
import { builtinModules } from 'node:module'
import { defineConfig } from 'vite'

export default defineConfig({
  build: {
    outDir: 'mcp-dist',
    emptyOutDir: true,
    // Notices des bibliothèques incluses dans le connecteur (exigées par leurs licences).
    license: { fileName: 'licenses.md' },
    target: 'node20',
    ssr: 'src/mcp/serveur.ts',
    rollupOptions: {
      external: [...builtinModules, ...builtinModules.map((m) => `node:${m}`)],
      output: { entryFileNames: 'esquisse-mcp.mjs', format: 'es' },
    },
  },
  ssr: { noExternal: true },
})
