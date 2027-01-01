// Gzipped size budgets, one entry per built file. Measured as a production consumer bundles it.

// Development warnings sit behind this flag, so the measurement strips them as a production build does.
const production = (config) => ({
  ...config,
  transform: { ...config.transform, define: { 'process.env.NODE_ENV': '"production"' } },
})

// Shared code is counted once, on one line, and left out of every other. The build puts each shared piece in
// its own file: the core (its own line), the spring solver and the writer (Motion's line), the blend runtime
// (the runtime's line), the attach API, attach() with the shared pointer and resting boxes (its own line), the
// Motion juices (their own line), the transform juices with the shapes and the pointer position every fired juice
// shares (their own line), and sounds() and preload() with the audio juices (Audio's line, so a page with no sound
// pays nothing for them). The @interactive-63/juicejs/feedback entry itself only re-exports the groups. The flow juices and the named
// blends have a file each, and Juice Box (dist/box.js) is counted without the core.
const chunk = (name) => new RegExp(`[\\\\/]${name}\\.js$`)
const CORE = chunk('core')
const MOTION = [chunk('solve'), chunk('writer')]
const ATTACH = chunk('attach')
const MOTION_JUICES = chunk('motion-juices')
const INTENT = chunk('intent')
const REORDER = chunk('reorder')
const RUNTIME = chunk('runtime')
const TRANSFORM = chunk('transform')
const AUDIO = chunk('audio')
const without = (...external) => (config) => ({ ...production(config), external: external.flat() })

export default [
  { name: 'Core', path: 'dist/core.js', limit: '1772 B', gzip: true, modifyRolldownConfig: production },
  { name: 'Motion', path: 'dist/motion.js', limit: '1804 B', gzip: true, modifyRolldownConfig: without(CORE, MOTION_JUICES, ATTACH) },
  {
    name: 'Feedback runtime',
    path: 'dist/index.js',
    limit: '2868 B',
    gzip: true,
    modifyRolldownConfig: without(CORE, MOTION, ATTACH, AUDIO),
  },
  { name: 'Transform juices', path: 'dist/transform.js', limit: '1267 B', gzip: true, modifyRolldownConfig: without(CORE) },
  { name: 'Binder', path: 'dist/dom.js', limit: '3101 B', gzip: true, modifyRolldownConfig: without(CORE, MOTION, chunk('runtime'), ATTACH) },
  { name: 'Attach API', path: 'dist/attach.js', limit: '1111 B', gzip: true, modifyRolldownConfig: without(CORE, MOTION) },
  { name: 'Intent', path: 'dist/intent.js', limit: '7500 B', gzip: true, modifyRolldownConfig: without(CORE, MOTION, ATTACH, MOTION_JUICES, REORDER) },
  { name: 'Motion juices', path: 'dist/motion-juices.js', limit: '4853 B', gzip: true, modifyRolldownConfig: without(CORE, MOTION, ATTACH) },
  { name: 'Reorder', path: 'dist/reorder.js', limit: '2426 B', gzip: true, modifyRolldownConfig: without(CORE, MOTION, ATTACH, MOTION_JUICES, INTENT) },
  { name: 'Appearance juices', path: 'dist/appearance.js', limit: '1042 B', gzip: true, modifyRolldownConfig: without(CORE, RUNTIME, TRANSFORM) },
  { name: 'Screen juices', path: 'dist/screen.js', limit: '953 B', gzip: true, modifyRolldownConfig: without(CORE, RUNTIME, TRANSFORM) },
  { name: 'Time juices', path: 'dist/time.js', limit: '472 B', gzip: true, modifyRolldownConfig: without(CORE, RUNTIME, TRANSFORM) },
  { name: 'Audio juices', path: 'dist/audio.js', limit: '1254 B', gzip: true, modifyRolldownConfig: without(CORE, RUNTIME, TRANSFORM) },
  { name: 'Haptics juices', path: 'dist/haptics.js', limit: '206 B', gzip: true, modifyRolldownConfig: without(CORE, RUNTIME, TRANSFORM) },
  { name: 'Particles juices', path: 'dist/particles.js', limit: '1835 B', gzip: true, modifyRolldownConfig: without(CORE, RUNTIME, TRANSFORM) },
  { name: 'Text juices', path: 'dist/text.js', limit: '2105 B', gzip: true, modifyRolldownConfig: without(CORE, RUNTIME, TRANSFORM) },
  { name: 'Flow juices', path: 'dist/flow.js', limit: '768 B', gzip: true, modifyRolldownConfig: without(CORE, RUNTIME, TRANSFORM) },
  { name: 'Named blends', path: 'dist/blends.js', limit: '436 B', gzip: true, modifyRolldownConfig: without(CORE) },
  { name: 'Juice Box', path: 'dist/box.js', limit: '773 B', gzip: true, modifyRolldownConfig: without(CORE) },
]
