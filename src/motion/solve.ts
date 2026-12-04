// The exact damped-spring solver behind both the stepped spring and the closed form.

export interface SpringSpec {
  /** Undamped period in milliseconds. */
  response: number
  /** 1 minus the damping ratio. 0 is no bounce. */
  bounce: number
}

export interface SpringState {
  /** Distance from the target. */
  x: number
  /** Velocity in units per second. */
  v: number
}

export const SPRING_BOUNCE_MIN = -1
export const SPRING_BOUNCE_MAX = 0.9
export const SPRING_RESPONSE_MIN = 16
export const SPRING_SETTLE_EPSILON = 0.001

// A bounce this close to 0 uses the critically damped form: the overdamped form
// subtracts two near-equal terms as its roots meet and loses precision.
const SPRING_CRITICAL_BAND = 1e-4

// Resolution of the settle-time scan, and how far it looks before giving up.
const SETTLE_STEPS_PER_RESPONSE = 256
const SETTLE_MAX_RESPONSES = 16

let warned: Set<string> | undefined

// Holds a spec inside the supported range. An out-of-range value is reported once in development.
export function clampSpring(spec: SpringSpec): SpringSpec {
  const response = Math.max(spec.response, SPRING_RESPONSE_MIN)
  const bounce = Math.min(Math.max(spec.bounce, SPRING_BOUNCE_MIN), SPRING_BOUNCE_MAX)
  if (response === spec.response && bounce === spec.bounce) return spec
  if (process.env.NODE_ENV !== 'production') {
    const key = `${spec.response} ${spec.bounce}`
    warned ??= new Set()
    if (!warned.has(key)) {
      warned.add(key)
      console.warn(`[juicejs] spring "${key}" is out of range, using "${response} ${bounce}".`)
    }
  }
  return { response, bounce }
}

// State of the spring `t` seconds after it was at distance `x0` from its target with velocity `v0`.
// The result is exact, so feeding a state back in frame by frame traces the same curve as one call.
export function solveSpring(spec: SpringSpec, x0: number, v0: number, t: number): SpringState {
  const { response, bounce } = clampSpring(spec)
  const omega = (2 * Math.PI * 1000) / response
  const zeta = 1 - bounce

  if (Math.abs(bounce) < SPRING_CRITICAL_BAND) {
    const decay = Math.exp(-omega * t)
    const b = v0 + omega * x0
    const x = decay * (x0 + b * t)
    return { x, v: decay * b - omega * x }
  }

  if (zeta < 1) {
    const a = zeta * omega
    const wd = omega * Math.sqrt(1 - zeta * zeta)
    const c = (v0 + a * x0) / wd
    const decay = Math.exp(-a * t)
    const cos = Math.cos(wd * t)
    const sin = Math.sin(wd * t)
    return {
      x: decay * (x0 * cos + c * sin),
      v: decay * (v0 * cos - (x0 * wd + a * c) * sin),
    }
  }

  const root = omega * Math.sqrt(zeta * zeta - 1)
  const r1 = -omega * zeta + root
  const r2 = -omega * zeta - root
  const a = (v0 - r2 * x0) / (r1 - r2)
  const e1 = a * Math.exp(r1 * t)
  const e2 = (x0 - a) * Math.exp(r2 * t)
  return { x: e1 + e2, v: r1 * e1 + r2 * e2 }
}

// Seconds until the spring stays within SPRING_SETTLE_EPSILON of where it started from.
export function settleSeconds(spec: SpringSpec, x0: number, v0: number): number {
  const clamped = clampSpring(spec)
  const omega = (2 * Math.PI * 1000) / clamped.response

  // Found by scanning forward, which holds for every damping regime. The spring's energy never
  // rises, so once position and velocity together are under the threshold it cannot leave again.
  const threshold = SPRING_SETTLE_EPSILON * Math.hypot(x0, v0 / omega)
  const step = clamped.response / 1000 / SETTLE_STEPS_PER_RESPONSE
  let settled = 0
  for (let i = 1; i <= SETTLE_STEPS_PER_RESPONSE * SETTLE_MAX_RESPONSES; i++) {
    const state = solveSpring(clamped, x0, v0, i * step)
    if (Math.abs(state.x) >= threshold) settled = i * step
    else if (Math.hypot(state.x, state.v / omega) < threshold) break
  }
  return threshold ? settled + step : 0
}
