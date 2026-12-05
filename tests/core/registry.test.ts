// The register: juices are stored by name, and a later one replaces an earlier one of the same name.
import { expect, it } from 'vitest'
import { lookup, use, type AttachedDef, type FiredDef } from '../../src/core/registry.js'

it('stores each juice by name, a later one replacing an earlier', () => {
  const first: FiredDef<{ size: number }> = { name: 'pop', kind: 'fired', defaults: { size: 1 }, motion: 'reduce', play() {} }
  const second: FiredDef = { name: 'pop', kind: 'fired', defaults: {}, motion: 'skip', play() {} }
  const attached: AttachedDef = { name: 'drift', kind: 'attached', layer: 'motion', defaults: {}, reduced: 'instant', attach: () => () => {} }

  use(first, attached)
  expect(lookup('pop')).toBe(first)
  expect(lookup('drift')).toBe(attached)
  use(second)
  expect(lookup('pop')).toBe(second)
  expect(lookup('missing')).toBeUndefined()
})
