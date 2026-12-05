// Seeded random numbers: repeatable from a seed, reseeded when it changes, and sub-generators kept apart.
import { expect, it, vi } from 'vitest'

const SEQUENCE_LENGTH = 20

// A fresh random module and configuration from one new module graph.
async function load() {
  vi.resetModules()
  const [{ config }, random] = await Promise.all([import('../../src/core/config.js'), import('../../src/core/random.js')])
  return { config, ...random }
}

// The next `count` numbers a generator gives.
function draw(next: () => number, count = SEQUENCE_LENGTH): number[] {
  return Array.from({ length: count }, next)
}

it('mulberry32 gives the same sequence for the same seed, between 0 and 1', async () => {
  const { mulberry32 } = await load()
  const first = draw(mulberry32(1234))
  expect(draw(mulberry32(1234))).toEqual(first)
  expect(draw(mulberry32(1235))).not.toEqual(first)
  for (const n of first) expect(n >= 0 && n < 1).toBe(true)
})

it('sub-generators repeat under the same configured seed, and change with it', async () => {
  const a = await load()
  a.config({ seed: 42 })
  const first = [draw(a.subRandom()), draw(a.subRandom())]

  const b = await load()
  b.config({ seed: 42 })
  expect([draw(b.subRandom()), draw(b.subRandom())]).toEqual(first)

  b.config({ seed: 43 })
  expect(draw(b.subRandom())).not.toEqual(first[0])
})

it('how much one sub-generator draws never changes another', async () => {
  const a = await load()
  a.config({ seed: 7 })
  const one = a.subRandom()
  const two = a.subRandom()
  draw(one, 3)
  const twoQuiet = draw(two)

  const b = await load()
  b.config({ seed: 7 })
  const oneBusy = b.subRandom()
  const twoBusy = b.subRandom()
  draw(oneBusy, 500)
  expect(draw(twoBusy)).toEqual(twoQuiet)
})

it('seeds itself by chance when no seed is configured', async () => {
  const { subRandom } = await load()
  expect(draw(subRandom())).not.toEqual(draw(subRandom()))
})
