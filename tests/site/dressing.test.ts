// What the crate's modules leave on the header and on an opened piece.
import { describe, expect, it, vi } from 'vitest'
import { follow } from '../../site/src/crate/drawing'
import { listenToSwitch } from '../../site/src/crate/show-the-juice'
import { state } from '../../site/src/crate/state'
import { dress } from '../../site/src/crate/wearing'

const header = vi.hoisted(() => {
  const listeners: Record<string, () => void> = {}
  return { listeners, button: { setAttribute() {}, getBoundingClientRect: () => ({ left: 0, top: 0, width: 0 }), addEventListener: (type: string, fn: () => void) => (listeners[type] = fn) } }
})
const poseOf = vi.hoisted(() => vi.fn(() => null))
vi.mock('../../site/src/crate/juice', () => {
  const spring = () => ({ on() {}, to() {}, value: 0 })
  return { spring, move: spring, play: () => ({ stop() {} }), clock: { add: () => () => {} } }
})
vi.mock('../../site/src/crate/page', () => ({
  $: (q: string) => (q == '#show' ? header.button : {}),
  find: {},
  stage: { getBoundingClientRect: () => ({ left: 0, top: 0, width: 0, height: 0 }) },
}))
vi.mock('../../site/src/crate/demos', () => ({ demos: { finish() {}, dress() {}, cue() {} } }))
vi.mock('../../site/src/crate/geometry', () => ({}))
vi.mock('../../site/src/crate/labels', () => ({}))
vi.mock('../../site/src/crate/lines', () => ({ starting: () => ({}) }))
vi.mock('../../site/src/crate/making-way', () => ({ poseOf }))
vi.mock('../../site/src/crate/pieces', () => ({ ALWAYS: [] }))
vi.mock('../../site/src/crate/tip', () => ({}))

// A link in the header with the attributes it is written with.
function link(text: string, own: Record<string, string>) {
  const attributes = new Map(Object.entries(own))
  const el = {
    textContent: text,
    closest: () => el,
    hasAttribute: (name: string) => attributes.has(name),
    getAttribute: (name: string) => attributes.get(name) ?? null,
    setAttribute: (name: string, value: string) => attributes.set(name, value),
    removeAttribute: (name: string) => attributes.delete(name),
  }
  return el
}

describe('the switch', () => {
  it('keeps the name a link is called by while it reads as its line', () => {
    const docs = link('Docs', { 'juice-hover': 'lift' })
    vi.stubGlobal('document', { querySelectorAll: () => [docs] })
    listenToSwitch()
    header.listeners.click!()
    expect(docs.textContent).toBe('juice-hover="lift"')
    expect(docs.getAttribute('aria-label')).toBe('Docs')
    header.listeners.click!()
    expect(docs.getAttribute('aria-label')).toBeNull()
  })
})

describe('an opened piece', () => {
  it('rounds off corners a hover had sharpened', () => {
    const sharp = { to: vi.fn() }
    const el = { classList: { add() {} }, setAttribute() {} }
    dress({ el, sharp, def: { name: 'setVar', kind: 'fired', settings: [] } } as any)
    expect(sharp.to).toHaveBeenCalledWith(0)
  })

  it('is read again only while it can have moved, and once after', () => {
    let running = 1, style = ''
    state.open = { el: { getAnimations: () => Array(running), getAttribute: () => style } } as any
    // How many times one frame reads the piece.
    const reads = () => (poseOf.mockClear(), follow(), poseOf.mock.calls.length)
    expect([reads(), reads()]).toEqual([1, 1])
    running = 0
    expect([reads(), reads()]).toEqual([1, 0])
    style = 'translate: 4px'
    expect([reads(), reads()]).toEqual([1, 0])
  })
})
