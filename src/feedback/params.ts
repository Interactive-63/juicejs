// A juice's parameters for one play, resolved in the contract's order: defaults, blend defaults and the
// spec; number pairs; intensity; then the duration scale.
import { config } from '../core/config.js'
import { feel } from '../core/feel.js'
import type { BlendOptions, FiredDef, Mode, Num, Shared, Target, TimeRole } from '../core/registry.js'
import { warn } from '../core/warn.js'
import { ease } from './ease.js'

/** Resolved parameters: every shared setting as a single value, and the juice's own. */
export type Params = Record<string, any> & {
  delay: number
  duration: number
  repeat: number
  repeatDelay: number
  intensity: number
  chance: number
  cooldown: number
  target: Target
  stagger: number
  ease?: string
  mode: Mode
}

// The shared settings' defaults. Duration and ease have none: each juice gives its own. The tuning panel reads them too.
export const SHARED: Shared = {
  delay: 0,
  repeat: 0,
  repeatDelay: 0,
  intensity: 1,
  chance: 1,
  cooldown: 0,
  target: 'self',
  stagger: 0,
  mode: 'pulse',
}
const TIMED = ['duration', 'delay', 'repeatDelay', 'stagger']
// The settings that take a time role by name, and the roles they take.
const ROLE_TIMED = ['duration', 'stagger']
const TIME_ROLES = ['quick', 'slide', 'arrive', 'stagger']

// A number, or one rolled from a [min, max] pair.
export function num(value: Num, rand: () => number): number {
  return Array.isArray(value) ? value[0] + rand() * (value[1] - value[0]) : value
}

// The parameters for one play of a juice. A key the juice does not know is passed along and goes unread,
// so one argument can serve every juice in a blend. A duration or stagger named as a time role is read from the
// feel set now; any other text gives the juice's own default. With a spring ease and no duration given, the
// duration is the spring's settle time plus the attack. The attack is held to the duration, so its peak always
// falls inside the animation. `options.intensity` is the blend's times the play's.
export function params(
  def: FiredDef<any, any>,
  spec: object,
  options: BlendOptions,
  rand: () => number,
  reduced: boolean,
): Params {
  const p: Record<string, any> = { ...SHARED, ...def.defaults, ...options.defaults, ...spec }
  for (const key in p)
    if (Array.isArray(p[key]) && typeof p[key][0] == 'number' && !def.raw?.includes(key)) p[key] = num(p[key] as Num, rand)
  for (const key of ROLE_TIMED) {
    const role = p[key]
    if (typeof role == 'string') {
      if (TIME_ROLES.includes(role)) p[key] = feel()[role as TimeRole]
      else {
        if (process.env.NODE_ENV !== 'production') warn(`${key} "${role}" is not a number or a time role, so ${def.name} uses its own.`)
        p[key] = def.defaults[key] ?? SHARED[key as 'stagger']
      }
    }
  }
  const reduce = reduced && def.reduced == 'reduce'
  p.intensity *= options.intensity! * feel().intensity * (reduce ? config().reducedIntensity : 1)
  for (const key of (def.scales ?? []) as string[]) if (typeof p[key] == 'number') p[key] *= p.intensity
  if (reduce) p.repeat = 0
  p.duration ??= ease(p.ease)[1]! + (p.attack || 0)
  for (const key of TIMED) p[key] *= config().durationScale
  if (p.attack > p.duration) p.attack = p.duration
  return p as Params
}
