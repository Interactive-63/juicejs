// smooth on a <progress>: detached part way, the bar holds the number it was heading for.
import { afterEach, beforeEach, expect, it } from 'vitest'
import { fresh } from '../helpers/fresh.js'

let lib: Awaited<ReturnType<typeof fresh>>
let changed: () => void

class Bar {
  value = 0
  max = 100
  written = '0'
  getAttribute = () => this.written
}

beforeEach(async () => {
  lib = await fresh()
  lib.config({ clock: 'manual' })
  Object.assign(globalThis, {
    HTMLProgressElement: Bar,
    HTMLMeterElement: class {},
    MutationObserver: class {
      constructor(fn: () => void) {
        changed = fn
      }
      observe() {}
      disconnect() {}
    },
  })
})

afterEach(() => {
  for (const name of ['HTMLProgressElement', 'HTMLMeterElement', 'MutationObserver']) delete (globalThis as Record<string, unknown>)[name]
})

it('leaves a bar detached part way at the number it was heading for', async () => {
  // Loaded after the fresh modules, so they run on the same clock as the test.
  const { smooth } = await import('../../src/motion/smooth.js')
  const { spring } = await import('../../src/motion/spring.js')
  const bar = new Bar()
  const detach = smooth.attach(bar as never, { from: 'data-value', spring: 'follow' }, { spring, setVar() {} } as never)
  bar.written = '80'
  changed()
  lib.clock.step(50)
  expect(bar.value).toBeGreaterThan(0)
  expect(bar.value).toBeLessThan(80)
  detach()
  expect(bar.value).toBe(80)
})
