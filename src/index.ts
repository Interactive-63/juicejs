// Entry for @interactive-63/juicejs: registering juices, blends and playing them, attaching juices from script, targets, the
// feel set, the configuration, the clock, time, and naming and preloading sounds.
export { clock } from './core/clock.js'
export { config } from './core/config.js'
export { feel } from './core/feel.js'
export { use } from './core/registry.js'
export { targets } from './core/targets.js'
export { time } from './core/time.js'
export { preload, sounds } from './feedback/audio.js'
export { blend, define, play } from './feedback/blend.js'
export { attach } from './motion/attach.js'
export type { ClockCallback, ClockPhase } from './core/clock.js'
export type { Config } from './core/config.js'
export type { Feel, FeelPatch, FeelRole } from './core/feel.js'
export type {
  AttachApi,
  AttachedDef,
  Blend,
  BlendOptions,
  BlendSpec,
  Channels,
  FiredDef,
  Handle,
  JuiceDef,
  JuiceSpec,
  Mode,
  Mover,
  Num,
  Overrides,
  PlayContext,
  Pointer,
  Run,
  Shared,
  Spring,
  Target,
  TargetResolver,
  TimeRole,
} from './core/registry.js'
export type { SpringInput, SpringSpec } from './core/spring-input.js'
