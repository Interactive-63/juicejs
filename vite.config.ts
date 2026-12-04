// Vite configuration: serves the playground in development and builds the library entries for release.
import { defineConfig } from 'vite'

const DEV_PORT = 5173

export default defineConfig(({ command }) =>
  command === 'serve'
    ? {
        root: 'playground',
        // The playground imports the library straight from src, which sits outside its root.
        server: { port: DEV_PORT, strictPort: true, fs: { allow: ['..'] } },
      }
    : {
        build: {
          lib: {
            entry: { index: 'src/index.ts', motion: 'src/motion/index.ts' },
            formats: ['es'],
          },
        },
      },
)
