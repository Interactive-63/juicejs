// Vite configuration: serves the playground in development and builds the library entries for release.
import { defineConfig } from 'vite'

const DEV_PORT = 5173
// Code shared between entries goes to one file per piece, with a fixed name, so each size line can count it
// once and leave it out everywhere else.
const CHUNKS: [RegExp, string][] = [
  [/[\\/]src[\\/]core[\\/]/, 'core'],
  [/[\\/]src[\\/]motion[\\/]solve\.ts$/, 'solve'],
  [/[\\/]src[\\/]motion[\\/](spring|writer)\.ts$/, 'writer'],
  [/[\\/]src[\\/]feedback[\\/](blend|context|ease|limiter|params|range|bake[\\/]spring)\.ts$/, 'runtime'],
  [/[\\/]src[\\/]motion[\\/](attach|pointer|rect)\.ts$/, 'attach'],
  [/[\\/]src[\\/]motion[\\/](become|follow|morph|open|smooth|travel)\.ts$/, 'motion-juices'],
  [/[\\/]src[\\/]intent[\\/]reorder\.ts$/, 'reorder'],
  [/[\\/]src[\\/]feedback[\\/](juices[\\/]transform[\\/]|pulse\.ts$|point\.ts$|bake[\\/]noise\.ts$)/, 'transform'],
  [/[\\/]src[\\/]feedback[\\/]juices[\\/]appearance[\\/]/, 'appearance'],
  [/[\\/]src[\\/]feedback[\\/](juices[\\/]screen[\\/]|overlay\.ts$)/, 'screen'],
  [/[\\/]src[\\/]feedback[\\/](juices[\\/]time[\\/]|realtime\.ts$)/, 'time'],
  [/[\\/]src[\\/]feedback[\\/](juices[\\/]audio[\\/]|audio\.ts$)/, 'audio'],
  [/[\\/]src[\\/]feedback[\\/]juices[\\/]haptics[\\/]/, 'haptics'],
  [/[\\/]src[\\/]feedback[\\/]juices[\\/]particles[\\/]/, 'particles'],
  [/[\\/]src[\\/]feedback[\\/](juices[\\/]text[\\/]|text\.ts$)/, 'text'],
  [/[\\/]src[\\/]feedback[\\/]juices[\\/]flow[\\/]/, 'flow'],
  [/[\\/]src[\\/]feedback[\\/]blends\.ts$/, 'blends'],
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
              box: 'src/box/index.ts',
              dev: 'src/dev/index.ts',
            },
            formats: ['es'],
          },
          rolldownOptions: {
            // A piece holding only its own files may import from an entry, which then exports a little more.
            preserveEntrySignatures: 'allow-extension',
            output: {
              chunkFileNames: '[name].js',
              // Earlier pieces take priority, so a piece keeps the shared code it depends on out of its own file.
              // A piece holds only its own files: what it imports stays where it would be counted otherwise, so
              // reorder's file leaves out drag's gesture, which Intent's line counts.
              codeSplitting: {
                groups: CHUNKS.map(([test, name], i) => ({ name, test, priority: CHUNKS.length - i })),
                includeDependenciesRecursively: false,
              },
            },
          },
        },
      },
)
