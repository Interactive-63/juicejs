// Loads the library's modules afresh, so the clock, feel set, configuration, register and runtime start from
// their defaults in every test.
import { vi } from 'vitest'

// The core, Motion and Feedback runtime modules from one new module graph.
export async function fresh() {
  vi.resetModules()
  const modules = await Promise.all([
    import('../../src/core/clock.js'),
    import('../../src/core/config.js'),
    import('../../src/core/feel.js'),
    import('../../src/core/time.js'),
    import('../../src/core/reduced.js'),
    import('../../src/core/registry.js'),
    import('../../src/core/targets.js'),
    import('../../src/motion/spring.js'),
    import('../../src/motion/writer.js'),
    import('../../src/feedback/blend.js'),
    import('../../src/feedback/context.js'),
    import('../../src/feedback/ease.js'),
    import('../../src/feedback/limiter.js'),
    import('../../src/feedback/params.js'),
  ])
  const [clock, config, feel, time, reduced, registry, targets, spring, writer, blend, context, ease, limiter, params] = modules
  return {
    ...clock,
    ...config,
    ...feel,
    ...time,
    ...reduced,
    ...registry,
    ...targets,
    ...spring,
    ...writer,
    ...blend,
    ...context,
    ...ease,
    ...limiter,
    ...params,
  }
}
