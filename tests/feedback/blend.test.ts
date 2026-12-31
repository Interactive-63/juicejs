// The blend runtime: named blends, interrupts and cooldowns, steps and
// pause, chance, missing and throwing juices, targets and stagger, reduced motion and the flash limiter,
// repeats, the run reaching every handle, hold and release, stop, and elements leaving the page.
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import {
  animationJuice,
  fakeAnimations,
  fakeTarget,
  flush,
  oneShotJuice,
  removeAnimationFakes,
  type FakeAnimation,
  type FakeTimeline,
} from '../helpers/fake-animation.js'
import { fresh } from '../helpers/fresh.js'

let lib: Awaited<ReturnType<typeof fresh>>
let timeline: FakeTimeline
let slide: ReturnType<typeof animationJuice>
let ping: ReturnType<typeof oneShotJuice>

beforeEach(async () => {
  timeline = fakeAnimations()
  lib = await fresh()
  slide = animationJuice()
  ping = oneShotJuice()
  lib.use(slide.def, ping.def)
})

afterEach(() => {
  removeAnimationFakes()
  vi.restoreAllMocks()
})

// Animations made on a target, as stand-ins.
function animationsOn(el: Element): FakeAnimation[] {
  return (el as unknown as { animations: FakeAnimation[] }).animations
}

// Whether a promise has settled once pending callbacks have run.
async function settled(promise: Promise<unknown>): Promise<boolean> {
  let done = false
  void promise.then(
    () => (done = true),
    () => (done = true),
  )
  await flush()
  return done
}

describe('define, blend and play', () => {
  it('define throws a TypeError for a name that is not a string or a spec that is neither an array nor a string', () => {
    expect(() => lib.define(3 as unknown as string, [])).toThrow(TypeError)
    expect(() => lib.define('tap', {} as never)).toThrow(TypeError)
    expect(() => lib.define('tap', [{ type: 'slide' }])).not.toThrow()
  })

  it('keeps one blend per name, so playing the name again restarts it', () => {
    lib.define('tap', [{ type: 'slide' }])
    expect(lib.blend('tap')).toBe(lib.blend('tap'))
    const el = fakeTarget()
    lib.play('tap', el)
    lib.play('tap', el)
    expect(animationsOn(el).map((a) => a.playState)).toEqual(['idle', 'running'])
  })

  it('copies a named blend when defined from its name', () => {
    lib.define('tap', [{ type: 'slide', x: 3 }])
    lib.define('tap2', 'tap')
    expect(lib.blend('tap2').spec).toEqual([{ type: 'slide', x: 3 }])
    expect(lib.blend('tap2')).not.toBe(lib.blend('tap'))
  })

  it('gives an empty blend and one warning for a name with no blend', async () => {
    const warn = vi.spyOn(console, 'warn').mockImplementation(() => {})
    const el = fakeTarget()
    const run = lib.play('missing', el)
    lib.play('missing', el)
    expect(await settled(run.finished)).toBe(true)
    expect(animationsOn(el)).toEqual([])
    expect(warn).toHaveBeenCalledTimes(1)
  })

  it('stacks a spec played inline twice, as two blends', () => {
    const el = fakeTarget()
    lib.play([{ type: 'slide' }], el)
    lib.play([{ type: 'slide' }], el)
    expect(animationsOn(el).map((a) => a.playState)).toEqual(['running', 'running'])
  })

  it('plays on the document element when given no element', () => {
    lib.play([{ type: 'slide' }])
    expect(animationsOn(document.documentElement)).toHaveLength(1)
  })
})

describe('interrupt policy and cooldowns', () => {
  it('restart cancels the live run, stack leaves it, ignore returns it', () => {
    const el = fakeTarget()
    const restart = lib.blend([{ type: 'slide' }], { interrupt: 'restart' })
    restart.play(el)
    timeline.now += 20
    restart.play(el)
    expect(animationsOn(el).map((a) => a.playState)).toEqual(['idle', 'running'])

    const other = fakeTarget()
    const stack = lib.blend([{ type: 'slide' }], { interrupt: 'stack' })
    stack.play(other)
    stack.play(other)
    expect(animationsOn(other).map((a) => a.playState)).toEqual(['running', 'running'])

    const third = fakeTarget()
    const ignore = lib.blend([{ type: 'slide' }], { interrupt: 'ignore' })
    const first = ignore.play(third)
    expect(ignore.play(third)).toBe(first)
    expect(animationsOn(third)).toHaveLength(1)
  })

  it('settles by default: each new play doubles the pace of those before it, which run on to their ends', async () => {
    const el = fakeTarget()
    const b = lib.blend([{ type: 'slide' }])
    const first = b.play(el)
    await timeline.advance(20)
    b.play(el)
    expect(animationsOn(el).map((a) => [a.playState, a.playbackRate])).toEqual([['running', 2], ['running', 1]])
    await timeline.advance(10)
    b.play(el)
    expect(animationsOn(el).map((a) => a.playbackRate)).toEqual([4, 2, 1])
    await timeline.advance(15)
    expect(animationsOn(el).map((a) => a.playState)).toEqual(['finished', 'running', 'running'])
    expect(await settled(first.finished)).toBe(true)
  })

  it('a hurried run still slows and holds with time', async () => {
    const el = fakeTarget()
    const b = lib.blend([{ type: 'slide' }])
    b.play(el)
    await timeline.advance(20)
    b.play(el)
    lib.time.scale(0.5)
    expect(animationsOn(el).map((a) => a.playbackRate)).toEqual([1, 0.5])
    lib.time.scale(0)
    expect(animationsOn(el).map((a) => a.playbackRate)).toEqual([0, 0])
    lib.time.scale(1)
    expect(animationsOn(el).map((a) => a.playbackRate)).toEqual([2, 1])
  })

  it('plays from the same frame leave one run, since nothing of the earlier ones has shown', () => {
    const el = fakeTarget()
    const b = lib.blend([{ type: 'slide' }])
    for (let i = 0; i < 50; i++) b.play(el)
    expect(animationsOn(el).filter((a) => a.playState == 'running')).toHaveLength(1)
  })

  it('a settling run starts nothing more: no later step, no repeat, and nothing still waiting', async () => {
    const steps = fakeTarget()
    const b = lib.blend([{ type: 'slide' }, { type: 'pause' }, { type: 'ping' }])
    b.play(steps)
    await timeline.advance(20)
    b.play(steps)
    await timeline.advance(100)
    expect(ping.plays).toHaveLength(1)

    const loops = fakeTarget()
    const forever = lib.blend([{ type: 'slide', repeat: Infinity }])
    const run = forever.play(loops)
    await timeline.advance(20)
    forever.play(loops)
    await timeline.advance(40)
    expect(await settled(run.finished)).toBe(true)
    forever.stop(loops)
    expect(loops.getAnimations()).toHaveLength(0)
  })

  it('a settling run is still stopped with the rest of the blend', async () => {
    const el = fakeTarget()
    const b = lib.blend([{ type: 'slide' }])
    b.play(el)
    await timeline.advance(20)
    b.play(el)
    b.stop(el)
    expect(animationsOn(el).map((a) => a.playState)).toEqual(['idle', 'idle'])
  })

  it('a solo handle is cancelled by the next play', async () => {
    const cancel = vi.fn()
    lib.use(oneShotJuice('write', { play: () => ({ finished: new Promise(() => {}), cancel, finish() {}, pause() {}, play() {}, playbackRate: 1, solo: true }) }).def)
    const el = fakeTarget()
    const b = lib.blend([{ type: 'write' }, { type: 'slide' }])
    b.play(el)
    await timeline.advance(20)
    b.play(el)
    expect(cancel).toHaveBeenCalledTimes(1)
    expect(animationsOn(el)[0]!.playState).toBe('running')
  })

  it('a peak on its way to being kept turns round for the next play, so two never add up', async () => {
    const el = fakeTarget()
    const b = lib.blend([{ type: 'slide', mode: 'to' }])
    b.play(el)
    await timeline.advance(40)
    b.play(el)
    expect(animationsOn(el).map((a) => a.playbackRate)).toEqual([-1, 1])
    await timeline.advance(100)
    expect(el.getAnimations()).toHaveLength(1)
  })

  it('a play during the rise of a hold lets the hold go, so it can be held again', async () => {
    const el = fakeTarget()
    const b = lib.blend([{ type: 'slide' }])
    const held = b.hold(el)
    await timeline.advance(20)
    b.play(el)
    expect(b.hold(el)).not.toBe(held)
  })

  it('returns an already-finished run inside the blend cooldown, measured on the animation timeline', async () => {
    const el = fakeTarget()
    const b = lib.blend([{ type: 'slide' }], { cooldown: 300 })
    b.play(el)
    timeline.now += 299
    const blocked = b.play(el)
    expect(await settled(blocked.finished)).toBe(true)
    expect(animationsOn(el)).toHaveLength(1)
    timeline.now += 1
    b.play(el)
    expect(animationsOn(el)).toHaveLength(2)
  })

  it('keeps each juice cooldown per juice and per element', () => {
    const one = fakeTarget()
    const two = fakeTarget()
    const b = lib.blend([{ type: 'slide', cooldown: 500 }, { type: 'ping' }], { interrupt: 'stack' })
    b.play(one)
    b.play(one)
    b.play(two)
    expect(slide.plays.map(({ ctx }) => ctx.el)).toEqual([one, two])
    expect(ping.plays).toHaveLength(3)
    timeline.now += 500
    b.play(one)
    expect(slide.plays).toHaveLength(3)
  })
})

describe('steps', () => {
  it('starts the step after a pause once every handle has finished and the pause has passed', async () => {
    const el = fakeTarget()
    const run = lib.play([{ type: 'slide' }, { type: 'pause', duration: 50 }, { type: 'ping' }], el)
    await timeline.advance(99)
    expect(ping.plays).toHaveLength(0)
    await timeline.advance(1)
    await timeline.advance(49)
    expect(ping.plays).toHaveLength(0)
    expect(await settled(run.finished)).toBe(false)
    await timeline.advance(1)
    expect(ping.plays).toHaveLength(1)
    expect(await settled(run.finished)).toBe(true)
  })

  it('plays juices of one step together, at once', () => {
    lib.play([{ type: 'slide' }, { type: 'ping' }, { type: 'slide', x: 4 }], fakeTarget())
    expect(slide.plays).toHaveLength(2)
    expect(ping.plays).toHaveLength(1)
  })
})

describe('which juices play', () => {
  it('rolls chance on the run generator: 0 never plays, 1 always does', () => {
    lib.config({ seed: 7 })
    for (let i = 0; i < 50; i++) lib.play([{ type: 'ping', chance: 0 }, { type: 'slide', chance: 1 }], fakeTarget())
    expect(ping.plays).toHaveLength(0)
    expect(slide.plays).toHaveLength(50)
    for (let i = 0; i < 200; i++) lib.play([{ type: 'ping', chance: 0.5 }], fakeTarget())
    expect(ping.plays.length).toBeGreaterThan(60)
    expect(ping.plays.length).toBeLessThan(140)
  })

  it('skips an unregistered type with one warning per name, and plays the rest', () => {
    const warn = vi.spyOn(console, 'warn').mockImplementation(() => {})
    const el = fakeTarget()
    lib.play([{ type: 'nothing' }, { type: 'slide' }], el)
    lib.play([{ type: 'nothing' }, { type: 'ping' }], el)
    expect(slide.plays).toHaveLength(1)
    expect(ping.plays).toHaveLength(1)
    expect(warn).toHaveBeenCalledTimes(1)
  })

  it('warns about a throwing juice and skips it, never throwing from play, and plays the rest', () => {
    const warn = vi.spyOn(console, 'warn').mockImplementation(() => {})
    lib.use({ ...ping.def, name: 'broken', play: () => { throw new Error('broken juice') } })
    let run: ReturnType<typeof lib.play> | undefined
    expect(() => (run = lib.play([{ type: 'broken' }, { type: 'slide' }], fakeTarget()))).not.toThrow()
    expect(run).toBeDefined()
    expect(slide.plays).toHaveLength(1)
    expect(warn).toHaveBeenCalledTimes(1)
  })

  it('skips a juice with no targets with a warning', () => {
    const warn = vi.spyOn(console, 'warn').mockImplementation(() => {})
    lib.play([{ type: 'slide', target: '.none' }, { type: 'ping' }], fakeTarget())
    expect(slide.plays).toHaveLength(0)
    expect(ping.plays).toHaveLength(1)
    expect(warn).toHaveBeenCalledTimes(1)
  })

  it('plays each target with the stagger added per index', () => {
    const targets = [fakeTarget(), fakeTarget(), fakeTarget()]
    lib.play([{ type: 'slide', target: targets, delay: 5, stagger: 20 }], fakeTarget())
    expect(slide.plays.map(({ ctx }) => [ctx.index, ctx.count, ctx.delay])).toEqual([
      [0, 3, 5],
      [1, 3, 25],
      [2, 3, 45],
    ])
    expect(targets.map((el) => animationsOn(el)[0]!.effect!.timing.delay)).toEqual([5, 25, 45])
  })

  it('never throws for an element it cannot keep state for', async () => {
    vi.spyOn(console, 'warn').mockImplementation(() => {})
    let run: ReturnType<typeof lib.play> | undefined
    expect(() => (run = lib.play([{ type: 'slide' }], 'not an element' as unknown as object))).not.toThrow()
    expect(await settled(run!.finished)).toBe(true)
  })
})

describe('reduced motion and flashes', () => {
  it('skips a skip juice, plays a reduce juice smaller without repeats, and leaves a safe juice alone', () => {
    lib.config({ reducedMotion: 'on' })
    lib.use({ ...ping.def, name: 'jolt', reduced: 'skip' })
    lib.play([{ type: 'jolt' }, { type: 'slide', repeat: 3 }, { type: 'ping' }], fakeTarget())
    expect(ping.plays.map(({ p }) => p.intensity)).toEqual([1])
    expect(slide.plays.map(({ p }) => [p.intensity, p.x, p.repeat])).toEqual([[0.25, 2.5, 0]])
    expect(slide.plays[0]!.ctx.reduced).toBe(true)
  })

  it('drops the fourth flash started inside a second', () => {
    lib.use({ ...ping.def, name: 'flash', flashes: true })
    for (let i = 0; i < 4; i++) {
      lib.play([{ type: 'flash' }], fakeTarget())
      timeline.now += 100
    }
    expect(ping.plays).toHaveLength(3)
    timeline.now += 700
    lib.play([{ type: 'flash' }], fakeTarget())
    expect(ping.plays).toHaveLength(4)
  })

  it.each(['off', 'on'] as const)('holds a repeating flash to the limit with reduced motion %s, the refused ones still taking their time', async (reducedMotion) => {
    lib.config({ reducedMotion })
    lib.use({ ...slide.def, name: 'flash', reduced: 'safe', flashes: true })
    const run = lib.play([{ type: 'flash', duration: 100, repeat: 9 }], fakeTarget())
    for (let i = 0; i < 9; i++) {
      await timeline.advance(100)
      await timeline.advance(1)
    }
    expect(slide.plays).toHaveLength(3)
    expect(await settled(run.finished)).toBe(false)
    await timeline.advance(100)
    expect(await settled(run.finished)).toBe(true)
  })

  it('asks the limiter once for targets that flash together, and once for each of a stagger', () => {
    lib.use({ ...ping.def, name: 'flash', flashes: true })
    const target = Array.from({ length: 5 }, () => fakeTarget())
    lib.play([{ type: 'flash', target }], fakeTarget())
    expect(ping.plays).toHaveLength(5)
    timeline.now += 1000
    lib.play([{ type: 'flash', target, stagger: 100 }], fakeTarget())
    expect(ping.plays).toHaveLength(8)
  })
})

describe('repeat', () => {
  it('waits repeatDelay on a timer, and resolves parameters again for each repeat', async () => {
    lib.config({ seed: 3 })
    const run = lib.play([{ type: 'slide', x: [0, 100], repeat: 2, repeatDelay: 40 }], fakeTarget())
    await timeline.advance(100)
    expect(slide.plays).toHaveLength(1)
    await timeline.advance(39)
    expect(slide.plays).toHaveLength(1)
    await timeline.advance(1)
    expect(slide.plays).toHaveLength(2)
    await timeline.advance(100)
    await timeline.advance(40)
    expect(slide.plays).toHaveLength(3)
    const xs = slide.plays.map(({ p }) => p.x)
    expect(new Set(xs).size).toBe(3)
    await timeline.advance(1000)
    expect(slide.plays).toHaveLength(3)
    expect(await settled(run.finished)).toBe(true)
  })

  it('stops repeating once its element has left the page', async () => {
    const el = fakeTarget()
    const run = lib.play([{ type: 'slide', repeat: Infinity }], el)
    Object.assign(el, { isConnected: false })
    await timeline.advance(100)
    await timeline.advance(1000)
    expect(slide.plays).toHaveLength(1)
    expect(await settled(run.finished)).toBe(true)
  })

  it('stops repeating once the run is cancelled', async () => {
    const run = lib.play([{ type: 'slide', repeat: Infinity }], fakeTarget())
    await timeline.advance(100)
    await timeline.advance(1)
    run.cancel()
    await timeline.advance(1000)
    expect(slide.plays).toHaveLength(2)
  })
})

describe('the run', () => {
  it('fans its rate out to running handles and to ones a later step creates; time.scale then replaces it', async () => {
    const el = fakeTarget()
    const run = lib.play([{ type: 'slide' }, { type: 'pause' }, { type: 'slide', x: 2 }], el)
    run.playbackRate = 2
    expect(run.playbackRate).toBe(2)
    await timeline.advance(50)
    const [first, second] = animationsOn(el)
    expect(first!.playState).toBe('finished')
    expect(second!.playbackRate).toBe(2)
    lib.time.scale(0.5)
    expect(second!.playbackRate).toBe(0.5)
  })

  it('pauses and resumes every running handle, timers included', async () => {
    const el = fakeTarget()
    const run = lib.play([{ type: 'slide' }, { type: 'pause', duration: 100 }, { type: 'ping' }], el)
    await timeline.advance(100)
    run.pause()
    await timeline.advance(500)
    expect(ping.plays).toHaveLength(0)
    run.play()
    await timeline.advance(100)
    expect(ping.plays).toHaveLength(1)
  })

  it('finishes everything, later steps included, and then its finished resolves', async () => {
    const el = fakeTarget()
    const run = lib.play([{ type: 'slide' }, { type: 'pause', duration: 100 }, { type: 'slide', x: 2 }], el)
    run.finish()
    expect(await settled(run.finished)).toBe(true)
    expect(animationsOn(el).map((a) => a.playState)).toEqual(['finished', 'finished'])
  })

  it('resolves finished on cancel without rejecting, and starts nothing further', async () => {
    const el = fakeTarget()
    const run = lib.play([{ type: 'slide' }, { type: 'pause' }, { type: 'ping' }], el)
    let resolved = false
    void run.finished.then(() => (resolved = true))
    run.stop()
    await timeline.advance(500)
    expect(resolved).toBe(true)
    expect(animationsOn(el)[0]!.playState).toBe('idle')
    expect(ping.plays).toHaveLength(0)
  })
})

describe('hold and release', () => {
  it('holds at the peak, then release turns each handle round and clears it at the start', async () => {
    const el = fakeTarget()
    const b = lib.blend([{ type: 'slide' }])
    const run = b.hold(el)
    expect(slide.plays[0]!.ctx.hold).toBe(true)
    const [animation] = animationsOn(el)
    expect(animation!.effect!.timing.fill).toBe('forwards')
    await timeline.advance(100)
    expect(await settled(run.finished)).toBe(true)
    expect(el.getAnimations()).toHaveLength(1)
    b.release(el)
    expect(animation!.playbackRate).toBe(-1)
    await timeline.advance(60)
    expect(animation!.currentTime).toBe(40)
    await timeline.advance(40)
    expect(animation!.playState).toBe('idle')
    expect(el.getAnimations()).toHaveLength(0)
  })

  it('turns round from where it is when released during the rise', async () => {
    const el = fakeTarget()
    const b = lib.blend([{ type: 'slide' }])
    b.hold(el)
    const [animation] = animationsOn(el)
    await timeline.advance(40)
    b.release(el)
    expect(animation!.currentTime).toBe(40)
    await timeline.advance(10)
    expect(animation!.currentTime).toBe(30)
    await timeline.advance(30)
    expect(el.getAnimations()).toHaveLength(0)
  })

  it('does nothing when the element is already held', () => {
    const el = fakeTarget()
    const b = lib.blend([{ type: 'slide' }])
    const run = b.hold(el)
    expect(b.hold(el)).toBe(run)
    expect(animationsOn(el)).toHaveLength(1)
  })

  it('pulses a repeating juice on each iteration of a hold, then stops it after its current one on release', async () => {
    const el = fakeTarget()
    const b = lib.blend([{ type: 'slide', repeat: Infinity }])
    b.hold(el)
    await timeline.advance(100)
    await timeline.advance(1)
    await timeline.advance(30)
    const [first, second] = animationsOn(el)
    expect(slide.plays.map((play) => play.ctx.hold)).toEqual([false, false])
    expect([first!.effect!.timing.fill, second!.effect!.timing.fill]).toEqual(['none', 'none'])
    expect(el.getAnimations()).toEqual([second])
    b.release(el)
    await flush()
    expect(second!.playbackRate).toBe(1)
    await timeline.advance(70)
    await timeline.advance(1000)
    expect(animationsOn(el)).toHaveLength(2)
    expect(el.getAnimations()).toHaveLength(0)
  })

  it('plays a juice that ends at rest once in a hold, and leaves it to finish on release', async () => {
    const el = fakeTarget()
    lib.use(animationJuice('wobble', { play: (ctx) => ctx.animate([{ transform: 'translateX(5px)' }, {}]) }).def)
    const b = lib.blend([{ type: 'wobble' }])
    b.hold(el)
    const [animation] = animationsOn(el)
    expect(animation!.effect!.timing.fill).toBe('none')
    await timeline.advance(40)
    b.release(el)
    await flush()
    expect(animation!.rates).not.toContain(-1)
    await timeline.advance(60)
    expect(animation!.playState).toBe('finished')
    expect(animationsOn(el)).toHaveLength(1)
    expect(el.getAnimations()).toHaveLength(0)
  })

  it('after a release, stop still reaches what is left to finish', async () => {
    const cancel = vi.fn()
    const handle = { finished: new Promise<void>(() => {}), cancel, finish() {}, pause() {}, play() {}, playbackRate: 1 }
    lib.use({ ...ping.def, name: 'sparkle', play: () => handle })
    const el = fakeTarget()
    const b = lib.blend([{ type: 'sparkle' }])
    b.hold(el)
    b.release(el)
    expect(cancel).not.toHaveBeenCalled()
    b.stop(el)
    expect(cancel).toHaveBeenCalledTimes(1)
  })

  it('does nothing on release when nothing is held', () => {
    expect(() => lib.blend([{ type: 'slide' }]).release(fakeTarget())).not.toThrow()
  })
})

describe('stop', () => {
  it('clears a to fill on one element, or runs on every element when given none', async () => {
    const one = fakeTarget()
    const two = fakeTarget()
    const b = lib.blend([{ type: 'slide', mode: 'to' }])
    b.play(one)
    b.play(two)
    await timeline.advance(100)
    expect([one.getAnimations().length, two.getAnimations().length]).toEqual([1, 1])
    b.stop(one)
    expect([one.getAnimations().length, two.getAnimations().length]).toEqual([0, 1])
    b.stop()
    expect(two.getAnimations()).toHaveLength(0)
  })

  it('finish(el) jumps a run on that element to its end', async () => {
    const el = fakeTarget()
    const b = lib.blend([{ type: 'slide' }])
    const run = b.play(el)
    b.finish(el)
    expect(await settled(run.finished)).toBe(true)
  })
})

describe('an element leaving the page', () => {
  it('raises nothing when removed mid-play, and the run still ends', async () => {
    const el = fakeTarget()
    const run = lib.play([{ type: 'slide' }, { type: 'pause' }, { type: 'slide' }], el)
    el.isConnected = false
    await expect(timeline.advance(100)).resolves.toBeUndefined()
    await timeline.advance(100)
    expect(await settled(run.finished)).toBe(true)
  })

  it('cancels a held run on a removed element at the next play of the blend', () => {
    const gone = fakeTarget()
    const b = lib.blend([{ type: 'slide' }])
    b.hold(gone)
    gone.isConnected = false
    b.play(fakeTarget())
    expect(animationsOn(gone)[0]!.playState).toBe('idle')
  })
})
