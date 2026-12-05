// The feel set: its starting values, and patches merged into the one live set.
import { expect, it } from 'vitest'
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
