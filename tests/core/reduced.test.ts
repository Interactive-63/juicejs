// The reduced motion policy: forced on or off by the configuration, or following the media query under 'auto'.
import { afterEach, expect, it } from 'vitest'
import { removeFakes } from '../helpers/fake-dom.js'
import { fresh } from '../helpers/fresh.js'

afterEach(() => {
  removeFakes()
})

it("is on for 'on' and off for 'off', whatever the media query says", async () => {
  const { config, reduced } = await fresh()
  Object.assign(globalThis, { matchMedia: () => ({ matches: true }) })
  config({ reducedMotion: 'off' })
  expect(reduced()).toBe(false)
  Object.assign(globalThis, { matchMedia: () => ({ matches: false }) })
  config({ reducedMotion: 'on' })
  expect(reduced()).toBe(true)
})

it("follows the media query under 'auto', read on every call", async () => {
  const { reduced } = await fresh()
  const queries: string[] = []
  let matches = false
  Object.assign(globalThis, {
    matchMedia: (query: string) => {
      queries.push(query)
      return { matches }
    },
  })
  expect(reduced()).toBe(false)
  matches = true
  expect(reduced()).toBe(true)
  expect(queries[0]).toBe('(prefers-reduced-motion: reduce)')
})

it("is off under 'auto' where there is no matchMedia", async () => {
  const { reduced } = await fresh()
  expect(reduced()).toBe(false)
})
