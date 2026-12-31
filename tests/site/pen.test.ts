// The pen that writes "draw": it can be made before its word has a size, as on a page opened straight on that juice.
import { afterEach, beforeEach, expect, it, vi } from 'vitest'
import { pen } from '../../site/src/crate/pen'

vi.mock('../../site/src/crate/juice', () => ({}))

// The attributes set on the group the word is drawn in.
let group: Record<string, string>

beforeEach(() => {
  group = {}
  const svg = {
    style: {},
    setAttribute() {},
    querySelectorAll: () => [{ style: {}, getTotalLength: () => 10 }],
    firstElementChild: { setAttribute: (name: string, value: string) => (group[name] = value) },
  }
  vi.stubGlobal('document', { createElementNS: () => svg })
})
afterEach(() => vi.unstubAllGlobals())

it('takes the size it is given', () => {
  pen({ append() {} }, () => {}, 200)
  expect(group.transform).toMatch(/^scale\(2\)/)
})

it('is made without a size, and takes one once its word has been laid out', () => {
  const made = pen({ append() {} }, () => {})
  expect(group.transform).toBeUndefined()
  made.fit(150)
  expect(group.transform).toMatch(/^scale\(1\.5\)/)
})
