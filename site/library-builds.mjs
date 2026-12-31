// A Vite plugin that builds the library from its source for the docs: the one script inside the page the examples run
// in, and how much the script tag's file weighs. The site never depends on a build made earlier.
import { gzipSync } from 'node:zlib'
import { fileURLToPath } from 'node:url'
import { build } from 'vite'

const at = (path) => fileURLToPath(new URL(path, import.meta.url))
const KB = 1000

// One classic script with everything in it, and the files it was made from.
async function script(entry, mode) {
  const [{ output }] = await build({
    configFile: false,
    root: at('.'),
    mode,
    logLevel: 'warn',
    define: { 'process.env.NODE_ENV': JSON.stringify(mode) },
    build: { write: false, lib: { entry: at(entry), formats: ['iife'], name: 'juicejs', fileName: () => 'script.js' } },
  })
  return { code: output[0].code, files: output[0].moduleIds }
}

// What each module holds: the script an example's page runs, or the size of juice.js in KB, gzipped.
const MODULES = {
  'virtual:juice/play': async () => script('./src/play/main.ts', 'development'),
  'virtual:juice/size': async () => {
    const { code, files } = await script('../src/entries/script.ts', 'production')
    return { code: Math.round(gzipSync(code).length / KB), files }
  },
}

/** The plugin, for Astro's list of them. */
export const libraryBuilds = () => ({
  name: 'juice-library-builds',
  resolveId: (id) => (id in MODULES ? `\0${id}` : undefined),
  async load(id) {
    const make = MODULES[id.slice(1)]
    if (!id.startsWith('\0') || !make) return
    const { code, files } = await make()
    // While developing, a change to the library or the runner makes it again
    for (const file of files) if (!file.startsWith('\0')) this.addWatchFile(file.split('?')[0])
    return `export default ${JSON.stringify(code)}`
  },
})
