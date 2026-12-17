// The tuning panel's controls without a page: which control and which range a feel role or a juice's setting gets.
import type { TimeRole } from '../core/registry.js'

/** A slider's range and step. */
export interface Range {
  min: number
  max: number
  step: number
}

/** The control a value is tuned with. */
export type Control =
  /** A slider with a number box beside it. */
  | ({ kind: 'slider' } & Range)
  /** A number box alone: the default is 0, so there is no range to scale from. */
  | { kind: 'number'; step: number }
  /** A time in ms, which may be a role of the feel set for the settings that take one. */
  | ({ kind: 'time'; roles?: readonly TimeRole[] } & Range)
  /** A count that may also be Infinity. */
  | ({ kind: 'repeat' } & Range)
  /** A `[min, max]` pair, one number box each. */
  | { kind: 'pair'; step: number }
  | { kind: 'switch' }
  | { kind: 'text' }
  /** Shown, not editable. */
  | { kind: 'fixed' }

/** The feel set's time roles, which a duration or a stagger may name. */
export const TIME_ROLES: readonly TimeRole[] = ['quick', 'slide', 'arrive', 'stagger']

/** The groups feel roles are laid out in, as the architecture sets them. */
export const FEEL_GROUPS: { name: string; roles: string[] }[] = [
  { name: 'Springs', roles: ['press', 'snap', 'travel', 'open', 'follow'] },
  { name: 'Times', roles: ['quick', 'slide', 'arrive', 'stagger'] },
  { name: 'Intent', roles: ['coast', 'give', 'grace', 'patience'] },
  { name: 'Character', roles: ['lean', 'volume', 'pitch'] },
  { name: 'Dial', roles: ['intensity'] },
]

/** What reads each feel role. */
export const FEEL_READS: Record<string, string> = {
  press: 'Things under the finger',
  snap: 'A flick finishing',
  travel: 'Things moving to a new place',
  open: 'Panels, drawers and dialogs',
  follow: 'Trailing and smoothing',
  quick: 'Small label and state changes',
  slide: 'Content coming in from a side',
  arrive: 'Text and entrances',
  stagger: 'The gap between one and the next',
  coast: 'How far ahead a flick is judged',
  give: 'Stretch at a limit',
  grace: "Hover intent's wait",
  patience: 'How long before a wait shows',
  lean: 'How far things tip into their own speed',
  volume: 'How loud every sound on the site is',
  pitch: 'Moves every sound higher or lower',
  intensity: 'Scales every amount',
}

/** The two numbers of a spring role. */
export const SPRING_PARTS = ['response', 'bounce'] as const
export type SpringPart = (typeof SPRING_PARTS)[number]

const RESPONSE: Range = { min: 50, max: 1500, step: 1 }
const BOUNCE: Range = { min: -1, max: 0.9, step: 0.01 }
const TIME_ROLE_RANGE: Range = { min: 0, max: 2000, step: 10 }
const DIAL_STEP = 0.05
const FEEL_RANGES: Record<string, Range> = {
  coast: { min: 0, max: 600, step: 5 },
  give: { min: 0.1, max: 2, step: 0.01 },
  lean: { min: 0, max: 15, step: 0.5 },
  volume: { min: 0, max: 2, step: DIAL_STEP },
  pitch: { min: 0.5, max: 2, step: DIAL_STEP },
  intensity: { min: 0, max: 3, step: DIAL_STEP },
  quick: TIME_ROLE_RANGE,
  slide: TIME_ROLE_RANGE,
  arrive: TIME_ROLE_RANGE,
  stagger: TIME_ROLE_RANGE,
  grace: TIME_ROLE_RANGE,
  patience: TIME_ROLE_RANGE,
}

/** A juice's number runs to this many times its default. */
export const DEFAULT_REACH = 4
const TIME_MAX = 2000
const TIME_STEP = 10
const REPEAT_MAX = 10
const WHOLE_STEP = 1
const FINE_STEP = 0.01
const FINER_STEP = 0.001
// Under this size a default is finer than the usual step can show.
const FINE_BELOW = 0.1
const CHANCE_STEP = 0.01
const INTENSITY_RANGE: Range = { min: 0, max: 3, step: 0.05 }

// Settings every juice takes that are times in ms.
const TIME_KEYS = ['delay', 'duration', 'repeatDelay', 'cooldown', 'stagger']
// The time settings that may name a role of the feel set instead of a number.
const ROLE_KEYS = ['duration', 'stagger']

// The slider range of a feel role: for a spring role, name the part. Undefined for a name that is not a role.
export function feelRange(role: string, part?: SpringPart): Range | undefined {
  if (part) return part == 'response' ? RESPONSE : BOUNCE
  return FEEL_RANGES[role]
}

// The step a juice's own number moves in, from its default: whole for a whole-number default, finer for a small one.
function stepOf(reference: number): number {
  if (Number.isInteger(reference)) return WHOLE_STEP
  return Math.abs(reference) < FINE_BELOW ? FINER_STEP : FINE_STEP
}

// Whether a value is a `[min, max]` pair of numbers.
const isPair = (value: unknown): value is [number, number] =>
  Array.isArray(value) && value.length == 2 && value.every((part) => typeof part == 'number')

// The control for a setting of a juice, from its key, its current value and the default the juice has for it. With no
// default, the current value stands in for it.
export function settingControl(key: string, value: unknown, fallback?: unknown): Control {
  if (typeof value == 'function') return { kind: 'fixed' }
  if (typeof value == 'boolean') return { kind: 'switch' }
  if (isPair(value)) return { kind: 'pair', step: stepOf(Math.min(...value)) }
  if (typeof value == 'string') {
    return TIME_ROLES.includes(value as TimeRole) && ROLE_KEYS.includes(key) ? timeControl(key, TIME_ROLE_RANGE.min) : { kind: 'text' }
  }
  if (typeof value != 'number') return { kind: 'fixed' }

  if (key == 'repeat') return { kind: 'repeat', min: 0, max: REPEAT_MAX, step: WHOLE_STEP }
  if (key == 'chance') return { kind: 'slider', min: 0, max: 1, step: CHANCE_STEP }
  if (key == 'intensity') return { kind: 'slider', ...INTENSITY_RANGE }
  if (TIME_KEYS.includes(key)) return timeControl(key, value)

  const reference = typeof fallback == 'number' ? fallback : value
  if (reference == 0) return { kind: 'number', step: stepOf(value) }
  const reach = reference * DEFAULT_REACH
  return {
    kind: 'slider',
    min: Math.min(0, reach),
    max: Math.max(0, reach),
    step: stepOf(reference),
  }
}

// A time in ms: 0 to 2,000, or to four times the value when that is larger.
function timeControl(key: string, value: number): Control {
  const control: Control = { kind: 'time', min: 0, max: Math.max(TIME_MAX, value * DEFAULT_REACH), step: TIME_STEP }
  if (ROLE_KEYS.includes(key)) control.roles = TIME_ROLES
  return control
}

// The control for a spring part or a feel role, as the same type the panel draws.
export function feelControl(role: string, part?: SpringPart): Control | undefined {
  const range = feelRange(role, part)
  return range && { kind: 'slider', ...range }
}

// The control widened to hold a typed value that falls outside it, so the slider can sit on it.
export function widen<T extends Control>(control: T, value: number): T {
  if (!('min' in control) || !Number.isFinite(value)) return control
  return { ...control, min: Math.min(control.min, value), max: Math.max(control.max, value) }
}

// How many decimal places a step needs, so a value can be written without float noise.
export function placesOf(step: number): number {
  const text = String(step)
  return text.includes('.') ? text.split('.')[1]!.length : 0
}

// A value rounded to a control's step.
export function roundTo(value: number, step: number): number {
  if (!Number.isFinite(value) || !step) return value
  return Number((Math.round(value / step) * step).toFixed(placesOf(step)))
}
