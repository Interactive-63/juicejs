// Gzipped size budgets, one entry per built file. Measured as a production consumer bundles it.

// Development warnings sit behind this flag, so the measurement strips them as a production build does.
const production = (config) => ({
  ...config,
  transform: { ...config.transform, define: { 'process.env.NODE_ENV': '"production"' } },
})

// The core is shared by every layer and has its own line, so a layer is measured without it.
const CORE_CHUNK = /[\\/]core\.js$/
const withoutCore = (config) => ({ ...production(config), external: [CORE_CHUNK] })

export default [
  { name: 'Core', path: 'dist/core.js', limit: '1061 B', gzip: true, modifyRolldownConfig: production },
  { name: 'Motion', path: 'dist/motion.js', limit: '1678 B', gzip: true, modifyRolldownConfig: withoutCore },
]
