// Gzipped size budgets, one entry per built file. Measured as a production consumer bundles it.

// Development warnings sit behind this flag, so the measurement strips them as a production build does.
const production = (config) => ({
  ...config,
  transform: { ...config.transform, define: { 'process.env.NODE_ENV': '"production"' } },
})

// The core is shared by every layer and has its own line, so a layer is measured without it.
const CORE_CHUNK = /[\\/]core\.js$/
const withoutCore = (config) => ({ ...production(config), external: [CORE_CHUNK] })
// The spring solver is shared with Motion and counted on Motion's line, so the runtime leaves it out too.
const SOLVE_CHUNK = /[\\/]solve\.js$/
const withoutShared = (config) => ({ ...production(config), external: [CORE_CHUNK, SOLVE_CHUNK] })

export default [
  { name: 'Core', path: 'dist/core.js', limit: '1772 B', gzip: true, modifyRolldownConfig: production },
  { name: 'Motion', path: 'dist/motion.js', limit: '1678 B', gzip: true, modifyRolldownConfig: withoutCore },
  { name: 'Feedback runtime', path: 'dist/index.js', limit: '2635 B', gzip: true, modifyRolldownConfig: withoutShared },
  { name: 'Transform juices', path: 'dist/feedback.js', limit: '1148 B', gzip: true, modifyRolldownConfig: withoutCore },
]
