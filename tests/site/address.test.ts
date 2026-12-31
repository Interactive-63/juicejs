// The site's addresses: each juice has one of its own, and an address says which juice is open.
import { describe, expect, it } from 'vitest'
import { addressOf, HOME, namedIn, turns } from '../../site/src/data/address'
import { juices } from '../../site/src/data/juices'

const names = juices.map((juice) => juice.name)

// The header's own pages, which no juice may take the address of.
const PAGES = [HOME, 'get-started', 'docs', 'play']

describe('turns', () => {
  it('knows the pages that share the docs\' header', () => {
    for (const path of ['/docs/', '/docs/site-wide/', '/get-started/']) expect(turns(path)).toBe(true)
    for (const path of ['/', '/pop/', '/docs', '/play/']) expect(turns(path)).toBe(false)
  })

  it('takes no path that would name another site, or one that leads out of the docs', () => {
    for (const path of ['//elsewhere.example/docs/', '//docs/x/', '/\\elsewhere.example/', '/docs//elsewhere.example/', '/docs/../x/', '/nothing/here/']) expect(turns(path)).toBe(false)
  })
})

describe('namedIn', () => {
  it('reads back every address that is given out', () => {
    for (const name of [HOME, ...names]) expect(namedIn(addressOf(name), '', names)).toBe(name)
  })

  it('takes a juice after a hash over the page it is on', () => {
    expect(namedIn('/', '#pop', names)).toBe('pop')
    expect(namedIn('/pop/', '#tilt', names)).toBe('tilt')
    expect(namedIn('/pop/', '#home', names)).toBe(HOME)
  })

  it('keeps to the page when the hash is a place on it', () => {
    expect(namedIn('/pop/', '#settings', names)).toBe('pop')
  })

  it('goes home from an address that names nothing', () => {
    expect(namedIn('/popp/', '', names)).toBe(HOME)
  })
})

describe('addressOf', () => {
  it('gives no two juices the same address, whatever their capitals, and none a page that is not theirs', () => {
    const lower = [...PAGES, ...names].map((name) => name.toLowerCase())
    expect(new Set(lower).size).toBe(lower.length)
  })
})
