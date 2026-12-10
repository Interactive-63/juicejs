// Vite configuration for the one-script build. `--mode development` builds the copy for pages still being made,
// which keeps the development warnings and checks the page.
import { defineConfig } from 'vite'

export default defineConfig(({ mode }) => {
  const development = mode == 'development'
  return {
    define: { 'process.env.NODE_ENV': JSON.stringify(mode) },
    build: {
      // The library's own files are already in the folder.
      emptyOutDir: false,
      lib: {
        entry: development ? 'src/entries/script-dev.ts' : 'src/entries/script.ts',
        formats: ['iife'],
        name: 'juicejs',
        fileName: () => (development ? 'juice.dev.js' : 'juice.js'),
      },
    },
  }
})
