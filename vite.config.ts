// Vite configuration: serves the playground in development and builds the library entries for release.
import { defineConfig } from 'vite'

const DEV_PORT = 5173
// Code shared between entries goes to one file per piece, with a fixed name, so each size line can count it
// once and leave it out everywhere else.
const CHUNKS: [RegExp, string][] = [
  [/[\\/]src[\\/]core[\\/]/, 'core'],
  [/[\\/]src[\\/]motion[\\/]solve\.ts$/, 'solve'],
  [/[\\/]src[\\/]motion[\\/](spring|writer)\.ts$/, 'writer'],
  [/[\\/]src[\\/]feedback[\\/](blend|context|ease|limiter|params|bake[\\/]spring)\.ts$/, 'runtime'],
  [/[\\/]src[\\/]motion[\\/](attach|pointer|rect)\.ts$/, 'attach'],
  [/[\\/]src[\\/]motion[\\/](become|follow|morph|open|smooth|travel)\.ts$/, 'motion-juices'],
]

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
            entry: {
              index: 'src/index.ts',
              motion: 'src/motion/index.ts',
              feedback: 'src/feedback/index.ts',
              dom: 'src/dom/index.ts',
              intent: 'src/intent/index.ts',
            },
            formats: ['es'],
          },
          rolldownOptions: {
            output: {
              chunkFileNames: '[name].js',
              // Earlier pieces take priority, so a piece keeps the shared code it depends on out of its own file.
              codeSplitting: { groups: CHUNKS.map(([test, name], i) => ({ name, test, priority: CHUNKS.length - i })) },
            },
          },
        },
      },
)
