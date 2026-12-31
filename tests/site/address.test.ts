// The site's addresses: each juice has one of its own, and an address says which juice is open.
import { describe, expect, it } from 'vitest'
import { addressOf, HOME, namedIn } from '../../site/src/data/address'
import { juices } from '../../site/src/data/juices'

const names = juices.map((juice) => juice.name)

// The header's own pages, which no juice may take the address of.
const PAGES = [HOME, 'start', 'examples', 'feel', 'further']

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
