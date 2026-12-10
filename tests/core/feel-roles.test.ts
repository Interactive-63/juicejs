// Every feel role and the intensity dial is read when a move starts: one row each, naming a juice or function that
// reads it. Changing the role between two moves changes the second and leaves the first, still under way, as it
// was. A reader that lets a change reach a move under way says why. A role with no row fails.
import { afterEach, beforeEach, expect, it, vi } from 'vitest'
import type { Feel } from '../../src/core/feel.js'
import type { AttachApi, FiredDef } from '../../src/core/registry.js'
import { fakeAnimations, fakeTarget, flush, removeAnimationFakes, type FakeAnimation, type FakeTimeline } from '../helpers/fake-animation.js'
import { fakeAudio, removeAudioFakes, type FakeAudio } from '../helpers/fake-audio.js'
import { fresh } from '../helpers/fresh.js'
import { numbersOf } from '../helpers/juice.js'

const FRAME_MS = 16
// Long enough for a spring to be part way, and for a wait of a few hundred ms to end.
const SPRING_RUN_MS = 80
const WAIT_RUN_MS = 800

interface Row {
  role: keyof Feel
  /** The juice or function that reads it, and how. */
  reader: string
  /** The value the role takes between the two moves. */
  to: Feel[keyof Feel]
  /** How long the moves run before they are read. */
  ms: number
  /** Starts a move now; the reading is taken once the moves have run. */
  start(): () => number
  /** Why a change reaches a move already under way, for a reader that lets it. */
  inFlight?: string
}

let lib: Awaited<ReturnType<typeof fresh>>
let timeline: FakeTimeline
let audio: FakeAudio
let rows: Row[]

// Animations made on a target, as stand-ins.
const animationsOn = (el: Element) => (el as unknown as { animations: FakeAnimation[] }).animations

// Event listeners by type, for an element or a control that a juice listens on.
function listening() {
  const on = new Map<string, (event: object) => void>()
  return {
    on,
    addEventListener: (type: string, fn: (event: object) => void) => void on.set(type, fn),
    removeEventListener: (type: string) => void on.delete(type),
  }
}

// An attach API on the manual clock, with a pointer of its own, that records when each state was set and cleared.
function apiFor(states: Map<string, number>) {
  const subscribers: (() => void)[] = []
  const pointer = {
    x: 0,
    y: 0,
    type: 'mouse',
    subscribe: (fn: () => void) => (subscribers.push(fn), () => {}),
    // Moves the pointer and tells the subscribers.
    to(x: number, y: number) {
      Object.assign(pointer, { x, y })
      subscribers.forEach((fn) => fn())
    },
  }
  const api = {
    feel: (role: keyof Feel) => lib.feel()[role],
    clock: lib.clock,
    pointer,
    emit: () => true,
    setVar: () => {},
    setState: (_el: Element, name: string, value?: string | false) => states.set(`${name}:${value === false ? 'off' : 'on'}`, lib.clock.now),
  }
  return api as typeof api & AttachApi
}

beforeEach(async () => {
  timeline = fakeAnimations()
  audio = fakeAudio()
  lib = await fresh()
  lib.config({ clock: 'manual', reducedMotion: 'off', sound: true })
  // Loaded after the fresh modules, so every reader shares the test's feel set, clock and runtime.
  const motion = await import('../../src/motion/index.js')
  const intents = await import('../../src/intent/index.js')
  const feedback = await import('../../src/feedback/index.js')
  lib.use(feedback.fade, feedback.shift, feedback.blip)

  // A spring from a juice's own default, read as the juice reads it: at the start of each move.
  const springOf = (input: unknown) => () => {
    const s = lib.spring(input as string).to(100)
    return () => s.value
  }
  // A fired juice's recorded timing on its target, played now.
  const timingOf = (spec: object, read: (els: Element[]) => number) => () => {
    const els = [fakeTarget(), fakeTarget()]
    lib.play([{ type: 'fade', target: els, ...spec }], els[0])
    return () => read(els)
  }
  const duration = (els: Element[]) => Number(animationsOn(els[0]!)[0]!.effect!.timing.duration)

  rows = [
    { role: 'press', reader: "hold's default spring", to: { response: 150, bounce: 0 }, ms: SPRING_RUN_MS, start: springOf(intents.hold.defaults.spring) },
    { role: 'snap', reader: "drag's default spring", to: { response: 150, bounce: 0 }, ms: SPRING_RUN_MS, start: springOf(intents.drag.defaults.spring) },
    { role: 'travel', reader: "travel's default spring", to: { response: 150, bounce: 0 }, ms: SPRING_RUN_MS, start: springOf(motion.travel.defaults.spring) },
    { role: 'open', reader: "open's default spring", to: { response: 150, bounce: 0 }, ms: SPRING_RUN_MS, start: springOf(motion.open.defaults.spring) },
    { role: 'follow', reader: "smooth's default spring", to: { response: 150, bounce: 0 }, ms: SPRING_RUN_MS, start: springOf(motion.smooth.defaults.spring) },
    { role: 'quick', reader: 'fade(duration:quick), through ctx.animate', to: 100, ms: 0, start: timingOf({ duration: 'quick' }, duration) },
    { role: 'slide', reader: 'fade(duration:slide), through ctx.animate', to: 100, ms: 0, start: timingOf({ duration: 'slide' }, duration) },
    { role: 'arrive', reader: 'fade(duration:arrive), through ctx.animate', to: 100, ms: 0, start: timingOf({ duration: 'arrive' }, duration) },
    {
      role: 'stagger',
      reader: "fade(stagger:stagger) on two targets, the second's delay through ctx.animate",
      to: 30,
      ms: 0,
      start: timingOf({ stagger: 'stagger' }, (els) => Number(animationsOn(els[1]!)[0]!.effect!.timing.delay)),
    },
    {
      role: 'coast',
      reader: 'project(), as drag judges a release',
      to: 400,
      ms: 0,
      start: () => {
        const landing = intents.project(0, 1000)
        return () => landing
      },
    },
    {
      role: 'give',
      reader: 'resist(), as drag shows a stretch',
      to: 0.2,
      ms: 0,
      start: () => {
        const shown = intents.resist(50, 200)
        return () => shown
      },
    },
    {
      role: 'grace',
      reader: 'intent, the time it stays active heading for its controls',
      to: 100,
      ms: WAIT_RUN_MS,
      start: () => {
        const states = new Map<string, number>()
        const el = { ...listening(), matches: () => false, closest: () => null, contains: () => false }
        const controls = { ...listening(), contains: () => false, getBoundingClientRect: () => ({ left: 200, right: 300, top: 0, bottom: 100 }) }
        ;(globalThis.document as unknown as { querySelector: () => object }).querySelector = () => controls
        const api = apiFor(states)
        intents.intent.attach(el as never, { delay: 0, controls: '#menu', group: '' }, api)
        el.on.get('pointerenter')!({ pointerType: 'mouse' })
        for (const x of [0, 40, 80, 120]) api.pointer.to(x, 50)
        const left = lib.clock.now
        el.on.get('pointerleave')!({ pointerType: 'mouse', clientX: 160, clientY: 50, relatedTarget: null })
        return () => states.get('active:off')! - left
      },
    },
    {
      role: 'patience',
      reader: 'patience, the wait before it shows',
      to: 400,
      ms: WAIT_RUN_MS,
      start: () => {
        const states = new Map<string, number>()
        const el = { getAttribute: () => 'true' }
        const begun = lib.clock.now
        intents.patience.attach(el as never, { min: 300 }, apiFor(states))
        return () => states.get('waiting:on')! - begun
      },
    },
    {
      role: 'lean',
      reader: 'follow, the lean at a constant speed',
      to: 10,
      ms: SPRING_RUN_MS,
      inFlight: 'follow and drag read lean on every frame of a move',
      start: () => {
        let rotate = 0
        const api = apiFor(new Map())
        const mover = { velocity: { x: 1000, y: 0 }, set: (values: { rotate?: number }) => void (rotate = values.rotate ?? rotate), to: () => mover }
        Object.assign(api, { move: () => mover, rect: () => ({ left: 0, top: 0, width: 10, height: 10 }) })
        motion.follow.attach({} as never, { ...motion.follow.defaults }, api)
        api.pointer.to(10, 10)
        api.pointer.to(200, 10)
        return () => rotate
      },
    },
    {
      role: 'volume',
      reader: 'blip, through the master gain',
      to: 0.5,
      ms: 0,
      inFlight: 'every sound shares one master gain, set from volume at each play',
      start: () => {
        playBlip(feedback.blip)
        const master = audio.nodes[0]!
        return () => master.gain.value
      },
    },
    {
      role: 'pitch',
      reader: "blip, its oscillator's frequency",
      to: 0.5,
      ms: 0,
      start: () => {
        const index = playBlip(feedback.blip)
        return () => audio.nodes.filter((node) => node.kind == 'oscillator')[index]!.frequency.events[0]![1]
      },
    },
    {
      role: 'intensity',
      reader: "shift, its peak's distance",
      to: 2,
      ms: 0,
      start: () => {
        const el = fakeTarget()
        lib.play([{ type: 'shift', x: 10 }], el)
        return () => numbersOf(animationsOn(el)[0]!.effect!.keyframes![1])[0]!
      },
    },
  ]
})

afterEach(() => {
  removeAudioFakes()
  removeAnimationFakes()
  delete (globalThis as Record<string, unknown>).MutationObserver
  vi.restoreAllMocks()
})

let blips = 0
// Plays blip once with no delay and returns which oscillator it will make.
function playBlip(def: FiredDef<any>): number {
  const rand = Math.random
  def.play({ index: 0, delay: 0, rand } as never, lib.params(def, {}, { intensity: 1 }, rand, false) as never)
  return blips++
}

// Runs the clock and the animation timeline for `ms`, then lets promise callbacks run.
async function run(ms: number): Promise<void> {
  for (let left = ms; left > 0; left -= FRAME_MS) lib.clock.step(Math.min(FRAME_MS, left))
  await timeline.advance(ms)
  await flush()
}

it('has a row for each of the sixteen roles and the dial', () => {
  expect(rows.map((row) => row.role).sort()).toEqual(Object.keys(lib.feel()).sort())
})

it('changes the next move when a role changes, and leaves the move under way as it was', async () => {
  // A watcher that does nothing: patience is told of aria-busy only at attach here.
  ;(globalThis as Record<string, unknown>).MutationObserver = function () {
    return { observe() {}, disconnect() {} }
  }
  for (const row of rows) {
    const before = { ...lib.feel() }
    const baseline = row.start()
    await run(row.ms)
    const base = baseline()
    const first = row.start()
    // The first move gets under way: a sound starts once its context answers.
    await flush()
    lib.feel({ [row.role]: row.to })
    const second = row.start()
    await run(row.ms)
    expect(Number.isFinite(base), `${row.role}: ${row.reader} gives a reading`).toBe(true)
    expect(second(), `${row.role}: ${row.reader} reads the new value`).not.toBeCloseTo(base, 6)
    if (row.inFlight) expect(first(), `${row.role}: ${row.inFlight}`).not.toBeCloseTo(base, 6)
    else expect(first(), `${row.role}: ${row.reader} keeps the move under way`).toBeCloseTo(base, 6)
    lib.feel(before)
  }
})
