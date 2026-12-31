// The element writer on a stand-in element: contributions summed, the exact strings written, removal at
// identity, nothing left after stop(), one author mover per element, and a removed element dropped.
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { fakeElement, removeFakes } from '../helpers/fake-dom.js'
import { fresh } from '../helpers/fresh.js'

const FRAME = 1000 / 60
// More frames than any move here needs to come to rest.
const ENOUGH_FRAMES = 600

let lib: Awaited<ReturnType<typeof fresh>>

beforeEach(async () => {
  lib = await fresh()
  lib.config({ clock: 'manual' })
})

afterEach(() => {
  removeFakes()
  vi.restoreAllMocks()
})

// Steps the manual clock.
function step(count = 1): void {
  for (let i = 0; i < count; i++) lib.clock.step(FRAME)
}

// Whether a promise has settled, checked after pending callbacks have run.
async function isSettled(promise: Promise<unknown>): Promise<boolean> {
  let settled = false
  void promise.then(() => (settled = true))
  for (let i = 0; i < 4; i++) await Promise.resolve()
  return settled
}

describe('writing', () => {
  it('writes the exact strings for each property on the next write', () => {
    const el = fakeElement()
    lib.move(el).set({ x: 10, y: -5.5, rotate: 45, scale: 2, scaleX: 1.5 })
    expect(el.declarations.size).toBe(0)
    step()
    expect(Object.fromEntries(el.declarations)).toEqual({ translate: '10px -5.5px', rotate: '45deg', scale: '3 2' })
  })

  it('adds contributions on x, y and rotate and multiplies them on scale', () => {
    const el = fakeElement()
    lib.move(el).set({ x: 10, rotate: 5, scale: 2 })
    lib.contribute(el).set({ x: 30, y: 4, rotate: -15, scale: 1.5, scaleY: 0.5 })
    step()
    expect(Object.fromEntries(el.declarations)).toEqual({ translate: '40px 4px', rotate: '-10deg', scale: '3 1.5' })
  })

  it('writes a turn about one other axis as that axis and its angle', () => {
    const el = fakeElement()
    lib.move(el).set({ rotateY: -6 })
    step()
    expect(el.declarations.get('rotate')).toBe('0 -6 0 6deg')
  })

  it('adds the three rotations as one rotation vector, across contributions', () => {
    const el = fakeElement()
    lib.move(el).set({ rotate: 6, rotateX: 1 })
    lib.contribute(el).set({ rotateY: -3, rotateX: 1 })
    step()
    expect(el.declarations.get('rotate')).toBe('2 -3 6 7deg')
  })

  it('goes back to a plain angle once the other two are at identity, and removes rotate at rest', () => {
    const el = fakeElement()
    const mover = lib.move(el).set({ rotate: 5, rotateX: 2 })
    step()
    mover.set({ rotateX: 0 })
    step()
    expect(el.declarations.get('rotate')).toBe('5deg')
    mover.set({ rotate: 0 })
    step()
    expect(el.declarations.has('rotate')).toBe(false)
  })

  it('removes a property whose channels are at identity and at rest', () => {
    const el = fakeElement()
    const mover = lib.move(el).set({ x: 10, rotate: 20 })
    step()
    mover.set({ x: 0 })
    step()
    expect(Object.fromEntries(el.declarations)).toEqual({ rotate: '20deg' })
  })

  it('keeps writing a property passing through identity while it moves', () => {
    const el = fakeElement()
    const mover = lib.move(el).to({ x: 0 }, { velocity: { x: 500 } })
    step()
    expect(el.declarations.has('translate')).toBe(true)
    step(ENOUGH_FRAMES)
    expect(mover.value.x).toBe(0)
    expect(el.declarations.has('translate')).toBe(false)
  })

  it('springs each channel and leaves the clock once everything is at rest', () => {
    const el = fakeElement()
    const mover = lib.move(el).to({ x: 240, scale: 1.2 })
    step()
    const { x, scale } = mover.value
    expect(x).toBeGreaterThan(0)
    expect(x).toBeLessThan(240)
    expect(el.declarations.get('translate')).toBe(`${x}px 0px`)
    expect(el.declarations.get('scale')).toBe(`${scale} ${scale}`)
    step(ENOUGH_FRAMES)
    expect(mover.value).toEqual({ x: 240, y: 0, rotate: 0, rotateX: 0, rotateY: 0, scale: 1.2, scaleX: 1, scaleY: 1 })
    expect(mover.velocity).toEqual({ x: 0, y: 0, rotate: 0, rotateX: 0, rotateY: 0, scale: 0, scaleX: 0, scaleY: 0 })
    expect(lib.clock.running).toBe(false)
  })

  it('lands on the next write under reduced motion', async () => {
    lib.config({ reducedMotion: 'on' })
    const el = fakeElement()
    const mover = lib.move(el).to({ x: 240 })
    expect(await isSettled(mover.settled)).toBe(true)
    step()
    expect(el.declarations.get('translate')).toBe('240px 0px')
    expect(lib.clock.running).toBe(false)
  })
})

describe('the author mover', () => {
  it('is the same object on every call, so a second move retargets the first', () => {
    const el = fakeElement()
    const mover = lib.move(el)
    expect(lib.move(el)).toBe(mover)
    mover.to({ x: 240 })
    step(5)
    const { x } = mover.value
    const velocity = mover.velocity.x
    lib.move(el).to({ x: 0 })
    expect(mover.value.x).toBe(x)
    expect(mover.velocity.x).toBe(velocity)
  })

  it('takes a new default spring from a later call', () => {
    const el = fakeElement()
    lib.move(el, { response: 2000, bounce: 0 }).to({ x: 100 })
    step()
    const slow = lib.move(el).value.x
    lib.move(el).set({ x: 0 })
    lib.move(el, { response: 100, bounce: 0 }).to({ x: 100 })
    step()
    expect(lib.move(el).value.x).toBeGreaterThan(slow)
  })

  it('settles when every channel it uses is at rest', async () => {
    const el = fakeElement()
    const settled = lib.move(el).to({ x: 50, rotate: 90 }).settled
    step(3)
    expect(await isSettled(settled)).toBe(false)
    step(ENOUGH_FRAMES)
    expect(await isSettled(settled)).toBe(true)
  })
})

describe('stop()', () => {
  it('leaves nothing behind once the last contribution goes, the style attribute included', () => {
    const el = fakeElement()
    const author = lib.move(el).set({ x: 10, rotate: 3, scale: 2 })
    const juice = lib.contribute(el).set({ y: 4 })
    step()
    author.stop()
    step()
    expect(Object.fromEntries(el.declarations)).toEqual({ translate: '0px 4px' })
    juice.stop()
    expect(el.declarations.size).toBe(0)
    expect(el.removedAttributes).toEqual(['style'])
    expect(lib.clock.running).toBe(false)
    expect(lib.move(el)).not.toBe(author)
  })

  it('keeps an author declaration the writer does not own, and the style attribute with it', () => {
    const el = fakeElement()
    el.style.setProperty('color', 'red')
    lib.move(el).set({ x: 10 })
    step()
    lib.move(el).stop()
    expect(Object.fromEntries(el.declarations)).toEqual({ color: 'red' })
    expect(el.removedAttributes).toEqual([])
  })
})

describe("an author's own inline translate, rotate or scale", () => {
  it('is written over while the element moves, and back at rest and after stop()', () => {
    const el = fakeElement()
    el.style.setProperty('rotate', '5deg')
    const mover = lib.move(el).set({ rotate: 20, x: 10 })
    step()
    expect(el.declarations.get('rotate')).toBe('20deg')
    mover.set({ rotate: 0 })
    step()
    expect(el.declarations.get('rotate')).toBe('5deg')
    mover.set({ rotate: 20 })
    step()
    mover.stop()
    expect(Object.fromEntries(el.declarations)).toEqual({ rotate: '5deg' })
  })
})

describe('an element removed from the document', () => {
  it('lands at once where it was heading, so settled resolves, the clock stops and it is at rest if put back', async () => {
    const el = fakeElement()
    const mover = lib.move(el).to({ x: 240 })
    step(3)
    const settled = mover.settled
    el.isConnected = false
    expect(() => step()).not.toThrow()
    expect(await isSettled(settled)).toBe(true)
    expect(lib.clock.running).toBe(false)
    expect(el.declarations.get('translate')).toBe('240px 0px')
    el.isConnected = true
    lib.move(el).to({ x: 0 })
    step(ENOUGH_FRAMES)
    expect([el.declarations.size, lib.clock.running]).toEqual([0, false])
  })
})

describe('flush and watch', () => {
  it("flush writes an element's values at once, outside the clock", () => {
    const el = fakeElement()
    lib.move(el).set({ x: 12, scaleY: 0.5 })
    expect(el.declarations.size).toBe(0)
    lib.flush(el)
    expect(Object.fromEntries(el.declarations)).toEqual({ translate: '12px 0px', scale: '1 0.5' })
    expect(lib.clock.running).toBe(false)
  })

  it('flush on an element with no writer does nothing', () => {
    const el = fakeElement()
    expect(() => lib.flush(el)).not.toThrow()
    expect(el.declarations.size).toBe(0)
  })

  it('watch hears the summed offsets after each write, zeros once nothing moves it, and stops on its remover', () => {
    const el = fakeElement()
    const heard: number[][] = []
    const unwatch = lib.watch(el, (x, y) => heard.push([x, y]))
    const mover = lib.move(el).set({ x: 10, y: 4 })
    lib.contribute(el).set({ x: 5 })
    step()
    expect(heard).toEqual([[15, 4]])
    mover.to({ x: 20 })
    step(2)
    expect(heard.length).toBe(3)
    expect(heard.at(-1)![0]).toBeGreaterThan(15)
    mover.stop()
    step()
    unwatch()
    lib.move(el).set({ x: 1 })
    step()
    expect(heard.at(-1)).toEqual([5, 0])
  })

  it('watch hears zeros when the last contribution stops', () => {
    const el = fakeElement()
    const heard: number[][] = []
    lib.watch(el, (x, y) => heard.push([x, y]))
    const mover = lib.move(el).set({ x: 10 })
    step()
    mover.stop()
    expect(heard).toEqual([[10, 0], [0, 0]])
  })
})

describe('development warnings', () => {
  it('names an element with its own translate, rotate or scale once', () => {
    const warn = vi.spyOn(console, 'warn').mockImplementation(() => {})
    const el = fakeElement({ translate: '50px' })
    lib.move(el).to({ x: 10 })
    lib.move(el).to({ x: 20 })
    lib.contribute(el)
    expect(warn).toHaveBeenCalledTimes(1)
    expect(warn.mock.calls[0]![1]).toBe(el)
  })

  it('ignores an element with no style, with one warning and no throw', () => {
    const warn = vi.spyOn(console, 'warn').mockImplementation(() => {})
    const el = { isConnected: true, tagName: 'MATH', id: '' } as unknown as Element
    expect(() => {
      lib.move(el).to({ x: 10 })
      step(3)
      lib.move(el).stop()
    }).not.toThrow()
    expect(warn).toHaveBeenCalledTimes(1)
    expect(lib.clock.running).toBe(false)
  })
})
