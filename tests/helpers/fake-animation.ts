// Stand-ins for the Web Animations pieces the Feedback runtime uses, advanced by hand, so its rules run in
// Node. Real animations are covered by the browser suite.
import type { FiredDef, PlayContext } from '../../src/core/registry.js'
import type { Params } from '../../src/feedback/params.js'

type Timing = KeyframeAnimationOptions & { duration?: number; delay?: number }

export class FakeEffect {
  timing: Timing
  constructor(
    public target: FakeTarget | null,
    public keyframes: Keyframe[] | null,
    options?: number | Timing,
  ) {
    this.timing = typeof options == 'number' ? { duration: options } : { ...options }
  }
}

export class FakeAnimation {
  currentTime: number | null = 0
  playState: AnimationPlayState = 'idle'
  finished!: Promise<FakeAnimation>
  /** Every value playbackRate has been set to, in order. */
  rates: number[] = []
  private rate = 1
  private settle?: { resolve(value: FakeAnimation): void; reject(error: unknown): void }

  constructor(public effect: FakeEffect | null = null) {
    this.renew()
    created.push(this)
  }

  get playbackRate(): number {
    return this.rate
  }

  set playbackRate(next: number) {
    this.rate = next
    this.rates.push(next)
  }

  /** Where the effect ends: its delay plus its duration. */
  get end(): number {
    const timing = this.effect?.timing ?? {}
    return (timing.delay ?? 0) + (Number(timing.duration) || 0)
  }

  // A fresh finished promise, made whenever the animation leaves the finished or idle state.
  private renew(): void {
    this.finished = new Promise((resolve, reject) => (this.settle = { resolve, reject }))
  }

  // Starts or resumes. A finished animation played again starts over, as a browser's does.
  play(): void {
    if (this.playState == 'finished' || this.playState == 'idle') {
      if (this.playState == 'finished') this.renew()
      if (this.rate >= 0 && (this.currentTime ?? this.end) >= this.end) this.currentTime = 0
      if (this.rate < 0 && (this.currentTime ?? 0) <= 0) this.currentTime = this.end
    }
    this.playState = 'running'
  }

  pause(): void {
    this.playState = 'paused'
  }

  // Clears the animation and rejects its finished promise with an AbortError.
  cancel(): void {
    if (this.playState != 'idle') {
      this.settle!.reject(new DOMException('The animation was cancelled.', 'AbortError'))
      this.renew()
    }
    this.playState = 'idle'
    this.currentTime = null
  }

  // Jumps to the end in the current direction. Like a browser, it refuses at a rate of 0.
  finish(): void {
    if (!this.rate) throw new DOMException('Cannot finish at a playback rate of 0.', 'InvalidStateError')
    this.currentTime = this.rate > 0 ? this.end : 0
    this.done()
  }

  // Runs the other way from where it is.
  reverse(): void {
    this.rate = -this.rate
    if (this.playState == 'finished') this.renew()
    this.playState = 'running'
  }

  // Moves on by `ms` of timeline time at the playback rate, finishing at either end.
  advance(ms: number): void {
    if (this.playState != 'running') return
    this.currentTime = (this.currentTime ?? 0) + ms * this.rate
    if (this.rate > 0 && this.currentTime >= this.end) {
      this.currentTime = this.end
      this.done()
    } else if (this.rate < 0 && this.currentTime <= 0) {
      this.currentTime = 0
      this.done()
    }
  }

  // Whether the animation still shows on its target: playing, paused, or finished with a forwards fill.
  get showing(): boolean {
    const fill = this.effect?.timing.fill
    return this.playState != 'idle' && (this.playState != 'finished' || ((fill == 'forwards' || fill == 'both') && this.rate > 0))
  }

  private done(): void {
    this.playState = 'finished'
    this.settle!.resolve(this)
  }
}

let created: FakeAnimation[] = []

export interface FakeTarget {
  isConnected: boolean
  nodeType: number
  offsetHeight: number
  /** Every animation made on this target, in order. */
  animations: FakeAnimation[]
  animate(keyframes: Keyframe[], options?: Timing): FakeAnimation
  /** Animations that still show, as Element.getAnimations() lists them. */
  getAnimations(): FakeAnimation[]
}

// An element that records each animation made on it, typed as an Element for the code under test.
export function fakeTarget(offsetHeight = 60): FakeTarget & Element {
  const target: FakeTarget = {
    isConnected: true,
    nodeType: 1,
    offsetHeight,
    animations: [],
    animate(keyframes, options) {
      const animation = new FakeAnimation(new FakeEffect(target, keyframes, options))
      animation.play()
      target.animations.push(animation)
      return animation
    },
    getAnimations: () => target.animations.filter((animation) => animation.showing),
  }
  return target as FakeTarget & Element
}

export interface FakeTimeline {
  /** Every animation made, targetless ones included. */
  readonly all: FakeAnimation[]
  /** document.timeline.currentTime, settable. */
  now: number
  /** Advances every running animation and the timeline by `ms`, then lets promise callbacks run. */
  advance(ms: number): Promise<void>
}

// Installs Animation, KeyframeEffect and a document with a settable timeline.
export function fakeAnimations(): FakeTimeline {
  created = []
  const timeline = { currentTime: 0 }
  Object.assign(globalThis, {
    Animation: FakeAnimation,
    KeyframeEffect: FakeEffect,
    document: { timeline, documentElement: fakeTarget(), querySelectorAll: () => [] },
  })
  return {
    get all() {
      return created
    },
    get now() {
      return timeline.currentTime
    },
    set now(value) {
      timeline.currentTime = value
    },
    async advance(ms) {
      timeline.currentTime += ms
      for (const animation of [...created]) animation.advance(ms)
      await flush()
    },
  }
}

// Lets every pending promise callback run.
export function flush(): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, 0))
}

// Removes the stand-ins so a later test file starts from plain Node.
export function removeAnimationFakes(): void {
  for (const name of ['Animation', 'KeyframeEffect', 'document', 'matchMedia']) {
    delete (globalThis as Record<string, unknown>)[name]
  }
}

/** One call of a fake juice's play. */
export interface Played {
  ctx: PlayContext<any>
  p: Params
}

// A fired juice that animates its target along x and returns the animation.
export function animationJuice(name = 'slide', patch: Partial<FiredDef<any, any>> = {}) {
  const plays: Played[] = []
  const def: FiredDef<any, any> = {
    name,
    kind: 'fired',
    defaults: { x: 10, duration: 100 },
    scales: ['x'],
    reduced: 'reduce',
    play(ctx, p) {
      plays.push({ ctx, p: p as Params })
      return ctx.animate([{}, { transform: `translateX(${p.x}px)` }])
    },
    ...patch,
  }
  return { def, plays }
}

// A one-shot fired juice with no handle: it records each play and returns nothing.
export function oneShotJuice(name = 'ping', patch: Partial<FiredDef<any, any>> = {}) {
  const plays: Played[] = []
  const def: FiredDef<any, any> = {
    name,
    kind: 'fired',
    defaults: { level: 1 },
    reduced: 'safe',
    play(ctx, p) {
      plays.push({ ctx, p: p as Params })
    },
    ...patch,
  }
  return { def, plays }
}
