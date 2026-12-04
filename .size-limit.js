// Gzipped size budgets, one entry per built file. Measured as a production consumer bundles it.

// Development warnings sit behind this flag, so the measurement strips them as a production build does.
const production = (config) => ({
  ...config,
  transform: { ...config.transform, define: { 'process.env.NODE_ENV': '"production"' } },
})

export default [
  { name: 'Motion', path: 'dist/motion.js', limit: '2 kB', gzip: true, modifyRolldownConfig: production },
]
