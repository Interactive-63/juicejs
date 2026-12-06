// Vite configuration: serves the playground in development and builds the library entries for release.
import { defineConfig } from 'vite'

const DEV_PORT = 5173
const CORE_SOURCE = /[\\/]src[\\/]core[\\/]/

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
            entry: { index: 'src/index.ts', motion: 'src/motion/index.ts', feedback: 'src/feedback/index.ts' },
            formats: ['es'],
          },
          rolldownOptions: {
            output: {
              // The core is one file with a fixed name, shared by every layer and budgeted on its own.
              chunkFileNames: '[name].js',
              manualChunks: (id) => (CORE_SOURCE.test(id) ? 'core' : undefined),
            },
          },
        },
      },
)
