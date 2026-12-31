// Astro's settings for the docs site: a static site that runs on the library's own source, one folder up.
import { defineConfig } from 'astro/config'
import { libraryBuilds } from './library-builds.mjs'
import { policy } from './policy.mjs'

const PORT = 4363

export default defineConfig({
  site: 'https://juice.i63.app',
  server: { port: PORT },
  // Its bar would sit over the crate's own words and line.
  devToolbar: { enabled: false },
  integrations: [policy()],
  vite: { plugins: [libraryBuilds()], server: { strictPort: true, fs: { allow: ['..'] } }, preview: { strictPort: true } },
})
