// The feel set: the short list of spring, timing and character values every juice reads when it starts.
import type { SpringInput, SpringSpec } from './spring-input.js'
import { warn } from './warn.js'

export interface Feel {
  /** Things under the finger. */
  press: SpringSpec
  /** A flick finishing. */
  snap: SpringSpec
  /** Things moving to a new place. */
  travel: SpringSpec
  /** Panels, drawers and dialogs. */
  open: SpringSpec
  /** Trailing and smoothing. */
  follow: SpringSpec
  /** Small label and state changes, ms. */
  quick: number
  /** Content coming in from a side, ms. */
  slide: number
  /** Text and entrances, ms. */
  arrive: number
  /** The gap between one and the next, ms. */
  stagger: number
  /** How far ahead a flick is judged, ms. */
  coast: number
  /** Stretch at a limit. */
  give: number
  /** Hover intent's wait, ms. */
  grace: number
  /** How long before a wait shows, ms. */
  patience: number
  /** Degrees of lean per 1,000 pixels a second. */
  lean: number
  /** Multiplies the loudness of every sound. */
  volume: number
  /** Moves every sound higher or lower. */
  pitch: number
  /** Scales every amount. */
  intensity: number
}

/** The sixteen roles; `intensity` is the dial over them. */
export type FeelRole = Exclude<keyof Feel, 'intensity'>

/** Changes to the feel set. A spring role takes a spec, another role's name or 'response bounce'. */
export type FeelPatch = { [R in keyof Feel]?: Feel[R] extends SpringSpec ? SpringInput : Feel[R] }

// Starting values, each converted from the feel reference specimen named beside it.
const FEEL_PRESS: SpringSpec = { response: 331, bounce: 0.36 } // Press, release
const FEEL_SNAP: SpringSpec = { response: 376, bounce: 0.22 } // Slide to confirm
const FEEL_TRAVEL: SpringSpec = { response: 341, bounce: 0.36 } // Create and delete
const FEEL_OPEN: SpringSpec = { response: 468, bounce: 0.18 } // Open and close
const FEEL_FOLLOW: SpringSpec = { response: 574, bounce: 0 } // Progress and sending
const FEEL_QUICK = 240 // Text field
const FEEL_SLIDE = 320 // Tabs
const FEEL_ARRIVE = 720 // Text arriving
const FEEL_STAGGER = 90 // Text arriving
const FEEL_COAST = 220 // Slide to confirm
const FEEL_GIVE = 0.73 // Resistance at a limit
const FEEL_GRACE = 300 // Hover intent
const FEEL_PATIENCE = 150 // Waiting
const FEEL_LEAN = 5 // Throw and settle
const FEEL_VOLUME = 1
const FEEL_PITCH = 1
const FEEL_INTENSITY = 1

const live: Record<string, SpringSpec | number> = {
  press: FEEL_PRESS,
  snap: FEEL_SNAP,
  travel: FEEL_TRAVEL,
  open: FEEL_OPEN,
  follow: FEEL_FOLLOW,
  quick: FEEL_QUICK,
  slide: FEEL_SLIDE,
  arrive: FEEL_ARRIVE,
  stagger: FEEL_STAGGER,
  coast: FEEL_COAST,
  give: FEEL_GIVE,
  grace: FEEL_GRACE,
  patience: FEEL_PATIENCE,
  lean: FEEL_LEAN,
  volume: FEEL_VOLUME,
  pitch: FEEL_PITCH,
  intensity: FEEL_INTENSITY,
} satisfies Feel

// The spring an input holds or names: a spec, a role's name, or 'response bounce' as an attribute writes it, the
// split leaving anything past the first gap as the bounce. Undefined for whatever is not a spring.
export function readSpring(input: unknown): SpringSpec | undefined {
  let spec = input as Partial<SpringSpec> | undefined
  if (typeof input == 'string') {
    const [response, bounce] = input.trim().split(/\s+(.*)/)
    spec = (live[input] as SpringSpec) ?? { response: +response!, bounce: +bounce! }
  }
  if (isFinite(spec?.response! + spec?.bounce!)) return spec as SpringSpec
}

// Merges a patch into the live feel set and returns it. Juices read a role when a move starts, so a change is felt
// on the next one. Text that is not a spring leaves its role as it was.
export function feel(patch?: FeelPatch): Feel {
  for (const role in patch) {
    const value = patch[role as keyof Feel]
    const next = typeof value == 'string' ? readSpring(value) : value
    if (process.env.NODE_ENV !== 'production' && typeof value == 'string' && typeof next != typeof live[role]) {
      warn(`feel: ${role} cannot be ${JSON.stringify(value)}. A spring is { response, bounce }, "response bounce" or a spring role.`)
    }
    live[role] = next ?? live[role]!
  }
  return live as unknown as Feel
}
