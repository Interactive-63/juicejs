// Spring specifications, the inputs that name one (a spec, a feel role or 'response bounce'), and their range.
import { feel, type FeelRole } from './feel.js'
import { warn } from './warn.js'

export interface SpringSpec {
  /** Undamped period in milliseconds. */
  response: number
  /** 1 minus the damping ratio. 0 is no bounce. */
  bounce: number
}

/** A spec, a spring feel role's name, or 'response bounce' as written in an attribute. */
export type SpringInput = SpringSpec | FeelRole | string

export const SPRING_BOUNCE_MIN = -1
export const SPRING_BOUNCE_MAX = 0.9
export const SPRING_RESPONSE_MIN = 16

// Holds a spec inside the supported range. An out-of-range value is reported once in development.
export function clampSpring(spec: SpringSpec): SpringSpec {
  const response = Math.max(spec.response, SPRING_RESPONSE_MIN)
  const bounce = Math.min(Math.max(spec.bounce, SPRING_BOUNCE_MIN), SPRING_BOUNCE_MAX)
  if (response === spec.response && bounce === spec.bounce) return spec
  if (process.env.NODE_ENV !== 'production') {
    warn(`spring "${spec.response} ${spec.bounce}" is out of range, using "${response} ${bounce}".`)
  }
  return { response, bounce }
}

// The clamped spec an input names. A role is read from the live feel set at this moment, so a tuning change
// reaches the next move. Anything unreadable falls back to the snap role rather than throwing.
export function resolveSpring(input: SpringInput = 'snap'): SpringSpec {
  let spec: Partial<SpringSpec> | undefined = input as SpringSpec
  if (typeof input == 'string') {
    const parts = input.trim().split(/\s+/)
    spec = (feel() as unknown as Record<string, SpringSpec | undefined>)[input] ??
      (parts.length == 2 ? { response: +parts[0]!, bounce: +parts[1]! } : undefined)
  }
  if (!spec || !Number.isFinite(spec.response) || !Number.isFinite(spec.bounce)) {
    if (process.env.NODE_ENV !== 'production') {
      const named = typeof input == 'string' ? `"${input}"` : typeof input
      warn(`spring ${named} is not a spec, a spring role or "response bounce"; using the snap role.`, input)
    }
    spec = feel().snap
  }
  return clampSpring(spec as SpringSpec)
}
