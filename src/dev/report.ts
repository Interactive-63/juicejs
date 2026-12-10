// report(): what a spring will do, worked out from its numbers, so it can be judged without being watched.
import { feel } from '../core/feel.js'
import { lookup, type BlendSpec, type FiredDef } from '../core/registry.js'
import { resolveSpring, type SpringInput, type SpringSpec } from '../core/spring-input.js'
import { blend } from '../feedback/blend.js'
import { settleTime } from '../motion/spring.js'

export interface SpringReport extends SpringSpec {
  /** ms until it stops moving. */
  settle: number
  /** How far past its target it goes, as a share of the travel. */
  overshoot: number
  /** ms until it is furthest past its target; 0 when it never passes it. */
  peak: number
  /** The same spring written the other way, for a mass of 1. */
  stiffness: number
  /** The damping ratio that goes with the stiffness. */
  damping: number
}

/** One spring of a blend, under the juice it belongs to. */
export interface JuiceReport extends SpringReport {
  type: string
}

const SPRING_CALL = /^spring\((.*)\)$/
const TWO_NUMBERS = /^\s*-?[\d.]+\s+-?[\d.]+\s*$/

// A number to so many decimal places.
const to = (value: number, places: number) => Number(value.toFixed(places))

// The report for one spring. Once released from rest, a spring that bounces is furthest past its target half a swing
// later.
function one(input: SpringInput): SpringReport {
  const { response, bounce } = resolveSpring(input)
  const damping = 1 - bounce
  const swing = Math.sqrt(Math.max(0, 1 - damping * damping))
  return {
    response,
    bounce,
    settle: Math.round(settleTime({ response, bounce })),
    overshoot: bounce > 0 ? to(Math.exp((-damping * Math.PI) / swing), 3) : 0,
    peak: bounce > 0 ? Math.round(response / 2 / swing) : 0,
    stiffness: Math.round(((2 * Math.PI * 1000) / response) ** 2),
    damping: to(damping, 2),
  }
}

// Whether a feel role's name is a spring's.
const isRole = (name: string) => typeof (feel() as unknown as Record<string, unknown>)[name] == 'object'

// The spring in a juice's ease, if it has one.
function easeOf(ease: unknown): string | undefined {
  if (typeof ease != 'string') return
  return SPRING_CALL.exec(ease)?.[1]!.replace(',', ' ') ?? (isRole(ease) ? ease : undefined)
}

// What a spring will do: a spec, a feel role or "response bounce". Given a blend, by name, as text or as data, what
// each spring in it will do.
export function report(spring: SpringSpec): SpringReport
export function report(blend: BlendSpec): JuiceReport[]
export function report(input: string): SpringReport | JuiceReport[]
export function report(input: SpringInput | BlendSpec): SpringReport | JuiceReport[] {
  if (!Array.isArray(input) && (typeof input != 'string' || isRole(input) || TWO_NUMBERS.test(input))) return one(input)
  return blend(input as string | BlendSpec).spec.flatMap(({ type, ease }) => {
    const spring = easeOf(ease ?? (lookup(type) as FiredDef | undefined)?.defaults?.ease)
    return spring ? [{ type, ...one(spring) }] : []
  })
}
