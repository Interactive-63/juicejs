// The configuration: every documented key with its default, and patches merged into the one live object.
import { expect, it } from 'vitest'
import { fresh } from '../helpers/fresh.js'

it('holds every default, merges a patch and returns the live object', async () => {
  const { config } = await fresh()
  const live = config()
  expect(live).toEqual({
    durationScale: 1,
    sound: false,
    haptics: true,
    reducedMotion: 'auto',
    reducedIntensity: 0.25,
    flashLimit: 3,
    maxParticles: 400,
    zIndex: 2147483000,
    inviewThreshold: 0.25,
    hoverOnFocus: true,
    prefix: 'juice',
    clock: 'auto',
  })

  expect(config({ clock: 'manual', seed: 7 })).toBe(live)
  expect(config().clock).toBe('manual')
  expect(config().seed).toBe(7)
  expect(config().prefix).toBe('juice')
})
