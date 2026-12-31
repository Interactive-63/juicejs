// A name defined again reaches an attribute the binder has already read, bare or given arguments: through the cache
// itself, and through a bound element that is clicked before and after.
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { fakeAnimations, fakeTarget, flush, oneShotJuice, removeAnimationFakes } from '../helpers/fake-animation.js'
import { fresh } from '../helpers/fresh.js'

let lib: Awaited<ReturnType<typeof fresh>>
let blendOf: typeof import('../../src/dom/bind.js').blendOf
let bind: typeof import('../../src/dom/bind.js').bind

beforeEach(async () => {
  lib = await fresh()
  ;({ blendOf, bind } = await import('../../src/dom/bind.js'))
  await import('../../src/dom/parse.js')
  lib.use({ name: 'blip', kind: 'fired', defaults: {}, args: ['note'], reduced: 'safe', play() {} })
})

describe('define() after the binder has read an attribute', () => {
  it('keeps one blend for a value until the name is defined again', () => {
    lib.define('tap', [{ type: 'blip', note: 'low' }])
    expect(blendOf('tap')).toBe(blendOf('tap'))
  })

  it('plays the new spec for a bare name', () => {
    lib.define('tap', [{ type: 'blip', note: 'low' }])
    expect(blendOf('tap').spec).toEqual([{ type: 'blip', note: 'low' }])
    lib.define('tap', [{ type: 'blip', note: 'high' }])
    expect(blendOf('tap').spec).toEqual([{ type: 'blip', note: 'high' }])
  })

  it('plays the new spec for a name given arguments', () => {
    lib.define('enter', [{ type: 'blip', note: 'low' }])
    expect(blendOf('enter(note:mid)').spec).toEqual([{ type: 'blip', note: 'mid' }])
    lib.define('enter', [{ type: 'blip', note: 'low', amount: 2 }])
    expect(blendOf('enter(note:mid)').spec).toEqual([{ type: 'blip', note: 'mid', amount: 2 }])
  })
})

describe('a bound element clicked before and after define() anew', () => {
  const heard = new Map<string, ((event: unknown) => void)[]>()
  let ping: ReturnType<typeof oneShotJuice>
  let unbind: () => void

  // An element carrying juice attributes, with just enough of the DOM for the binder to read and play it.
  function element(attributes: Record<string, string>, parent?: object) {
    const el = Object.assign(fakeTarget(), {
      parentElement: parent ?? null,
      attributes: Object.keys(attributes).map((name) => ({ name })),
      getAttribute: (name: string) => attributes[name] ?? null,
      getAttributeNames: () => Object.keys(attributes),
      hasAttribute: (name: string) => name in attributes,
      closest: () => null,
      matches: () => false,
      contains: (node: unknown) => node === el,
      querySelectorAll: () => [] as unknown[],
    })
    return el
  }

  beforeEach(() => {
    fakeAnimations()
    heard.clear()
    vi.stubGlobal('MutationObserver', class { observe() {} disconnect() {} })
    ping = oneShotJuice('ping', { defaults: { level: 1, tag: '' } })
    lib.use(ping.def)
  })

  afterEach(() => {
    unbind()
    vi.unstubAllGlobals()
    removeAnimationFakes()
  })

  // Binds a root holding one button with the given click attribute, and returns a click on the button.
  function bound(value: string) {
    const button = element({ 'juice-click': value })
    const root = Object.assign(element({}), {
      contains: (node: unknown) => node === root || node === button,
      querySelectorAll: () => [button] as unknown[],
      addEventListener: (type: string, fn: (event: unknown) => void) => heard.set(type, [...(heard.get(type) ?? []), fn]),
      removeEventListener: () => {},
    })
    button.parentElement = root as never
    unbind = bind(root as unknown as Element)
    return () => heard.get('click')!.forEach((fn) => fn({ target: button }))
  }

  // What each play of the ping juice was given, in order.
  const given = () => ping.plays.map(({ p }) => [p.tag, p.level])

  it('plays the new spec for a bare name', async () => {
    lib.define('tap', [{ type: 'ping', tag: 'old' }])
    const click = bound('tap')
    click()
    await flush()
    lib.define('tap', [{ type: 'ping', tag: 'new' }])
    click()
    await flush()
    expect(given()).toEqual([['old', 1], ['new', 1]])
  })

  it('plays the new spec for a name given arguments, keeping the arguments', async () => {
    lib.define('enter', [{ type: 'ping', tag: 'old' }])
    const click = bound('enter(level:5)')
    click()
    await flush()
    lib.define('enter', [{ type: 'ping', tag: 'new' }])
    click()
    await flush()
    expect(given()).toEqual([['old', 5], ['new', 5]])
  })
})
