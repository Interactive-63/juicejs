// attach(): parameters, reduced motion, an unknown name, a juice that throws, the events it emits, and a
// detach that works once and leaves nothing behind.
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import type { AttachApi, AttachedDef } from '../../src/core/registry.js'
import { fakeFrames, removeFakes } from '../helpers/fake-dom.js'
import { fresh } from '../helpers/fresh.js'

let lib: Awaited<ReturnType<typeof fresh>>
let attach: typeof import('../../src/motion/attach.js').attach
let warnings: string[]

// An element that can hold attributes and inline custom properties and dispatch events.
function element() {
  const attributes = new Map<string, string>()
  const declarations = new Map<string, string>()
  return Object.assign(new EventTarget(), {
    attrs: attributes,
    declarations,
    setAttribute: (name: string, value: string) => void attributes.set(name, value),
    removeAttribute: (name: string) => void (name == 'style' ? declarations.clear() : attributes.delete(name)),
    getAttribute: (name: string) =>
      name == 'style' ? [...declarations].map(([key, value]) => `${key}: ${value};`).join(' ') || null : (attributes.get(name) ?? null),
    style: {
      setProperty: (name: string, value: string) => void declarations.set(name, value),
      removeProperty: (name: string) => void declarations.delete(name),
    },
  }) as unknown as HTMLElement & { attrs: Map<string, string>; declarations: Map<string, string> }
}

// An attached juice that records what it was given and hands the API back to the test.
function juice(overrides: Partial<AttachedDef> = {}) {
  const calls = { params: [] as object[], api: undefined as AttachApi | undefined, detached: 0 }
  const def: AttachedDef = {
    name: 'probe',
    kind: 'attached',
    layer: 'intent',
    defaults: { radius: 80, axis: 'x' },
    reduced: 'same',
    attach(_el, p, api) {
      calls.params.push(p)
      calls.api = api
      return () => void calls.detached++
    },
    ...overrides,
  }
  lib.use(def)
  return calls
}

beforeEach(async () => {
  lib = await fresh()
  ;({ attach } = await import('../../src/motion/attach.js'))
  warnings = []
  vi.spyOn(console, 'warn').mockImplementation((message: string) => void warnings.push(message))
})

afterEach(() => {
  vi.restoreAllMocks()
  removeFakes()
})

describe('attach', () => {
  it('gives the juice its defaults under the parameters', () => {
    const calls = juice()
    attach(element(), 'probe', { radius: 120 })
    expect(calls.params).toEqual([{ radius: 120, axis: 'x' }])
  })

  it('leaves off a juice that does not attach under reduced motion, and attaches the rest', () => {
    const off = juice({ name: 'off', reduced: 'off' })
    const same = juice({ name: 'same', reduced: 'same' })
    lib.config({ reducedMotion: 'on' })
    attach(element(), 'off')()
    attach(element(), 'same')
    expect(off.params).toHaveLength(0)
    expect(off.detached).toBe(0)
    expect(same.params).toHaveLength(1)
  })

  it('warns about a name with no attached juice and returns a detach that does nothing', () => {
    lib.use({ name: 'pop', kind: 'fired', defaults: {}, reduced: 'safe', play() {} })
    expect(() => attach(element(), 'missing')()).not.toThrow()
    attach(element(), 'pop')
    expect(warnings).toHaveLength(2)
  })

  it('warns when a juice is put on an element that has it already, and not once the first is off', () => {
    juice()
    const el = element()
    attach(el, 'probe')()
    const detach = attach(el, 'probe')
    attach(element(), 'probe')
    expect(warnings).toEqual([])
    attach(el, 'probe')
    expect(warnings).toEqual([expect.stringContaining('"probe" is on this element already')])
    detach()
  })

  it('detaches once, then removes every property and state the juice wrote', () => {
    const calls = juice()
    const el = element()
    const other = element()
    el.setAttribute('data-juice-author', 'kept')
    other.style.setProperty('color', 'red')
    const detach = attach(el, 'probe')
    calls.api!.setVar(el, 'near', 0.5)
    calls.api!.setVar(other, 'near', 1)
    calls.api!.setState(el, 'dragging')
    calls.api!.setState(el, 'side', 'start')
    expect(el.declarations.get('--juice-near')).toBe('0.5')
    expect(el.attrs.get('data-juice-dragging')).toBe('')
    expect(el.attrs.get('data-juice-side')).toBe('start')
    calls.api!.setState(el, 'side', false)
    expect(el.attrs.has('data-juice-side')).toBe(false)
    detach()
    detach()
    expect(calls.detached).toBe(1)
    expect(el.declarations.size).toBe(0)
    expect([...el.attrs.keys()]).toEqual(['data-juice-author'])
    expect([...other.declarations.keys()]).toEqual(['color'])
  })

  it('ends a pointer subscription made through the API on detach, and the shared listeners with the last', () => {
    const listening = new Set<string>()
    ;(globalThis as Record<string, unknown>).document = {
      addEventListener: (type: string) => listening.add(type),
      removeEventListener: (type: string) => listening.delete(type),
    }
    try {
      const calls = juice()
      const detach = attach(element(), 'probe')
      calls.api!.pointer.subscribe(() => {})
      expect([...listening].sort()).toEqual(['pointerdown', 'pointermove', 'pointerout', 'scroll'])
      expect(calls.api!.pointer.x).toBe(Infinity)
      expect(calls.api!.pointer.type).toBe('')
      detach()
      expect(listening.size).toBe(0)
    } finally {
      delete (globalThis as Record<string, unknown>).document
    }
  })

  it('writes state attributes under the configured prefix', () => {
    const calls = juice()
    const el = element()
    lib.config({ prefix: 'jj' })
    attach(el, 'probe')
    calls.api!.setState(el, 'open')
    expect(el.attrs.has('data-jj-open')).toBe(true)
  })

  it('stops every spring it handed out on detach', () => {
    const frames = fakeFrames()
    const calls = juice()
    const detach = attach(element(), 'probe')
    calls.api!.spring().to(100)
    frames.frame()
    expect(frames.pending).toBe(1)
    detach()
    frames.frame()
    expect(frames.pending).toBe(0)
  })

  it('reads the live feel set', () => {
    const calls = juice()
    attach(element(), 'probe')
    lib.feel({ grace: 450 })
    expect(calls.api!.feel('grace')).toBe(450)
  })

  it('catches a juice that throws on attach or on detach, with a warning', () => {
    juice({
      name: 'bad',
      attach: () => {
        throw new Error('attach')
      },
    })
    juice({
      name: 'worse',
      attach: () => () => {
        throw new Error('detach')
      },
    })
    expect(() => attach(element(), 'bad')()).not.toThrow()
    expect(() => attach(element(), 'worse')()).not.toThrow()
    expect(warnings).toHaveLength(2)
  })
})

describe('emit', () => {
  it('dispatches a bubbling, cancellable juice: event and says whether it went uncancelled', () => {
    const calls = juice()
    const el = element()
    attach(el, 'probe')
    const heard: CustomEvent[] = []
    el.addEventListener('juice:snap', (event) => heard.push(event as CustomEvent))
    expect(calls.api!.emit(el, 'snap', { to: 2 })).toBe(true)
    expect(heard[0]!.bubbles).toBe(true)
    expect(heard[0]!.cancelable).toBe(true)
    expect(heard[0]!.detail).toEqual({ to: 2 })
    el.addEventListener('juice:snap', (event) => event.preventDefault())
    expect(calls.api!.emit(el, 'snap')).toBe(false)
  })
})
