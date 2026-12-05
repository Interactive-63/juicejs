// stagger: delays from the start, the end and the middle, the feel default, and the smallest counts.
import { expect, it, vi } from 'vitest'

// stagger and the feel set from one new module graph.
async function load() {
  vi.resetModules()
  const [{ stagger }, { feel }] = await Promise.all([
    import('../../src/motion/stagger.js'),
    import('../../src/core/feel.js'),
  ])
  return { stagger, feel }
}

it('counts from the start, the end or the middle', async () => {
  const { stagger } = await load()
  expect(stagger(4, 10)).toEqual([0, 10, 20, 30])
  expect(stagger(4, 10, 'start')).toEqual([0, 10, 20, 30])
  expect(stagger(4, 10, 'end')).toEqual([30, 20, 10, 0])
  expect(stagger(5, 10, 'centre')).toEqual([20, 10, 0, 10, 20])
  expect(stagger(4, 10, 'centre')).toEqual([15, 5, 5, 15])
})

it('takes its gap from the feel set when none is given, read at the call', async () => {
  const { stagger, feel } = await load()
  expect(stagger(3)).toEqual([0, 90, 180])
  feel({ stagger: 40 })
  expect(stagger(3)).toEqual([0, 40, 80])
})

it('gives nothing for 0 and no delay for 1', async () => {
  const { stagger } = await load()
  for (const from of ['start', 'end', 'centre'] as const) {
    expect(stagger(0, 10, from)).toEqual([])
    expect(stagger(1, 10, from)).toEqual([0])
  }
})
