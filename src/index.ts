// Entry for juicejs: registering juices, the feel set, the configuration, the clock and time.
export { clock } from './core/clock.js'
export { config } from './core/config.js'
export { feel } from './core/feel.js'
export { use } from './core/registry.js'
export { time } from './core/time.js'
export type { ClockCallback, ClockPhase } from './core/clock.js'
export type { Config } from './core/config.js'
export type { Feel, FeelRole } from './core/feel.js'
export type {
  AttachApi,
  AttachedDef,
  Channels,
  FiredDef,
  Handle,
  JuiceDef,
  Mode,
  Mover,
  Num,
  PlayContext,
  Pointer,
  Shared,
  Spring,
  Target,
} from './core/registry.js'
export type { SpringInput, SpringSpec } from './core/spring-input.js'
