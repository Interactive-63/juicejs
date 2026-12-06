// Bakes a spring into a CSS linear() easing, so the browser can run it as an ordinary animation.
import { clampSpring, type SpringSpec } from '../../core/spring-input.js'
import { settleSeconds, solveSpring } from '../../motion/solve.js'

export interface BakedSpring {
  /** A CSS linear() easing tracing the spring from 0 to 1. */
  easing: string
  /** The spring's settle time in milliseconds, the duration the easing is drawn across. */
  duration: number
}

// Evenly spaced intervals for each response period the spring takes to settle, the most any spring gets,
// and the decimal places kept for each stop.
const BAKE_SAMPLES_PER_RESPONSE = 48
const BAKE_MAX_SAMPLES = 200
const BAKE_DECIMALS = 4

const cache = new Map<string, BakedSpring>()

// The easing and duration for a spring, sampled once per response and bounce pair.
export function bakeSpring(spring: SpringSpec): BakedSpring {
  const spec = clampSpring(spring)
  const key = `${spec.response} ${spec.bounce}`
  let baked = cache.get(key)
  if (!baked) {
    const seconds = settleSeconds(spec, -1, 0)
    const samples = Math.min(Math.ceil((BAKE_SAMPLES_PER_RESPONSE * seconds * 1000) / spec.response), BAKE_MAX_SAMPLES)
    const stops: number[] = []
    for (let i = 0; i < samples; i++) {
      const progress = 1 + solveSpring(spec, -1, 0, (seconds * i) / samples).x
      stops.push(+progress.toFixed(BAKE_DECIMALS))
    }
    // The last stop is the target itself, so the animation ends exactly where it should.
    stops.push(1)
    baked = { easing: `linear(${stops.join(',')})`, duration: seconds * 1000 }
    cache.set(key, baked)
  }
  return baked
}
