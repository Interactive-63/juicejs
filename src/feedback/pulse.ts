// Keyframe shapes the fired juices share: a peak in each mode, and oscillations that always end at rest.
import { config } from '../core/config.js'
import type { Mode } from '../core/registry.js'
import { noise } from './bake/noise.js'

// The ease into a pulse's peak, and the ease between an oscillation's samples.
const RISE = 'ease-out'
const SWING = 'ease-in-out'
// A sine's value at each quarter cycle.
const QUARTERS = [0, 1, 0, -1]

// A length: a number in px, or a string with its own unit. Under reduced motion a string is cut to the reduced
// share here. A number reaches a juice already cut.
export function px(value: number | string, ctx: { reduced: boolean }): string {
  return typeof value == 'number' ? `${value}px` : ctx.reduced ? `calc(${value} * ${config().reducedIntensity})` : value
}

// The keyframes for a peak in the juice's mode: rest, peak and rest for pulse; peak to rest for from; rest
// to peak for to, which a hold always uses. A pulse reaches its peak at attack / duration on ease-out and
// falls back on the juice's own ease; with no duration the peak is at the start.
export function pulse(
  ctx: { hold: boolean },
  peak: Keyframe,
  p: { mode: Mode; attack?: number; duration: unknown; ease?: string },
): Keyframe[] {
  const mode = ctx.hold ? 'to' : p.mode
  return mode == 'from'
    ? [peak, {}]
    : mode == 'to'
      ? [{}, peak]
      : [{ easing: RISE }, { ...peak, offset: p.attack! / (p.duration as number) || 0, easing: p.ease }, {}]
}

// `count` evenly spaced keyframes under an envelope that, with decay, falls as (1 - t)^2 to nothing. The
// last is always rest.
export function wave(
  count: number,
  decay: unknown,
  frame: (index: number, envelope: number) => Keyframe,
  easing?: string,
): Keyframe[] {
  const frames: Keyframe[] = []
  for (let i = 0; i < count - 1; i++) frames.push({ ...frame(i, decay ? (1 - i / (count - 1)) ** 2 : 1), easing })
  frames.push({})
  return frames
}

// A jolt from rest, given as shares of the amplitude in px and of the rotation in degrees.
export function jolt(x: number, y: number, r: number, p: { amp: number; rot: number }): Keyframe {
  return { transform: `translate(${x * p.amp}px,${y * p.amp}px) rotate(${r * p.rot}deg)` }
}

// Seeded noise on both axes and in rotation, `duration / 1000 x freq` keyframes under a falling envelope,
// ending at rest: a shake on both axes, and the screen's.
export function rattle(p: { amp: number; rot: number; freq: number; duration: unknown }, rand: () => number): Keyframe[] {
  return wave(Math.round(((p.duration as number) / 1000) * p.freq), true, (_, envelope) =>
    jolt(noise(rand) * envelope, noise(rand) * envelope, noise(rand) * envelope, p),
  )
}

// A sine of `cycles` cycles sampled at each quarter cycle and eased between samples.
export function sine(cycles: number, decay: unknown, frame: (value: number) => Keyframe): Keyframe[] {
  return wave(Math.round(cycles * 4) + 1, decay, (i, envelope) => frame(QUARTERS[i % 4]! * envelope), SWING)
}
