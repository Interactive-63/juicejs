// The register of juices by name, and the shapes a juice is defined by. use() fills it; playing and
// attaching look juices up in it.
import type { clock } from './clock.js'
import type { Feel, FeelRole } from './feel.js'
import type { SpringInput } from './spring-input.js'

/** A number, or a [min, max] pair re-rolled on every play and every repeat. */
export type Num = number | [min: number, max: number]

export type Target =
  | 'self'
  | 'children'
  | `closest:${string}`
  | `within:${string}`
  | `channel:${string}`
  | string
  | object
  | object[]

export type Mode = 'pulse' | 'from' | 'to'

/** The feel set's times, which a duration or a stagger may name: read when the juice plays. */
export type TimeRole = 'quick' | 'slide' | 'arrive' | 'stagger'

/** Settings every fired juice takes. */
export interface Shared {
  delay?: Num
  duration?: Num | TimeRole
  repeat?: number
  repeatDelay?: Num
  intensity?: Num
  chance?: number
  cooldown?: number
  target?: Target
  stagger?: Num | TimeRole
  ease?: string
  mode?: Mode
}

/** One juice in a blend: its type and its settings. */
export type JuiceSpec = { type: string } & Shared & Record<string, unknown>
export type BlendSpec = JuiceSpec[]

export interface BlendOptions {
  /** Multiplies every juice. */
  intensity?: number
  /** What a play does to the last one still running on the element: `settle`, the default, hurries it home underneath. */
  interrupt?: 'settle' | 'restart' | 'stack' | 'ignore'
  /** ms for the whole blend. */
  cooldown?: number
  /** Applied under each juice's own settings. */
  defaults?: Shared
}
export type Overrides = BlendOptions & { event?: Event }

/** Something that has started and can be controlled until it ends. */
export interface Handle {
  readonly finished: Promise<unknown>
  cancel(): void
  finish(): void
  pause(): void
  play(): void
  playbackRate: number
  reverse?(): void
  /** Set where two cannot run at once, as with text being written. Another play then cancels it under `settle`. */
  solo?: boolean
}

/** Every handle one play of a blend produced. stop is cancel. */
export interface Run extends Handle {
  stop(): void
}

/** A blend ready to play on any number of elements, or on an adapter's objects. */
export interface Blend {
  readonly spec: readonly JuiceSpec[]
  play(el?: object, overrides?: Overrides): Run
  hold(el: object, overrides?: Overrides): Run
  release(el: object): void
  stop(el?: object): void
  finish(el?: object): void
}

/** Resolves a target for an adapter. Returns undefined for a target that is not its own. */
export type TargetResolver = (target: Target, origin: object) => object[] | undefined

/** What a fired juice is given each time it plays on one target. */
export interface PlayContext<T extends object = Element> {
  el: T
  origin: object
  index: number
  count: number
  hold: boolean
  reduced: boolean
  delay: number
  event?: Event
  rand(): number
  /** Animates the target, or `node` in its place: a node the juice made, such as a layer of the overlay. */
  animate(keyframes: Keyframe[], options?: KeyframeAnimationOptions, node?: Element): Animation
  after(fn: () => Handle | void): Handle
  /** A wait the run controls. `end` is called once when it ends, and at once when it is cancelled. */
  timer(ms: number, end?: () => void): Handle
}

/** A juice that is fired by a "when" and ends. */
export interface FiredDef<P = Record<string, unknown>, T extends object = Element> {
  name: string
  kind: 'fired'
  defaults: P & Shared
  args?: (keyof P | keyof Shared)[]
  scales?: (keyof P)[]
  /** Params the runtime leaves as written, so a `[min, max]` pair reaches the juice unrolled. */
  raw?: (keyof P)[]
  /** Under reduced motion: plays in full, plays at a fraction, or does not play. */
  reduced: 'safe' | 'reduce' | 'skip'
  flashes?: boolean
  paints?: boolean
  play(ctx: PlayContext<T>, p: P & Required<Shared>): Handle | void
}

/** Movement on the eight channels the element writer sums: px, px, three rotations in degrees, three factors. */
export interface Channels {
  x: number
  y: number
  rotate: number
  /** About the horizontal axis, for a tilt. */
  rotateX: number
  /** About the vertical axis, for a tilt. */
  rotateY: number
  scale: number
  scaleX: number
  scaleY: number
}

/** A number driven by a stepped spring. */
export interface Spring {
  readonly value: number
  /** Units per second. */
  readonly velocity: number
  readonly target: number
  to(target: number, opts?: { velocity?: number; spring?: SpringInput }): Spring
  set(value: number): Spring
  on(fn: (value: number, velocity: number) => void): () => void
  readonly settled: Promise<void>
  stop(): void
}

/** One contribution to an element's movement, written by the element writer. */
export interface Mover {
  to(values: Partial<Channels>, opts?: { velocity?: Partial<Channels>; spring?: SpringInput }): Mover
  set(values: Partial<Channels>): Mover
  readonly value: Channels
  readonly velocity: Channels
  readonly settled: Promise<void>
  stop(): void
}

/** The page's one pointer listener, shared by every attached juice. */
export interface Pointer {
  /** Client pixels; Infinity once the pointer has left the window. */
  readonly x: number
  readonly y: number
  /** The pointerType of the last move: 'mouse', 'pen' or 'touch', or '' before the first. */
  readonly type: string
  /** Calls fn on every move, and on every scroll, since the page then moves under the pointer. */
  subscribe(fn: () => void): () => void
}

/** What an attached juice is given to work with. */
export interface AttachApi {
  move(el: Element): Mover
  spring(input?: SpringInput): Spring
  feel<K extends FeelRole>(role: K): Feel[K]
  pointer: Pointer
  clock: typeof clock
  /** The element's resting box: where it is with Juice JS's own movement left out. Cached. */
  rect(el: Element): DOMRectReadOnly
  emit(el: Element, name: string, detail?: unknown): boolean
  setVar(el: Element, name: string, value: string | number): void
  setState(el: Element, name: string, value?: string | false): void
}

/** A juice that stays on its element until detached. */
export interface AttachedDef<P = Record<string, unknown>> {
  name: string
  kind: 'attached'
  layer: 'motion' | 'intent'
  defaults: P
  args?: (keyof P)[]
  companions?: string[]
  /** Under reduced motion: unchanged, jumps to where it would settle, or is left off. */
  reduced: 'same' | 'instant' | 'off'
  when?: 'hold' | 'play'
  /** The attribute's value is the juice's state, which it watches itself: it attaches with no arguments. */
  state?: true
  attach(el: Element, p: P, api: AttachApi): () => void
}

/** Any juice definition, whatever its parameters and target. */
export type JuiceDef = FiredDef<any, any> | AttachedDef<any>

/** Every registered juice by name. */
export const defs = new Map<string, JuiceDef>()

// Registers juices by name. A later registration under the same name replaces the earlier one. A
// definition with no name, or with neither play nor attach, is misuse and throws.
export function use(...list: JuiceDef[]): void {
  for (const def of list) {
    if (!def?.name || !((def as FiredDef).play || (def as AttachedDef).attach)) {
      throw new TypeError('[juicejs] use() needs juices with a name and play or attach.')
    }
    defs.set(def.name, def)
  }
}

// The juice registered under a name, if any.
export function lookup(name: string): JuiceDef | undefined {
  return defs.get(name)
}
