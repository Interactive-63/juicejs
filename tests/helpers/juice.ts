// Runs one fired juice's play on a recording context, with its parameters resolved as the runtime does,
// and returns the keyframes it asked for, with the timing and the node it gave animate().
import { mulberry32 } from '../../src/core/random.js'
import type { FiredDef } from '../../src/core/registry.js'
import { params, type Params } from '../../src/feedback/params.js'

export interface JuiceRun {
  frames: Keyframe[]
  p: Params
  /** The timing the juice passed to animate(), if any. */
  options?: KeyframeAnimationOptions
  /** The node it animated in place of the target, if any. */
  node?: Element
  /** What play() returned. */
  handle: unknown
}

// The height of the stand-in target.
const BOX_HEIGHT = 60

interface Setting {
  hold?: boolean
  intensity?: number
  seed?: number
  reduced?: boolean
  index?: number
  event?: Event
  /** The target; a plain box by default. */
  el?: object
}

// The keyframes a juice gives for a spec. A fixed seed makes any random part repeatable.
export function keyframesOf(
  def: FiredDef<any>,
  spec: object = {},
  { hold = false, intensity = 1, seed = 1, reduced = false, index = 0, event, el }: Setting = {},
): JuiceRun {
  const rand = mulberry32(seed)
  const p = params(def, spec, { intensity }, rand, reduced)
  const run: JuiceRun = { frames: [], p, handle: undefined }
  const ctx = {
    hold,
    rand,
    reduced,
    index,
    delay: p.delay + index * p.stagger,
    event,
    el: el ?? { offsetHeight: BOX_HEIGHT },
    animate: (keyframes: Keyframe[], options?: KeyframeAnimationOptions, node?: Element) => (
      Object.assign(run, { frames: keyframes, options, node }), keyframes
    ),
  }
  run.handle = def.play(ctx as never, p as never)
  return run
}

// The numbers in a keyframe's transform, in order.
export function numbersOf(frame: Keyframe | undefined): number[] {
  return [...String(frame?.transform ?? '').matchAll(/-?[\d.]+(?:e-?\d+)?/g)].map((match) => Number(match[0]))
}
