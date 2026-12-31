// The feel set: its starting values, and patches merged into the one live set.
import { expect, it, vi } from 'vitest'
import { fresh } from '../helpers/fresh.js'

it('starts from the tuned values, merges a patch and returns the live set', async () => {
  const { feel } = await fresh()
  const live = feel()
  expect(live.snap).toEqual({ response: 376, bounce: 0.22 })
  expect(live.stagger).toBe(90)
  expect(Object.keys(live)).toHaveLength(17)

  const patched = feel({ press: { response: 300, bounce: 0.1 }, stagger: 40 })
  expect(patched).toBe(live)
  expect(feel().press).toEqual({ response: 300, bounce: 0.1 })
  expect(feel().stagger).toBe(40)
  expect(feel().snap).toEqual({ response: 376, bounce: 0.22 })
})

it("takes a spring role as 'response bounce' or another role's name, and a number of 0", async () => {
  const { feel } = await fresh()
  feel({ press: '300 0.5', open: 'follow', volume: 0 })
  expect(feel().press).toEqual({ response: 300, bounce: 0.5 })
  expect(feel().open).toEqual({ response: 574, bounce: 0 })
  expect(feel().volume).toBe(0)
})

it('leaves a role as it was when its text names no spring, with a warning', async () => {
  const { feel } = await fresh()
  const warn = vi.spyOn(console, 'warn').mockImplementation(() => {})
  feel({ press: 'bouncy', snap: '300', travel: 'quick' })
  expect(feel().press).toEqual({ response: 331, bounce: 0.36 })
  expect(feel().snap).toEqual({ response: 376, bounce: 0.22 })
  expect(feel().travel).toEqual({ response: 341, bounce: 0.36 })
  expect(warn).toHaveBeenCalledTimes(3)
  warn.mockRestore()
})

it('leaves a role as it was when the value is of the wrong kind, with a warning', async () => {
  const { feel } = await fresh()
  const warn = vi.spyOn(console, 'warn').mockImplementation(() => {})
  feel({ quick: '300 0.2', slide: { response: 300, bounce: 0 }, press: 300 } as never)
  expect([feel().quick, feel().slide]).toEqual([240, 320])
  expect(feel().press).toEqual({ response: 331, bounce: 0.36 })
  expect(warn).toHaveBeenCalledTimes(3)
  warn.mockRestore()
})
