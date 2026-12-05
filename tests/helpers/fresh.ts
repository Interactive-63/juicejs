// Loads the library's modules afresh, so the clock, feel set and configuration start from their defaults in every test.
import { vi } from 'vitest'

// The core and Motion modules from one new module graph.
export async function fresh() {
  vi.resetModules()
  const [clock, config, feel, time, reduced, spring, writer] = await Promise.all([
    import('../../src/core/clock.js'),
    import('../../src/core/config.js'),
    import('../../src/core/feel.js'),
    import('../../src/core/time.js'),
    import('../../src/core/reduced.js'),
    import('../../src/motion/spring.js'),
    import('../../src/motion/writer.js'),
  ])
  return { ...clock, ...config, ...feel, ...time, ...reduced, ...spring, ...writer }
}
