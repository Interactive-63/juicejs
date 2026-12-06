// Runs one fired juice's play on a recording context, with its parameters resolved as the runtime does,
// and returns the keyframes it asked for.
import { mulberry32 } from '../../src/core/random.js'
import type { FiredDef } from '../../src/core/registry.js'
import { params, type Params } from '../../src/feedback/params.js'

export interface JuiceRun {
  frames: Keyframe[]
  p: Params
}

// The keyframes a juice gives for a spec. A fixed seed makes any random part repeatable.
export function keyframesOf(
  def: FiredDef<any>,
  spec: object = {},
  { hold = false, intensity = 1, seed = 1, height = 60 } = {},
): JuiceRun {
  const rand = mulberry32(seed)
  const p = params(def, spec, { intensity }, rand, false)
  let frames: Keyframe[] = []
  const ctx = { hold, rand, el: { offsetHeight: height }, animate: (keyframes: Keyframe[]) => (frames = keyframes) }
  def.play(ctx as never, p as never)
  return { frames, p }
}

// The numbers in a keyframe's transform, in order.
export function numbersOf(frame: Keyframe | undefined): number[] {
  return [...String(frame?.transform ?? '').matchAll(/-?[\d.]+(?:e-?\d+)?/g)].map((match) => Number(match[0]))
}
