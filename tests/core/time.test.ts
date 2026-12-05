// Time's rate: it starts at 1, follows scale(), and is never negative.
import { afterEach, expect, it, vi } from 'vitest'
import { fresh } from '../helpers/fresh.js'

afterEach(() => {
  vi.restoreAllMocks()
})

it('starts at 1, follows scale(), and holds a negative rate at 0 with one warning', async () => {
  const { time } = await fresh()
  const warn = vi.spyOn(console, 'warn').mockImplementation(() => {})
  expect(time.rate).toBe(1)
  time.scale(0.25)
  expect(time.rate).toBe(0.25)
  time.scale(-2)
  expect(time.rate).toBe(0)
  expect(warn).toHaveBeenCalledTimes(1)
})
