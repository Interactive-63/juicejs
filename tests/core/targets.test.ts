// Target resolution: each DOM form, both channel attribute prefixes, invalid selectors, origins that are
// not elements, and adapter resolvers tried newest first.
import { afterEach, beforeEach, describe, expect, it } from 'vitest'
import { fresh } from '../helpers/fresh.js'

let lib: Awaited<ReturnType<typeof fresh>>
let queries: string[]

// A stand-in element: its children, what closest() finds, and what querySelectorAll() is asked.
function element(children: object[] = [], found: object | null = null) {
  return {
    nodeType: 1,
    children,
    closest: (selector: string) => (queries.push(`closest ${selector}`), found),
    querySelectorAll: (selector: string) => (queries.push(`within ${selector}`), children),
  } as unknown as Element
}

beforeEach(async () => {
  lib = await fresh()
  queries = []
  Object.assign(globalThis, {
    document: {
      querySelectorAll: (selector: string) => {
        if (selector.includes('[[')) throw new DOMException('Not a valid selector.', 'SyntaxError')
        queries.push(`document ${selector}`)
        return [{ id: 'match' }]
      },
    },
  })
})

afterEach(() => {
  delete (globalThis as Record<string, unknown>).document
})

describe('the DOM forms', () => {
  it("resolves 'self' to the origin, and objects and arrays as given", () => {
    const origin = element()
    const other = { id: 'other' }
    expect(lib.resolveTargets('self', origin)).toEqual([origin])
    expect(lib.resolveTargets(other, origin)).toEqual([other])
    expect(lib.resolveTargets([other, origin], origin)).toEqual([other, origin])
  })

  it("resolves 'children', closest: and within: on the origin", () => {
    const kids = [{ id: 'a' }, { id: 'b' }]
    const card = { id: 'card' }
    const origin = element(kids, card)
    expect(lib.resolveTargets('children', origin)).toEqual(kids)
    expect(lib.resolveTargets('closest:.card', origin)).toEqual([card])
    expect(lib.resolveTargets('within:li', origin)).toEqual(kids)
    expect(lib.resolveTargets('closest:.none', element())).toEqual([])
    expect(queries).toEqual(['closest .card', 'within li', 'closest .none'])
  })

  it('finds a channel by both attribute prefixes, read from the configuration at play time', () => {
    const origin = element()
    lib.resolveTargets('channel:screen', origin)
    lib.config({ prefix: 'fx' })
    lib.resolveTargets('channel:screen', origin)
    expect(queries).toEqual([
      'document [juice-channel~="screen"],[data-juice-channel~="screen"]',
      'document [fx-channel~="screen"],[data-fx-channel~="screen"]',
    ])
  })

  it('treats any other string as a document selector, including one with a colon', () => {
    expect(lib.resolveTargets('#score', element())).toEqual([{ id: 'match' }])
    lib.resolveTargets('li:first-child', element())
    expect(queries).toEqual(['document #score', 'document li:first-child'])
  })

  it('gives no targets for an invalid selector, without throwing', () => {
    expect(lib.resolveTargets('a[[b', element())).toEqual([])
  })
})

describe('an origin that is not an element', () => {
  it("resolves only 'self' and objects", () => {
    const scene = { name: 'scene object' }
    const other = { name: 'another' }
    expect(lib.resolveTargets('self', scene)).toEqual([scene])
    expect(lib.resolveTargets(other, scene)).toEqual([other])
    for (const target of ['children', 'closest:.a', 'within:.a', 'channel:a', '.a']) {
      expect(lib.resolveTargets(target, scene)).toEqual([])
    }
    expect(queries).toEqual([])
  })
})

describe('resolvers', () => {
  it('asks the newest first; the first array wins and undefined passes the target on', () => {
    const asked: string[] = []
    const scene = { name: 'scene' }
    const hero = { name: 'hero' }
    lib.targets((target) => (asked.push(`old ${String(target)}`), target == 'hero' ? [{ name: 'old hero' }] : undefined))
    lib.targets((target) => (asked.push(`new ${String(target)}`), target == 'hero' ? [hero] : undefined))
    expect(lib.resolveTargets('hero', scene)).toEqual([hero])
    expect(lib.resolveTargets('self', scene)).toEqual([scene])
    expect(asked).toEqual(['new hero', 'new self', 'old self'])
  })
})
