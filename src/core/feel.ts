// The feel set: the short list of spring, timing and character values every juice reads when it starts.
import type { SpringSpec } from './spring-input.js'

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

const live: Feel = {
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
}

// Merges a patch into the live feel set and returns it. Juices read a role when a move starts, so a change is felt on the next one.
export function feel(patch?: Partial<Feel>): Feel {
  return Object.assign(live, patch)
}
