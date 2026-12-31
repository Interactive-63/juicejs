// The live configuration every part of the library reads, starting from the documented defaults.

export interface Config {
  /** Multiplies every duration and delay. */
  durationScale: number
  /** Audio is opt-in. */
  sound: boolean
  haptics: boolean
  /** 'auto' follows the visitor's reduced motion setting. */
  reducedMotion: 'auto' | 'on' | 'off'
  /** Intensity of a reduced juice under reduced motion. */
  reducedIntensity: number
  /** Flashes per second; 0 disables the limiter. */
  flashLimit: number
  maxParticles: number
  /** For the overlay and canvas. */
  zIndex: number
  inviewThreshold: number
  /** A hover "when" also fires on keyboard focus. */
  hoverOnFocus: boolean
  /** 'juice' gives juice-* and data-juice-* attributes. */
  prefix: string
  /** 'manual': frames advance only through clock.step(). */
  clock: 'auto' | 'manual'
  /** A fixed seed for repeatable random numbers. */
  seed?: number
}

const live: Config = {
  durationScale: 1,
  sound: false,
  haptics: true,
  reducedMotion: 'auto',
  reducedIntensity: 0.25,
  flashLimit: 3,
  maxParticles: 400,
  zIndex: 2147483000,
  inviewThreshold: 0.25,
  hoverOnFocus: true,
  prefix: 'juice',
  clock: 'auto',
}

let changed: (() => void) | undefined

// Sets what runs after every change. The clock needs it, as one waiting under 'manual' has nothing else to wake it.
export function onChange(fn: () => void): void {
  changed = fn
}

// Merges a patch into the live configuration and returns it. Readers look values up when they act, so a change applies next time.
export function config(patch?: Partial<Config>): Config {
  Object.assign(live, patch)
  if (patch) changed?.()
  return live
}
